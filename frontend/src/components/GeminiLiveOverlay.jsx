import React, { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Volume2, VolumeX, X } from "lucide-react";
import axios from "axios";
import { API_URL } from "../utils/api";
import { streamChatMessage } from "../utils/streamingChat";

const stripMarkdown = (text = "") =>
  text
    .replace(/[*_`>#~]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

const scoreVoice = (voice) => {
  const name = (voice.name || "").toLowerCase();
  const lang = (voice.lang || "").toLowerCase();
  if (!lang.startsWith("en")) return -1;

  const maleExclusions = [
    "male",
    "alex",
    "daniel",
    "fred",
    "aaron",
    "rishi",
    "david",
    "mark",
    "thomas",
    "guy",
    "ryan",
    "christopher",
  ];
  if (maleExclusions.some((m) => name.includes(m))) return -1;

  let score = 0;
  // Strongly prefer neural / online / enhanced / premium female voices
  if (name.includes("natural") || name.includes("online")) score += 50;
  if (name.includes("premium") || name.includes("enhanced")) score += 40;
  if (name.includes("google uk english female")) score += 35;
  if (name.includes("google us english")) score += 30;
  if (
    ["aria", "jenny", "ava", "zoe", "samantha", "karen", "moira", "tessa", "emma", "libby"].some(
      (n) => name.includes(n)
    )
  ) {
    score += 20;
  }
  if (!voice.localService) score += 10; // Cloud/neural voices sound far more human
  return score;
};

/**
 * Minimalist voice-only Aarav Live experience with a clean reactive orb
 * and prioritized neural/natural female voice synthesis.
 */
const GeminiLiveOverlay = ({
  isOpen,
  onClose,
  sessionId,
  createSystemPrompt,
  onTurnComplete,
}) => {
  const [liveState, setLiveState] = useState("idle"); // idle | listening | thinking | speaking
  const [muted, setMuted] = useState(false);

  const recognitionRef = useRef(null);
  const abortControllerRef = useRef(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
  }, []);

  const speakText = useCallback(
    (rawText) => {
      if (
        mutedRef.current ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        setLiveState("idle");
        return;
      }

      const clean = stripMarkdown(rawText);
      if (!clean) {
        setLiveState("idle");
        return;
      }

      stopSpeaking();

      const pickBestFemaleVoice = () => {
        const voices = window.speechSynthesis.getVoices();
        const ranked = voices
          .map((v) => ({ voice: v, score: scoreVoice(v) }))
          .filter((item) => item.score >= 0)
          .sort((a, b) => b.score - a.score);
        return ranked[0]?.voice || null;
      };

      const startSpeech = () => {
        const chosenVoice = pickBestFemaleVoice();
        // Split into natural sentences so speech cadence sounds human
        const sentences = clean.match(/[^.!?]+[.!?]*/g) || [clean];
        setLiveState("speaking");

        sentences.forEach((sentence, idx) => {
          const trimmedSentence = sentence.trim();
          if (!trimmedSentence) return;
          const utterance = new SpeechSynthesisUtterance(trimmedSentence);
          if (chosenVoice) utterance.voice = chosenVoice;
          utterance.rate = 0.96;
          utterance.pitch = 1.0;

          if (idx === sentences.length - 1) {
            utterance.onend = () => setLiveState("idle");
            utterance.onerror = () => setLiveState("idle");
          }
          window.speechSynthesis.speak(utterance);
        });
      };

      if (window.speechSynthesis.getVoices().length === 0) {
        window.speechSynthesis.onvoiceschanged = () => {
          window.speechSynthesis.onvoiceschanged = null;
          startSpeech();
        };
      } else {
        startSpeech();
      }
    },
    [stopSpeaking]
  );

  const sendLiveQuery = useCallback(
    async (userText) => {
      const trimmed = userText.trim();
      if (!trimmed) return;

      stopListening();
      stopSpeaking();
      setLiveState("thinking");

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const systemPrompt = createSystemPrompt
        ? await createSystemPrompt()
        : "You are Aarav, a warm, natural-sounding personal wellness assistant. Keep spoken replies conversational, concise (2-3 sentences), and natural.";

      let streamedText = "";
      let streamSucceeded = false;

      await streamChatMessage({
        sessionId,
        message: trimmed,
        systemPrompt,
        signal: controller.signal,
        onChunk: (chunk) => {
          streamSucceeded = true;
          streamedText += chunk;
        },
        onDone: () => {
          const finalText = streamedText.trim();
          if (finalText) {
            onTurnComplete?.({ userText: trimmed, aiText: finalText });
            speakText(finalText);
          } else {
            setLiveState("idle");
          }
        },
        onError: () => {
          // Fallback below
        },
      });

      if (!streamSucceeded && !controller.signal.aborted) {
        try {
          const token = localStorage.getItem("accessToken");
          const res = await axios.post(
            `${API_URL}/v1/api/chat/message`,
            { sessionId, message: trimmed, systemPrompt },
            {
              headers: { Authorization: `Bearer ${token}` },
              signal: controller.signal,
            }
          );
          const reply =
            res.data?.response ||
            res.data?.message ||
            "I'm here to help with your nutrition and fitness.";
          onTurnComplete?.({ userText: trimmed, aiText: reply });
          speakText(reply);
        } catch {
          setLiveState("idle");
        }
      }
    },
    [
      createSystemPrompt,
      onTurnComplete,
      sessionId,
      speakText,
      stopListening,
      stopSpeaking,
    ]
  );

  const startListening = useCallback(() => {
    const SpeechRecognition =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setLiveState("idle");
      return;
    }

    stopSpeaking();
    stopListening();

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;

    let finalTranscript = "";

    recognition.onstart = () => setLiveState("listening");
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript + " ";
        }
      }
    };
    recognition.onerror = () => setLiveState("idle");
    recognition.onend = () => {
      const spoken = finalTranscript.trim();
      if (spoken) {
        sendLiveQuery(spoken);
      } else {
        setLiveState((prev) => (prev === "listening" ? "idle" : prev));
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setLiveState("idle");
    }
  }, [sendLiveQuery, stopListening, stopSpeaking]);

  useEffect(() => {
    if (!isOpen) {
      stopListening();
      stopSpeaking();
      abortControllerRef.current?.abort();
      setLiveState("idle");
    }
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [isOpen, stopListening, stopSpeaking]);

  const handleOrbClick = () => {
    if (liveState === "listening") {
      stopListening();
      setLiveState("idle");
    } else if (liveState === "speaking") {
      stopSpeaking();
      startListening();
    } else if (liveState === "idle") {
      startListening();
    }
  };

  const isActiveVoice = liveState === "listening" || liveState === "speaking";

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex flex-col justify-between bg-[#09090b] text-white p-6"
        >
          {/* Minimal Top Controls */}
          <div className="flex items-center justify-end gap-2 max-w-4xl w-full mx-auto">
            <button
              type="button"
              onClick={() => {
                const next = !muted;
                setMuted(next);
                if (next) stopSpeaking();
              }}
              className="p-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 transition-colors"
              title={muted ? "Unmute" : "Mute"}
            >
              {muted ? (
                <VolumeX className="w-5 h-5 text-rose-300" />
              ) : (
                <Volume2 className="w-5 h-5 text-white" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 transition-colors"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Pure Centered Voice Orb (No Text Clutter) */}
          <div className="flex flex-col items-center justify-center flex-1">
            <div className="relative flex items-center justify-center">
              <motion.div
                animate={{
                  scale: isActiveVoice ? [1, 1.28, 1] : [1, 1.08, 1],
                  opacity: liveState === "idle" ? [0.2, 0.35, 0.2] : [0.35, 0.65, 0.35],
                }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                className={`absolute w-56 h-56 rounded-full blur-3xl ${
                  liveState === "listening"
                    ? "bg-emerald-500/50"
                    : liveState === "thinking"
                    ? "bg-amber-400/40"
                    : "bg-sky-400/45"
                }`}
              />

              <motion.div
                animate={{ rotate: 360 }}
                transition={{
                  duration: liveState === "thinking" ? 3 : 12,
                  repeat: Infinity,
                  ease: "linear",
                }}
                className="absolute w-48 h-48 rounded-full border border-white/15 border-t-white/60"
              />

              <motion.button
                type="button"
                onClick={handleOrbClick}
                whileTap={{ scale: 0.94 }}
                animate={{
                  scale:
                    liveState === "speaking"
                      ? [1, 1.07, 0.97, 1.05, 1]
                      : liveState === "listening"
                      ? [1, 1.04, 1]
                      : 1,
                }}
                transition={{ duration: 1.4, repeat: Infinity }}
                className="relative w-36 h-36 rounded-full bg-gradient-to-b from-white/25 to-white/5 backdrop-blur-xl border border-white/30 shadow-2xl flex items-center justify-center cursor-pointer"
                aria-label="Voice orb"
              >
                <div className="flex items-center gap-1.5 h-8">
                  {[0.5, 0.9, 1, 0.75, 0.55].map((h, i) => (
                    <motion.span
                      key={i}
                      animate={{
                        height: isActiveVoice
                          ? [8, Math.round(30 * h), 10, Math.round(24 * h), 8]
                          : liveState === "thinking"
                          ? [10, 18, 10]
                          : [8, 12, 8],
                      }}
                      transition={{
                        duration: isActiveVoice ? 0.65 : 1.5,
                        repeat: Infinity,
                        delay: i * 0.1,
                      }}
                      className="w-1.5 rounded-full bg-white"
                    />
                  ))}
                </div>
              </motion.button>
            </div>
          </div>

          {/* Minimal Bottom Mic Button */}
          <div className="flex justify-center pb-4">
            <button
              type="button"
              onClick={handleOrbClick}
              className={`p-4 rounded-full border transition-all ${
                liveState === "listening"
                  ? "bg-emerald-500 border-emerald-400 text-white scale-110"
                  : "bg-white/10 hover:bg-white/20 border-white/15 text-white"
              }`}
              aria-label={liveState === "listening" ? "Stop listening" : "Start speaking"}
            >
              {liveState === "listening" ? (
                <MicOff className="w-6 h-6" />
              ) : (
                <Mic className="w-6 h-6" />
              )}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default GeminiLiveOverlay;
