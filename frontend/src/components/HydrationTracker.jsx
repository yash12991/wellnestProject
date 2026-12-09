import React, { useState } from "react";
import { Droplet, Plus, Minus, RotateCcw, Award } from "lucide-react";

const DAILY_GOAL_GLASSES = 8;

const getTodayKey = () => {
  const today = new Date().toISOString().split("T")[0];
  return `wellnest_hydration_${today}`;
};

/**
 * Interactive daily water intake tracker persisted per day in localStorage.
 */
const HydrationTracker = () => {
  const [glasses, setGlasses] = useState(() => {
    try {
      const saved = localStorage.getItem(getTodayKey());
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  });

  const updateGlasses = (nextVal) => {
    const clamped = Math.max(0, Math.min(20, nextVal));
    setGlasses(clamped);
    try {
      localStorage.setItem(getTodayKey(), String(clamped));
    } catch {
      // Ignore storage quota errors
    }
  };

  const pct = Math.min(100, Math.round((glasses / DAILY_GOAL_GLASSES) * 100));
  const goalReached = glasses >= DAILY_GOAL_GLASSES;

  return (
    <div className="bg-white rounded-3xl p-5 shadow-lg border border-gray-100">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center">
            <Droplet className="w-5 h-5 text-sky-500" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900">Daily Hydration</h3>
            <p className="text-xs text-gray-500">
              {glasses * 250} ml / {DAILY_GOAL_GLASSES * 250} ml
            </p>
          </div>
        </div>
        {goalReached && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <Award className="w-3.5 h-3.5" />
            Goal!
          </span>
        )}
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden mb-3">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            goalReached
              ? "bg-gradient-to-r from-emerald-500 to-teal-500"
              : "bg-gradient-to-r from-sky-400 to-blue-500"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Glass Dots */}
      <div className="grid grid-cols-8 gap-1.5 mb-4">
        {Array.from({ length: DAILY_GOAL_GLASSES }).map((_, idx) => {
          const filled = idx < glasses;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => updateGlasses(idx + 1)}
              title={`Set to ${idx + 1} glasses`}
              className={`h-6 rounded-lg border transition-all ${
                filled
                  ? "bg-sky-500 border-sky-500 shadow-sm"
                  : "bg-gray-50 border-gray-200 hover:border-sky-300"
              }`}
            />
          );
        })}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => updateGlasses(glasses - 1)}
          disabled={glasses === 0}
          className="p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-40 transition-colors"
          title="Remove 1 glass"
        >
          <Minus className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => updateGlasses(glasses + 1)}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-semibold transition-all shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Glass (250ml)
        </button>

        <button
          type="button"
          onClick={() => updateGlasses(0)}
          disabled={glasses === 0}
          className="p-2 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-100 disabled:opacity-40 transition-colors"
          title="Reset today's hydration"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default HydrationTracker;
