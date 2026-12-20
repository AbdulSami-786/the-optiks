import { STORE_CONFIG } from "./config";
import products from "./data/index.js";

export const MAX_QTY = 10;

// "Rs. 4,900"
export const formatPrice = (n) => `Rs. ${Number(n || 0).toLocaleString("en-US")}`;

// Accepts a numeric id ("12") or a slug ("acuvue-2")
export const getProduct = (key) =>
  /^\d+$/.test(String(key)) ? products.find((p) => p.id === Number(key)) : products.find((p) => p.slug && p.slug === key);

// lines = [{ product, quantity }]  — single source of truth for all totals
export function calcTotals(lines) {
  const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.quantity, 0);
  const delivery = subtotal === 0 ? 0 : STORE_CONFIG.deliveryFee;
  return { subtotal, delivery, total: subtotal + delivery };
}

// ---------- Contact lens powers ----------
// "-2.5" -> { value: "-2.50" }.  Plus or minus is compulsory so it can never be guessed.
export function parsePower(input, product) {
  const text = input.trim().replace(/[−–]/g, "-");
  if (!text) return { value: "" };
  if (product.focalType === "Toric") return text.length <= 40 ? { value: text } : { error: "Please keep this under 40 characters." };
  if (!/^[+-]?\d{1,2}(\.\d{1,2})?$/.test(text)) return { error: "Use a format like -2.50 or +1.25." };
  const n = Number(text);
  if (n !== 0 && !/^[+-]/.test(text)) return { error: "Add + or - before the number." };
  if (Math.abs(n) > 30 || !Number.isInteger(n * 4)) return { error: "Powers go in steps of 0.25." };
  const range = product.powerRange?.match(/-?\+?\d+\.\d+/g)?.map(Number);
  if (range?.length === 2 && (n < Math.min(...range) || n > Math.max(...range)))
    return { error: `This lens is listed from ${product.powerRange}.` };
  return { value: n === 0 ? "0.00" : `${n > 0 ? "+" : "-"}${Math.abs(n).toFixed(2)}` };
}

export function describeOptions(product, options) {
  if (product.category !== "Contact Lenses") return "";
  const eyes = [options?.right && `Right eye ${options.right}`, options?.left && `Left eye ${options.left}`].filter(Boolean);
  return eyes.length ? eyes.join(", ") : "Power: to be confirmed";
}
