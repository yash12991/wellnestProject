import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  X,
  Send,
  CheckCircle2,
  Loader2,
  Wand2,
  ChevronDown,
  Calendar,
  Check,
} from "lucide-react";
import axios from "axios";
import { API_URL } from "../utils/api";

const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const MEALS = ["breakfast", "lunch", "dinner"];

const QUICK_PROMPTS = [
  "Make it high-protein",
  "Lighter & under 450 kcal",
  "Quick 15-min recipe",
  "Vegetarian option",
];

const detectDayAndMeal = (text, fallbackDay, fallbackMeal) => {
  const lower = text.toLowerCase();
  const matchedDay = DAYS.find((d) => lower.includes(d)) || fallbackDay;
  const matchedMeal = MEALS.find((m) => lower.includes(m)) || fallbackMeal;
  return { dayOfWeek: matchedDay, mealType: matchedMeal };
};

/**
 * Floating AI Chatbot popup on the Meal Plan page that lets users
 * update any day/slot of their meal plan using natural language.
 */
const MealPlanChatPopup = () => {
  const todayName = new Date()
    .toLocaleDateString("en-US", { weekday: "long" })
    .toLowerCase();

  const [isOpen, setIsOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState(
    DAYS.includes(todayName) ? todayName : "monday"
  );
  const [selectedMeal, setSelectedMeal] = useState("lunch");
  const [input, setInput] = useState("");
  const [updating, setUpdating] = useState(false);
  const [dayMenuOpen, setDayMenuOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      sender: "ai",
      text: "Hi! Pick a day & meal above (or mention them in your message) and tell me how you'd like to update your plan.",
    },
  ]);

  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  const handleSend = async (customText) => {
    const text = (customText ?? input).trim();
    if (!text || updating) return;

    if (!customText) setInput("");

    const { dayOfWeek, mealType } = detectDayAndMeal(
      text,
      selectedDay,
      selectedMeal
    );
    setSelectedDay(dayOfWeek);
    setSelectedMeal(mealType);

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: `${text} (${dayOfWeek} · ${mealType})`,
    };
    setMessages((prev) => [...prev, userMsg]);
    setUpdating(true);

    try {
      const token = localStorage.getItem("accessToken");
      const res = await axios.post(
        `${API_URL}/v1/api/chat/meal/ai-update`,
        {
          dayOfWeek,
          mealType,
          instruction: text,
          autoConfirm: true,
          allowFromPlanner: true,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const updatedMeal =
        res.data?.data?.newMeal || res.data?.data?.meal || res.data?.data;
      const dishName = updatedMeal?.dish
        ? `**${updatedMeal.dish}** (${updatedMeal.calories || "?"} kcal)`
        : `${dayOfWeek}'s ${mealType}`;

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: "ai",
          success: true,
          text: `Updated ${dayOfWeek} ${mealType} to ${dishName.replace(/\*\*/g, "")}! Your meal plan is refreshed.`,
        },
      ]);

      window.dispatchEvent(new Event("mealplan:updated"));
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        "Could not update that meal right now. Please try again.";
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: "ai",
          error: true,
          text: msg,
        },
      ]);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: "spring", damping: 24, stiffness: 300 }}
            className="mb-3 w-[92vw] sm:w-[400px] bg-white rounded-3xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[80vh]"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-gray-900 via-indigo-950 to-purple-950 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
                  <Wand2 className="w-4 h-4 text-emerald-300" />
                </div>
                <div>
                  <h3 className="text-sm font-bold">AI Meal Plan Editor</h3>
                  <p className="text-[11px] text-indigo-200">
                    Instant AI meal swaps & customization
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-xl hover:bg-white/15 transition-colors"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Target Day & Meal Selector */}
            <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-100 flex items-center gap-2 relative">
              <div className="relative flex-1">
                <button
                  type="button"
                  onClick={() => setDayMenuOpen((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-xs font-semibold capitalize bg-white border border-gray-200 hover:border-indigo-300 rounded-xl px-3 py-2 text-gray-800 shadow-sm transition-all"
                >
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                    {selectedDay}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${
                      dayMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {dayMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.97 }}
                      transition={{ duration: 0.15 }}
                      className="absolute left-0 right-0 mt-1.5 bg-white rounded-2xl shadow-xl border border-gray-200 py-1.5 z-50 overflow-hidden"
                    >
                      {DAYS.map((d) => {
                        const active = selectedDay === d;
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => {
                              setSelectedDay(d);
                              setDayMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                              active
                                ? "bg-indigo-50 text-indigo-700"
                                : "text-gray-700 hover:bg-gray-50"
                            }`}
                          >
                            <span>{d}</span>
                            {active && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex bg-gray-200/70 rounded-xl p-0.5">
                {MEALS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSelectedMeal(m)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition-all ${
                      selectedMeal === m
                        ? "bg-white text-gray-900 shadow-sm"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Messages */}
            <div className="p-4 space-y-3 overflow-y-auto flex-1 min-h-[200px] max-h-[320px] bg-white">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${
                    msg.sender === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.sender === "user"
                        ? "bg-gray-900 text-white rounded-br-sm"
                        : msg.error
                        ? "bg-rose-50 text-rose-700 border border-rose-200 rounded-bl-sm"
                        : msg.success
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-bl-sm"
                        : "bg-gray-100 text-gray-800 rounded-bl-sm"
                    }`}
                  >
                    {msg.success && (
                      <CheckCircle2 className="w-3.5 h-3.5 inline mr-1.5 text-emerald-600" />
                    )}
                    {msg.text}
                  </div>
                </div>
              ))}
              {updating && (
                <div className="flex justify-start">
                  <div className="bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-2xl rounded-bl-sm px-3.5 py-2 text-xs flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Updating {selectedDay} {selectedMeal}...
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Quick Prompts */}
            <div className="px-4 py-2 border-t border-gray-100 bg-gray-50/70 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={updating}
                  onClick={() => handleSend(q)}
                  className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white border border-gray-200 text-gray-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="p-3 border-t border-gray-100 bg-white flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Edit ${selectedDay} ${selectedMeal}...`}
                className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="submit"
                disabled={!input.trim() || updating}
                className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 text-white transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Toggle Button */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => setIsOpen((v) => !v)}
        className="ml-auto flex items-center gap-2 px-5 py-3.5 rounded-full bg-gradient-to-r from-gray-900 via-indigo-900 to-purple-900 text-white text-sm font-bold shadow-2xl border border-white/15 hover:shadow-indigo-500/30 transition-all"
      >
        <Sparkles className="w-4 h-4 text-emerald-300" />
        <span>{isOpen ? "Close AI Editor" : "AI Meal Editor"}</span>
      </motion.button>
    </div>
  );
};

export default MealPlanChatPopup;
