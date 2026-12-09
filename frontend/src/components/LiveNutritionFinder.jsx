import React, { useState, useEffect } from "react";
import { FiSearch, FiExternalLink, FiZap } from "react-icons/fi";
import { QUICK_STORES } from "../utils/quickCommerce";

const PRESET_QUERIES = [
  "Whey Protein",
  "Rolled Oats",
  "Peanut Butter",
  "Greek Yogurt",
  "Paneer",
  "Almonds",
  "Chia Seeds",
];

/**
 * Live food & supplement product lookup powered by Open Food Facts API,
 * paired with 1-tap Blinkit/Zepto/BigBasket/Amazon/Flipkart order links.
 */
const LiveNutritionFinder = () => {
  const [query, setQuery] = useState("Whey Protein");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const searchOpenFoodFacts = async (searchTerm) => {
    const q = (searchTerm ?? query).trim();
    if (!q) return;
    setLoading(true);
    setError("");
    try {
      const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
        q
      )}&search_simple=1&action=process&json=1&page_size=12&fields=product_name,brands,image_front_small_url,nutriments,code`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const valid = (data.products || []).filter((p) => p.product_name);
      setItems(valid);
    } catch {
      setError("Could not load live nutrition data right now. Please try again.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    searchOpenFoodFacts("Whey Protein");
  }, []);

  return (
    <div className="space-y-6">
      {/* Search & Quick Chips */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <FiZap className="text-emerald-600" />
              Live Global Food & Supplement Finder
            </h2>
            <p className="text-xs text-gray-500">
              Real-time product names, images & macros per 100g via Open Food Facts — order on any store in 1 tap.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            searchOpenFoodFacts();
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any food or supplement (e.g. Whey Protein, Oats, Paneer)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 bg-gray-50 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 text-white text-sm font-semibold transition-colors"
          >
            {loading ? "Searching..." : "Search"}
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {PRESET_QUERIES.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setQuery(preset);
                searchOpenFoodFacts(preset);
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                query.toLowerCase() === preset.toLowerCase()
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
              }`}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-64 rounded-2xl bg-white border border-gray-100 animate-pulse p-4"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.map((item, idx) => {
            const n = item.nutriments || {};
            const kcal = Math.round(n["energy-kcal_100g"] || 0);
            const protein = Number(n.proteins_100g || 0).toFixed(1);
            const carbs = Number(n.carbohydrates_100g || 0).toFixed(1);
            const fat = Number(n.fat_100g || 0).toFixed(1);

            return (
              <div
                key={`${item.code || idx}`}
                className="bg-white rounded-2xl border border-gray-100 shadow-md hover:shadow-xl transition-all p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="h-36 bg-gray-50 rounded-xl flex items-center justify-center overflow-hidden mb-3">
                    {item.image_front_small_url ? (
                      <img
                        src={item.image_front_small_url}
                        alt={item.product_name}
                        className="h-full w-full object-contain p-2"
                      />
                    ) : (
                      <span className="text-xs text-gray-400">No image</span>
                    )}
                  </div>

                  {item.brands && (
                    <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 mb-1.5">
                      {item.brands.split(",")[0]}
                    </span>
                  )}

                  <h3 className="text-sm font-bold text-gray-900 line-clamp-2 mb-2">
                    {item.product_name}
                  </h3>

                  <div className="grid grid-cols-4 gap-1 text-center bg-gray-50 rounded-xl p-2 text-[10px] font-semibold text-gray-700 mb-3">
                    <div>
                      <div className="text-gray-400">Kcal</div>
                      <div className="text-gray-900 font-bold">{kcal}</div>
                    </div>
                    <div>
                      <div className="text-gray-400">Prot</div>
                      <div className="text-blue-700 font-bold">{protein}g</div>
                    </div>
                    <div>
                      <div className="text-gray-400">Carb</div>
                      <div className="text-amber-700 font-bold">{carbs}g</div>
                    </div>
                    <div>
                      <div className="text-gray-400">Fat</div>
                      <div className="text-rose-700 font-bold">{fat}g</div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-gray-100">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="text-[10px] font-semibold text-gray-400 flex items-center gap-0.5 mr-0.5">
                      <FiExternalLink className="h-2.5 w-2.5" />
                      Order:
                    </span>
                    {QUICK_STORES.map((store) => (
                      <a
                        key={store.id}
                        href={store.buildUrl(item.product_name)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border transition-colors ${store.badgeClass}`}
                      >
                        {store.name}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LiveNutritionFinder;
