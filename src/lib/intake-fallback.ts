import { tokenize } from "@/lib/matching/signals";
import type { ItemCategory, PublicAttributes } from "@/lib/types";

/** Keywords that identify each category, checked in order. */
const CATEGORY_WORDS: readonly (readonly [ItemCategory, readonly string[]])[] = [
  ["phone", ["phone", "iphone", "galaxy", "mobile", "smartphone", "pixel"]],
  ["wallet", ["wallet", "purse", "billfold", "bifold"]],
  ["bag", ["bag", "backpack", "rucksack", "handbag", "tote", "satchel"]],
  ["keys", ["key", "keys", "keychain", "keyring"]],
  ["headphones", ["earbuds", "headphones", "airpods", "earphones", "headset", "buds"]],
  ["laptop", ["laptop", "macbook", "notebook", "chromebook"]],
  ["watch", ["watch", "wristwatch", "smartwatch"]],
  ["jewellery", ["ring", "necklace", "bracelet", "earring", "chain", "pendant", "bangle"]],
  ["id-card", ["card", "aadhaar", "passport", "licence", "license", "badge"]],
  ["bottle", ["bottle", "flask", "tumbler"]],
  ["umbrella", ["umbrella"]],
  ["clothing", ["jacket", "hoodie", "scarf", "cap", "hat", "sweater", "coat", "shirt"]],
];

const COLOURS = [
  "black",
  "white",
  "grey",
  "gray",
  "silver",
  "gold",
  "brass",
  "red",
  "blue",
  "navy",
  "green",
  "yellow",
  "orange",
  "pink",
  "purple",
  "brown",
  "beige",
  "maroon",
];

const BRANDS = [
  "apple",
  "samsung",
  "oneplus",
  "xiaomi",
  "redmi",
  "google",
  "sony",
  "boat",
  "jbl",
  "titan",
  "fastrack",
  "casio",
  "fossil",
  "wildcraft",
  "skybags",
  "nike",
  "adidas",
  "puma",
  "dell",
  "lenovo",
  "asus",
  "milton",
];

function detectCategory(words: Set<string>): ItemCategory {
  const match = CATEGORY_WORDS.find(([, keys]) => keys.some((k) => words.has(k)));
  return match?.[0] ?? "other";
}

/**
 * Deterministic attribute extraction from text alone. Used when the vision model is
 * unavailable or over budget, so reporting never fails.
 */
export function fallbackAttributes(title: string, description: string): PublicAttributes {
  const text = `${title} ${description}`;
  const words = tokenize(text);
  const brand = BRANDS.find((b) => words.has(b)) ?? null;
  const colours = COLOURS.filter((c) => words.has(c));
  const category = detectCategory(words);
  return {
    category,
    colours,
    brand: brand ? brand.charAt(0).toUpperCase() + brand.slice(1) : null,
    distinguishingMarks: [],
    condition: "unknown",
    summary: description.slice(0, 200),
    altText: `Photo of the reported item: ${title}`.slice(0, 200),
  };
}
