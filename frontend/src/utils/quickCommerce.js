/**
 * External quick-commerce & e-commerce deep-link helpers and
 * meal-to-product recommendation matching.
 */

export function extractGroceryQuery(text = "") {
  if (!text) return "";
  const stopWords = new Set([
    "with", "and", "or", "in", "on", "of", "the", "a", "an", "for", "style",
    "homemade", "roasted", "grilled", "steamed", "boiled", "baked", "fried",
    "spiced", "crispy", "healthy", "fresh", "bowl", "salad", "curry", "masala",
    "soup", "wrap", "sandwich", "smoothie", "toast", "cheela", "pulao", "khichdi",
    "paratha", "roti", "stir", "fry", "special", "classic", "quick", "easy",
  ]);
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stopWords.has(w));
  return (words.slice(0, 3).join(" ") || text).trim();
}

export const QUICK_STORES = [
  {
    id: "blinkit",
    name: "Blinkit",
    badgeClass:
      "bg-yellow-100 text-yellow-900 border-yellow-300 hover:bg-yellow-200",
    buildUrl: (query) =>
      `https://blinkit.com/s/?q=${encodeURIComponent(query.trim())}`,
  },
  {
    id: "zepto",
    name: "Zepto",
    badgeClass:
      "bg-purple-100 text-purple-900 border-purple-300 hover:bg-purple-200",
    buildUrl: (query) =>
      `https://www.zeptonow.com/search?query=${encodeURIComponent(query.trim())}`,
  },
  {
    id: "bigbasket",
    name: "BigBasket",
    badgeClass:
      "bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200",
    buildUrl: (query) =>
      `https://www.bigbasket.com/ps/?q=${encodeURIComponent(query.trim())}`,
  },
  {
    id: "amazon",
    name: "Amazon",
    badgeClass:
      "bg-orange-100 text-orange-900 border-orange-300 hover:bg-orange-200",
    buildUrl: (query) =>
      `https://www.amazon.in/s?k=${encodeURIComponent(query.trim())}`,
  },
  {
    id: "flipkart",
    name: "Flipkart",
    badgeClass:
      "bg-blue-100 text-blue-900 border-blue-300 hover:bg-blue-200",
    buildUrl: (query) =>
      `https://www.flipkart.com/search?q=${encodeURIComponent(query.trim())}`,
  },
];

/**
 * Matches WellNest store products to a meal's dish/recipe/macros.
 */
export function matchStoreProducts(mealText = "", products = [], limit = 3) {
  if (!Array.isArray(products) || products.length === 0) return [];

  const tokens = mealText
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const scored = products.map((product) => {
    const haystack = `${product.name || ""} ${product.category || ""} ${
      product.description || ""
    } ${product.brand || ""}`.toLowerCase();

    let score = 0;
    tokens.forEach((token) => {
      if (haystack.includes(token)) score += 3;
    });

    if (
      (mealText.toLowerCase().includes("protein") ||
        mealText.toLowerCase().includes("paneer") ||
        mealText.toLowerCase().includes("chicken") ||
        mealText.toLowerCase().includes("egg")) &&
      (haystack.includes("protein") || haystack.includes("whey"))
    ) {
      score += 4;
    }

    if (product.isPopular) score += 1;
    if (product.inStock === false) score -= 5;

    return { product, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.product);
}
