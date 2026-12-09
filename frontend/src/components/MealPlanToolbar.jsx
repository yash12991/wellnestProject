import React, { useMemo, useState } from "react";
import {
  MagnifyingGlassIcon,
  ShoppingBagIcon,
  XMarkIcon,
  CheckIcon,
  ClipboardDocumentIcon,
} from "@heroicons/react/24/outline";
import { QUICK_STORES, extractGroceryQuery } from "../utils/quickCommerce";

const DAY_SHORT_LABELS = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

const STORAGE_KEY = "wellnest_grocery_checked_v1";

/**
 * Displays weekly macro totals, calorie progress, day/search filters,
 * and an interactive Grocery & Meal Prep Checklist modal.
 */
const MealPlanToolbar = ({
  mealPlan = [],
  totalCalories = 0,
  consumedCalories = 0,
  selectedDay,
  onSelectDay,
  searchQuery,
  onSearchChange,
}) => {
  const [groceryOpen, setGroceryOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [checkedItems, setCheckedItems] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const today = new Date()
    .toLocaleDateString("en-US", { weekday: "long" })
    .toLowerCase();

  const macros = useMemo(() => {
    return mealPlan.reduce(
      (acc, entry) => {
        ["breakfast", "lunch", "dinner"].forEach((slot) => {
          const meal = entry?.[slot];
          if (meal) {
            acc.protein += Number(meal.protein) || 0;
            acc.carbs += Number(meal.carbs) || 0;
            acc.fats += Number(meal.fats) || 0;
          }
        });
        return acc;
      },
      { protein: 0, carbs: 0, fats: 0 }
    );
  }, [mealPlan]);

  const completionPct =
    totalCalories > 0
      ? Math.min(100, Math.round((consumedCalories / totalCalories) * 100))
      : 0;

  const groceryEntries = useMemo(() => {
    const items = [];
    mealPlan.forEach((entry) => {
      if (selectedDay !== "all" && selectedDay !== "today" && entry.day !== selectedDay) {
        return;
      }
      if (selectedDay === "today" && entry.day !== today) {
        return;
      }
      ["breakfast", "lunch", "dinner"].forEach((slot) => {
        const meal = entry?.[slot];
        if (meal?.dish) {
          items.push({
            id: `${entry.day}-${slot}-${meal.dish}`,
            day: entry.day,
            slot,
            dish: meal.dish,
            calories: meal.calories || 0,
            recipe: meal.recipe || "",
          });
        }
      });
    });
    return items;
  }, [mealPlan, selectedDay, today]);

  const toggleChecked = (id) => {
    setCheckedItems((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const clearChecked = () => {
    setCheckedItems({});
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const copyGroceryList = async () => {
    const text = groceryEntries
      .map(
        (item) =>
          `${checkedItems[item.id] ? "[x]" : "[ ]"} ${item.day.toUpperCase()} (${item.slot}): ${item.dish}`
      )
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="mt-6 space-y-4">
      {/* Weekly Macro & Calorie Progress Bar */}
      {mealPlan.length > 0 && (
        <div className="bg-gradient-to-r from-gray-50 via-white to-emerald-50/40 rounded-2xl p-4 border border-gray-200 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center justify-between text-xs font-semibold text-gray-600 mb-1.5">
                <span>Weekly Calorie Progress</span>
                <span className="text-emerald-700 font-bold">
                  {consumedCalories} / {totalCalories} kcal ({completionPct}%)
                </span>
              </div>
              <div className="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 sm:gap-3">
              <div className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-100 text-xs font-semibold text-blue-800">
                Protein: <span className="font-bold">{Math.round(macros.protein)}g</span>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-100 text-xs font-semibold text-amber-800">
                Carbs: <span className="font-bold">{Math.round(macros.carbs)}g</span>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-100 text-xs font-semibold text-rose-800">
                Fats: <span className="font-bold">{Math.round(macros.fats)}g</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search, Day Filter Pills & Grocery List Trigger */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: "All Days" },
            { id: "today", label: "Today" },
            ...Object.entries(DAY_SHORT_LABELS).map(([id, label]) => ({
              id,
              label,
            })),
          ].map((pill) => {
            const active = selectedDay === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => onSelectDay(pill.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  active
                    ? "bg-gray-900 text-white shadow-sm"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <MagnifyingGlassIcon className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search dishes or recipes..."
              className="w-full pl-9 pr-8 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900/15 focus:border-gray-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                title="Clear search"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setGroceryOpen(true)}
            disabled={mealPlan.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white text-sm font-semibold shadow-sm transition-all"
          >
            <ShoppingBagIcon className="h-4 w-4" />
            Prep & Grocery List
          </button>
        </div>
      </div>

      {/* Grocery / Meal Prep Checklist Modal */}
      {groceryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50">
              <div>
                <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <ShoppingBagIcon className="h-5 w-5 text-emerald-600" />
                  Weekly Meal Prep & Grocery Checklist
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {groceryEntries.filter((i) => checkedItems[i.id]).length} of{" "}
                  {groceryEntries.length} meals prepped
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGroceryOpen(false)}
                className="p-2 rounded-xl text-gray-500 hover:bg-gray-200 hover:text-gray-800 transition-colors"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-2.5 flex-1">
              {groceryEntries.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-8">
                  No meals found for the selected filter.
                </p>
              ) : (
                groceryEntries.map((item) => {
                  const isDone = !!checkedItems[item.id];
                  return (
                    <div
                      key={item.id}
                      onClick={() => toggleChecked(item.id)}
                      className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all ${
                        isDone
                          ? "bg-emerald-50/60 border-emerald-200 opacity-75"
                          : "bg-white border-gray-200 hover:border-gray-300 hover:shadow-sm"
                      }`}
                    >
                      <div
                        className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                          isDone
                            ? "bg-emerald-600 border-emerald-600 text-white"
                            : "border-gray-300 bg-white"
                        }`}
                      >
                        {isDone && <CheckIcon className="h-3.5 w-3.5" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-sm font-semibold ${
                              isDone ? "line-through text-gray-500" : "text-gray-900"
                            }`}
                          >
                            {item.dish}
                          </span>
                          <span className="text-xs font-medium px-2 py-0.5 rounded-lg bg-gray-100 text-gray-600 capitalize shrink-0">
                            {item.day} · {item.slot}
                          </span>
                        </div>
                        {item.recipe && (
                          <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                            {item.recipe}
                          </p>
                        )}
                        <div
                          className="flex items-center gap-1.5 flex-wrap mt-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {QUICK_STORES.map((store) => (
                            <a
                              key={store.id}
                              href={store.buildUrl(extractGroceryQuery(item.dish))}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border transition-colors ${store.badgeClass}`}
                            >
                              {store.name}
                            </a>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50">
              <button
                type="button"
                onClick={clearChecked}
                className="text-xs font-semibold text-gray-600 hover:text-gray-900 underline"
              >
                Reset checklist
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyGroceryList}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-semibold transition-all"
                >
                  <ClipboardDocumentIcon className="h-4 w-4" />
                  {copied ? "Copied!" : "Copy List"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MealPlanToolbar;
