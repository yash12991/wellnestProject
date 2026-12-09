import React, { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  X,
  Send,
  Radio,
} from "lucide-react";
import axios from "axios";
import { API_URL } from "../utils/api";
import { streamChatMessage } from "../utils/streamingChat";

const stripMarkdown = (text = "") =>
  text
    .replace(/[*_`>#~]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

const LIVE_QUICK_CHIPS = [
  "What should I eat today?",
  "Quick 15-min workout",
  "High-protein snack ideas",
];

/**
 * Fullscreen glassmorphic Aarav Live voice & real-time streaming experience
 * with a personalized, multi-ring animated energy orb.
 */
const GeminiLiveOverlay = ({
  isOpen,
  onClose,
  sessionId,
  createSystemPrompt,
  onTurnComplete,
}) => {
  const storedUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  })();

  const userName = storedUser?.username || "there";
  const userGoal = storedUser?.fitnessGoal || storedUser?.goal || "";

  const [liveState, setLiveState] = useState("idle"); // idle | listening | thinking | speaking
  const [muted, setMuted] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [aiCaption, setAiCaption] = useState(
    `Hey ${userName}, tap the orb or start speaking — I'm listening.`
  );
  const [manualInput, setManualInput] = useState("");
  const [speechSupported, setSpeechSupported] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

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

      const pickFemaleVoice = () => {
        const voices = window.speechSynthesis.getVoices();
        const enVoices = voices.filter((v) => v.lang?.toLowerCase().startsWith("en"));
        const femaleHints = [
          "google uk english female",
          "google us english",
          "aria",
          "jenny",
          "ava",
          "samantha",
          "karen",
          "victoria",
          "moira",
          "tessa",
          "allison",
          "susan",
          "zira",
          "female",
          "natural",
        ];
        const maleExclusions = ["male", "alex", "daniel", "fred", "aaron", "rishi", "david", "mark", "thomas"];

        for (const hint of femaleHints) {
          const match = enVoices.find((v) => {
            const name = v.name.toLowerCase();
            return name.includes(hint) && !maleExclusions.some((m) => name.includes(m));
          });
          if (match) return match;
        }
        return (
          enVoices.find((v) => !maleExclusions.some((m) => v.name.toLowerCase().includes(m))) ||
          enVoices[0] ||
          null
        );
      };

      const startSpeech = () => {
        const utterance = new SpeechSynthesisUtterance(clean);
        utterance.rate = 1.0;
        utterance.pitch = 1.08;

        const chosenVoice = pickFemaleVoice();
        if (chosenVoice) utterance.voice = chosenVoice;

        utterance.onstart = () => setLiveState("speaking");
        utterance.onend = () => setLiveState("idle");
        utterance.onerror = () => setLiveState("idle");

        setLiveState("speaking");
        window.speechSynthesis.speak(utterance);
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
      setErrorMsg("");
      setTranscript(trimmed);
      setLiveState("thinking");
      setAiCaption("Aarav is thinking...");

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const systemPrompt = createSystemPrompt
        ? await createSystemPrompt()
        : `You are Aarav, ${userName}'s personal WellNest AI nutrition and fitness companion. Keep live voice replies warm, concise, and actionable.`;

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
          setAiCaption(streamedText);
        },
        onDone: () => {
          const finalText = streamedText.trim();
          if (finalText) {
            setAiCaption(finalText);
            onTurnComplete?.({ userText: trimmed, aiText: finalText });
            speakText(finalText);
          } else {
            setLiveState("idle");
          }
        },
        onError: () => {
          // Will fall back below if no streamed chunks arrived
        },
      });

      if (!streamSucceeded && !controller.signal.aborted) {
        try {
          const token = localStorage.getItem("accessToken");
          const res = await axios.post(
            `${API_URL}/v1/api/chat/message`,
            {
              sessionId,
              message: trimmed,
              systemPrompt,
            },
            {
              headers: { Authorization: `Bearer ${token}` },
              signal: controller.signal,
            }
          );
          const reply =
            res.data?.response ||
            res.data?.message ||
            "I'm here to help with your nutrition and fitness!";
          setAiCaption(reply);
          onTurnComplete?.({ userText: trimmed, aiText: reply });
          speakText(reply);
        } catch (err) {
          if (err.name !== "CanceledError") {
            setErrorMsg("Could not reach WellNest AI. Please try again.");
            setLiveState("idle");
          }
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
      userName,
    ]
  );

  const startListening = useCallback(() => {
    const SpeechRecognition =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setSpeechSupported(false);
      setErrorMsg("Voice mic isn't supported in this browser — type below!");
      return;
    }

    stopSpeaking();
    stopListening();
    setErrorMsg("");

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;

    let finalTranscript = "";

    recognition.onstart = () => {
      setLiveState("listening");
      setTranscript("");
    };

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += piece + " ";
        } else {
          interim += piece;
        }
      }
      setTranscript((finalTranscript + interim).trim());
    };

    recognition.onerror = (event) => {
      if (event.error !== "aborted" && event.error !== "no-speech") {
        setErrorMsg(`Mic error: ${event.error}`);
      }
      setLiveState("idle");
    };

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

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    const text = manualInput;
    setManualInput("");
    sendLiveQuery(text);
  };

  const orbGradient =
    liveState === "listening"
      ? "from-emerald-400 via-teal-300 to-cyan-500"
      : liveState === "thinking"
      ? "from-amber-400 via-fuchsia-500 to-violet-600"
      : liveState === "speaking"
      ? "from-sky-400 via-indigo-500 to-purple-500"
      : "from-teal-400 via-indigo-500 to-purple-600";

  const isActiveVoice = liveState === "listening" || liveState === "speaking";

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex flex-col justify-between bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950 via-slate-950 to-black text-white p-6"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between max-w-4xl w-full mx-auto">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-md">
                <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                <span className="text-xs font-semibold tracking-wide">
                  Aarav Live · {userName}
                </span>
              </div>
              {userGoal && (
                <span className="hidden sm:inline-flex px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 text-[11px] font-semibold">
                  Goal: {userGoal}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  if (next) stopSpeaking();
                }}
                className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 transition-colors"
                title={muted ? "Unmute AI voice" : "Mute AI voice"}
              >
                {muted ? (
                  <VolumeX className="w-5 h-5 text-rose-300" />
                ) : (
                  <Volume2 className="w-5 h-5 text-emerald-300" />
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2.5 rounded-full bg-white/10 hover:bg-rose-500/30 border border-white/15 transition-colors"
                title="End Aarav Live"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Center Personalized Multi-Ring Energy Orb & Live Captions */}
          <div className="flex flex-col items-center justify-center flex-1 max-w-2xl w-full mx-auto text-center px-4">
            <div className="relative flex items-center justify-center mb-10">
              {/* Outer Ambient Aurora */}
              <motion.div
                animate={{
                  scale: isActiveVoice ? [1, 1.32, 1] : [1, 1.1, 1],
                  opacity: liveState === "idle" ? [0.25, 0.45, 0.25] : [0.45, 0.8, 0.45],
                }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                className={`absolute w-64 h-64 rounded-full bg-gradient-to-tr ${orbGradient} blur-3xl`}
              />

              {/* Rotating Orbital Ring 1 */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: liveState === "thinking" ? 3 : 10, repeat: Infinity, ease: "linear" }}
                className="absolute w-48 h-48 rounded-full border border-white/20 border-t-emerald-300/80 border-r-indigo-300/60"
              />

              {/* Counter-Rotating Orbital Ring 2 */}
              <motion.div
                animate={{ rotate: -360 }}
                transition={{ duration: liveState === "thinking" ? 4.5 : 14, repeat: Infinity, ease: "linear" }}
                className="absolute w-42 h-42 rounded-full border border-white/10 border-b-cyan-300/70 border-l-purple-300/60"
                style={{ width: "10.5rem", height: "10.5rem" }}
              />

              {/* Interactive Core Orb */}
              <motion.button
                type="button"
                onClick={handleOrbClick}
                whileTap={{ scale: 0.93 }}
                animate={{
                  scale:
                    liveState === "speaking"
                      ? [1, 1.08, 0.97, 1.06, 1]
                      : liveState === "listening"
                      ? [1, 1.05, 1]
                      : [1, 1.02, 1],
                }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className={`relative w-36 h-36 rounded-full bg-gradient-to-tr ${orbGradient} shadow-[0_0_50px_rgba(99,102,241,0.55)] flex flex-col items-center justify-center border border-white/40 cursor-pointer overflow-hidden`}
              >
                {/* Inner Gloss Highlight */}
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.45),transparent_60%)]" />

                {/* Reactive Voice Bars */}
                <div className="relative z-10 flex items-center gap-1.5 h-8">
                  {[0.5, 0.9, 1, 0.75, 0.55].map((h, i) => (
                    <motion.span
                      key={i}
                      animate={{
                        height: isActiveVoice
                          ? [8, Math.round(28 * h), 10, Math.round(24 * h), 8]
                          : liveState === "thinking"
                          ? [10, 18, 10]
                          : [8, 12, 8],
                      }}
                      transition={{
                        duration: isActiveVoice ? 0.7 : 1.4,
                        repeat: Infinity,
                        delay: i * 0.1,
                      }}
                      className="w-1.5 rounded-full bg-white/95 shadow-sm"
                    />
                  ))}
                </div>
                <span className="relative z-10 mt-1.5 text-[10px] font-bold uppercase tracking-widest text-white/90">
                  {userName}
                </span>
              </motion.button>
            </div>

            <div className="text-xs font-semibold uppercase tracking-widest text-indigo-300 mb-3">
              {liveState === "listening"
                ? "Listening to you..."
                : liveState === "thinking"
                ? "Aarav is thinking..."
                : liveState === "speaking"
                ? "Speaking (tap orb to interrupt)"
                : `Tap orb or mic to talk, ${userName}`}
            </div>

            {transcript && (
              <p className="text-sm text-emerald-300/90 font-medium mb-3 max-w-xl">
                “{transcript}”
              </p>
            )}

            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-6 py-4 max-h-44 overflow-y-auto w-full shadow-xl">
              <p className="text-base sm:text-lg text-white/95 leading-relaxed">
                {aiCaption}
              </p>
            </div>

            {/* Quick Voice/Prompt Chips */}
            <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
              {LIVE_QUICK_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={liveState === "thinking"}
                  onClick={() => sendLiveQuery(chip)}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium text-white/90 transition-all disabled:opacity-40"
                >
                  {chip}
                </button>
              ))}
            </div>

            {errorMsg && (
              <p className="text-xs text-rose-300 mt-3">{errorMsg}</p>
            )}
          </div>

          {/* Bottom Controls: Mic + Text Fallback */}
          <div className="max-w-2xl w-full mx-auto space-y-3">
            <form
              onSubmit={handleManualSubmit}
              className="flex items-center gap-2 bg-white/10 border border-white/15 rounded-2xl p-2 backdrop-blur-md"
            >
              {speechSupported && (
                <button
                  type="button"
                  onClick={handleOrbClick}
                  className={`p-3 rounded-xl transition-all ${
                    liveState === "listening"
                      ? "bg-emerald-500 text-white animate-pulse"
                      : "bg-white/10 hover:bg-white/20 text-white"
                  }`}
                  title={
                    liveState === "listening" ? "Stop listening" : "Start speaking"
                  }
                >
                  {liveState === "listening" ? (
                    <MicOff className="w-5 h-5" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </button>
              )}

              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder={`Ask Aarav anything, ${userName}...`}
                className="flex-1 bg-transparent text-white placeholder-white/50 text-sm px-2 focus:outline-none"
              />

              <button
                type="submit"
                disabled={!manualInput.trim() || liveState === "thinking"}
                className="p-3 rounded-xl bg-indigo-500 hover:bg-indigo-600 disabled:opacity-40 text-white transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default GeminiLiveOverlay;
