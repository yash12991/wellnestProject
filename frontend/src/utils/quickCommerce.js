/**
 * External quick-commerce & e-commerce deep-link helpers and
 * meal-to-product recommendation matching.
 */

const FRESH_INGREDIENTS = [
  "tomato", "tomatoes", "onion", "onions", "garlic", "ginger", "spinach", "palak",
  "paneer", "tofu", "moong dal", "dal", "lentils", "chickpeas", "chana", "rajma",
  "oats", "quinoa", "brown rice", "rice", "poha", "suji", "semolina", "besan",
  "eggs", "egg", "chicken", "fish", "salmon", "tuna", "milk", "almond milk",
  "yogurt", "greek yogurt", "curd", "butter", "ghee", "cheese", "olive oil",
  "peanut butter", "almond butter", "almonds", "walnuts", "chia seeds", "flax seeds",
  "banana", "apple", "berries", "blueberry", "strawberry", "mango", "avocado",
  "lemon", "mint", "coriander", "cilantro", "curry leaves", "green chili",
  "capsicum", "bell pepper", "broccoli", "carrot", "cucumber", "mushroom",
  "potato", "sweet potato", "peas", "corn", "cabbage", "cauliflower", "beans",
  "bread", "whole wheat bread", "tortilla", "honey", "whey protein",
];

/**
 * Extracts individual fresh grocery ingredients from a dish title and recipe text.
 */
export function extractIngredientsList(dish = "", recipe = "", limit = 6) {
  const combined = `${dish} ${recipe}`.toLowerCase();
  const found = [];
  for (const item of FRESH_INGREDIENTS) {
    const regex = new RegExp(`\\b${item.replace(/\s+/g, "\\s+")}\\b`, "i");
    if (regex.test(combined)) {
      const normalized = item.replace(/s$/, (m) =>
        ["oats", "eggs", "almonds", "walnuts", "lentils", "chickpeas", "berries", "peas", "beans", "onions", "tomatoes"].includes(item)
          ? item
          : m
      );
      if (!found.includes(normalized)) found.push(item);
    }
    if (found.length >= limit) break;
  }
  return found.length > 0 ? found : [extractGroceryQuery(dish)].filter(Boolean);
}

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

const WORKOUT_ONLY_KEYWORDS = [
  "kettlebell",
  "yoga mat",
  "resistance band",
  "jump rope",
  "foam roller",
];

/**
 * Matches WellNest store products to a meal's dish/recipe/macros,
 * excluding unrelated workout equipment and avoiding random fallbacks.
 */
export function matchStoreProducts(mealText = "", products = [], limit = 2) {
  if (!Array.isArray(products) || products.length === 0) return [];

  const lowerMeal = mealText.toLowerCase();
  const tokens = lowerMeal
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const scored = products
    .filter((product) => {
      if (product.inStock === false) return false;
      const nameLower = (product.name || "").toLowerCase();
      return !WORKOUT_ONLY_KEYWORDS.some((kw) => nameLower.includes(kw));
    })
    .map((product) => {
      const nameLower = (product.name || "").toLowerCase();
      const haystack = `${nameLower} ${product.category || ""} ${
        product.description || ""
      } ${product.brand || ""}`.toLowerCase();

      let score = 0;
      tokens.forEach((token) => {
        if (haystack.includes(token)) score += 3;
      });

      // Breakfast / toast / oats / tea / nut butter matches
      if (
        /(oat|toast|bread|smoothie|shake|banana|berry|almond|breakfast|cheela|poha|upma)/.test(
          lowerMeal
        ) &&
        /(almond butter|herbal tea|meal replacement|protein energy bar)/.test(
          nameLower
        )
      ) {
        score += 5;
      }

      // High-protein / lunch / dinner / meal-prep matches
      if (
        /(protein|paneer|chicken|egg|dal|tofu|soy|lentil|quinoa)/.test(
          lowerMeal
        ) &&
        /(whey protein|protein energy bar|meal prep container|digital food scale)/.test(
          nameLower
        )
      ) {
        score += 5;
      }

      // Fish / salad / wellness / hydration matches
      if (
        /(fish|salmon|salad|bowl|soup|dinner|lunch|greens|spinach)/.test(
          lowerMeal
        ) &&
        /(omega-3|vitamin d3|meal prep container|smart water bottle)/.test(
          nameLower
        )
      ) {
        score += 4;
      }

      if (score > 0 && product.isPopular) score += 1;

      return { product, score };
    })
    .filter((entry) => entry.score > 0);

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.product);
}
