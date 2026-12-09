import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShoppingCart, ExternalLink, Check } from "lucide-react";
import { API_URL } from "../utils/api";
import {
  QUICK_STORES,
  matchStoreProducts,
  extractIngredientsList,
} from "../utils/quickCommerce";

/**
 * Renders recommended WellNest Store products for a given meal plus
 * clickable fresh-ingredient chips that open Blinkit/Zepto/BigBasket/Amazon/Flipkart.
 */
const MealProductRecommendations = ({
  dish = "",
  recipe = "",
  storeProducts = [],
  onAddToCart,
}) => {
  const navigate = useNavigate();
  const [addedId, setAddedId] = useState(null);
  const [activeStoreId, setActiveStoreId] = useState("blinkit");

  const recommended = matchStoreProducts(`${dish} ${recipe}`, storeProducts, 2);
  const ingredients = extractIngredientsList(dish, recipe, 6);
  const activeStore =
    QUICK_STORES.find((s) => s.id === activeStoreId) || QUICK_STORES[0];

  const handleAdd = async (product) => {
    if (!onAddToCart) return;
    const ok = await onAddToCart(product);
    if (ok) {
      setAddedId(product._id);
      setTimeout(() => setAddedId(null), 1800);
    }
  };

  return (
    <div className="mt-3 pt-3 border-t border-gray-200/80 space-y-3">
      {recommended.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 mb-1.5">
            Recommended from WellNest Store
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {recommended.map((product) => {
              const isAdded = addedId === product._id;
              return (
                <div
                  key={product._id}
                  className="flex items-center justify-between gap-2 bg-white border border-indigo-100 rounded-xl p-2 shadow-sm"
                >
                  <div
                    onClick={() => navigate(`/dashboard/shop/product/${product._id}`)}
                    className="flex items-center gap-2 min-w-0 cursor-pointer"
                  >
                    <img
                      src={
                        product.image
                          ? `${API_URL}/assets/${product.image}`
                          : `${API_URL}/assets/placeholder.png`
                      }
                      alt={product.name}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = `${API_URL}/assets/placeholder.png`;
                      }}
                      className="w-9 h-9 rounded-lg object-cover shrink-0 bg-gray-100"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-gray-900 truncate hover:text-indigo-600">
                        {product.name}
                      </p>
                      <p className="text-[11px] font-bold text-indigo-600">
                        Rs.{product.price?.toFixed(0) || "0"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAdd(product)}
                    disabled={product.inStock === false}
                    className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                      isAdded
                        ? "bg-emerald-600 text-white"
                        : "bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-gray-300"
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-3 h-3" />
                        Added
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="w-3 h-3" />
                        Add
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {dish && ingredients.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-semibold text-gray-600 flex items-center gap-1">
              <ExternalLink className="w-3 h-3 text-emerald-600" />
              Click any ingredient to order on{" "}
              <span className="font-bold text-gray-900">{activeStore.name}</span>:
            </span>
            <div className="flex items-center gap-1 flex-wrap">
              {QUICK_STORES.map((store) => (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => setActiveStoreId(store.id)}
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border transition-all ${
                    activeStoreId === store.id
                      ? "ring-2 ring-gray-900/20 " + store.badgeClass
                      : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  {store.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {ingredients.map((ingredient) => (
              <a
                key={ingredient}
                href={activeStore.buildUrl(ingredient)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-gray-200 hover:border-emerald-400 hover:bg-emerald-50 text-xs font-semibold text-gray-800 capitalize shadow-sm transition-all"
              >
                <span>{ingredient}</span>
                <ExternalLink className="w-2.5 h-2.5 text-emerald-600" />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MealProductRecommendations;
