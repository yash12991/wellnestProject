import React, { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  X,
  Sparkles,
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

/**
 * Fullscreen glassmorphic Gemini Live voice & real-time streaming experience.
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
  const [transcript, setTranscript] = useState("");
  const [aiCaption, setAiCaption] = useState(
    "Tap the orb or start speaking — I'm listening."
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
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = 1.03;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find(
          (v) =>
            v.lang.startsWith("en") &&
            (v.name.includes("Google") ||
              v.name.includes("Natural") ||
              v.name.includes("Samantha"))
        ) || voices.find((v) => v.lang.startsWith("en"));
      if (preferred) utterance.voice = preferred;

      utterance.onstart = () => setLiveState("speaking");
      utterance.onend = () => setLiveState("idle");
      utterance.onerror = () => setLiveState("idle");

      setLiveState("speaking");
      window.speechSynthesis.speak(utterance);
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
      setAiCaption("Thinking...");

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const systemPrompt = createSystemPrompt
        ? await createSystemPrompt()
        : "You are Aarav, WellNest's friendly AI nutrition and fitness assistant. Keep live voice replies concise, warm, and actionable (2-4 sentences unless asked for details).";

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
      ? "from-emerald-400 via-teal-400 to-cyan-500"
      : liveState === "thinking"
      ? "from-amber-400 via-fuchsia-500 to-purple-600"
      : liveState === "speaking"
      ? "from-blue-400 via-indigo-500 to-purple-500"
      : "from-indigo-500 via-purple-500 to-pink-500";

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex flex-col justify-between bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-6"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between max-w-4xl w-full mx-auto">
            <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-md">
              <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
              <span className="text-xs font-semibold tracking-wide uppercase">
                Gemini Live · WellNest
              </span>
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
                title="End Gemini Live"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Center Orb & Live Captions */}
          <div className="flex flex-col items-center justify-center flex-1 max-w-2xl w-full mx-auto text-center px-4">
            <div className="relative flex items-center justify-center mb-10">
              {/* Outer Ambient Pulse */}
              <motion.div
                animate={{
                  scale:
                    liveState === "listening" || liveState === "speaking"
                      ? [1, 1.25, 1]
                      : [1, 1.08, 1],
                  opacity:
                    liveState === "idle" ? [0.25, 0.4, 0.25] : [0.4, 0.7, 0.4],
                }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                className={`absolute w-52 h-52 rounded-full bg-gradient-to-tr ${orbGradient} blur-2xl`}
              />

              {/* Interactive Orb Button */}
              <motion.button
                type="button"
                onClick={handleOrbClick}
                whileTap={{ scale: 0.94 }}
                animate={{
                  scale:
                    liveState === "speaking"
                      ? [1, 1.06, 0.98, 1.04, 1]
                      : liveState === "listening"
                      ? [1, 1.04, 1]
                      : 1,
                }}
                transition={{ duration: 1.4, repeat: Infinity }}
                className={`relative w-36 h-36 rounded-full bg-gradient-to-tr ${orbGradient} shadow-2xl flex items-center justify-center border border-white/30 cursor-pointer`}
              >
                <Sparkles className="w-12 h-12 text-white drop-shadow-lg" />
              </motion.button>
            </div>

            <div className="text-xs font-semibold uppercase tracking-widest text-indigo-300 mb-3">
              {liveState === "listening"
                ? "Listening..."
                : liveState === "thinking"
                ? "Streaming from Gemini..."
                : liveState === "speaking"
                ? "Speaking (tap orb to interrupt)"
                : "Tap orb or mic to speak"}
            </div>

            {transcript && (
              <p className="text-sm text-emerald-300/90 font-medium mb-3 max-w-xl">
                “{transcript}”
              </p>
            )}

            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-6 py-4 max-h-48 overflow-y-auto w-full shadow-xl">
              <p className="text-base sm:text-lg text-white/95 leading-relaxed">
                {aiCaption}
              </p>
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
                placeholder="Or type a message in Live mode..."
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
