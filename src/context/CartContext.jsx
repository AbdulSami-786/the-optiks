import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MAX_QTY, calcTotals, getProduct } from "../utils";

// Cart lives in localStorage and stores ONLY { id, quantity, options? }.
// Names and prices always come from the product data. `options` holds lens powers.
const CART_KEY = "cart";
const clampQty = (q) => Math.min(MAX_QTY, Math.max(1, Math.floor(Number(q)) || 1));
const cleanOptions = (o) => {
  const text = (v) => (typeof v === "string" ? v.slice(0, 40) : "");
  const options = { right: text(o?.right), left: text(o?.left) };
  return options.right || options.left ? options : undefined;
};
const lineKey = (l) => (l.options ? `${l.id}|${l.options.right}|${l.options.left}` : String(l.id));
const makeLine = (id, quantity, options) => {
  const clean = cleanOptions(options);
  return { id, quantity: clampQty(quantity), ...(clean && { options: clean }) };
};

function loadCart() {
  try {
    const raw = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((l) => l && Number.isInteger(l.id) && Number(l.quantity) > 0)
      .map((l) => makeLine(l.id, l.quantity, l.options));
  } catch {
    return [];
  }
}

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

export function CartProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    setCart(loadCart());
    setInitialized(true);
  }, []);

  useEffect(() => {
    if (!initialized) return;
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      /* storage unavailable (private mode) — cart still works in memory */
    }
  }, [cart, initialized]);

  // keep several open tabs in sync
  useEffect(() => {
    const onStorage = (e) => e.key === CART_KEY && setCart(loadCart());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const lines = useMemo(
    () =>
      cart
        .map((l) => ({ key: lineKey(l), product: getProduct(l.id), quantity: l.quantity, options: l.options }))
        .filter((l) => l.product && l.product.available),
    [cart]
  );
  const count = useMemo(() => lines.reduce((s, l) => s + l.quantity, 0), [lines]);
  const totals = useMemo(() => calcTotals(lines), [lines]);

  const addItem = useCallback((id, qty = 1, options) => {
    const line = makeLine(id, qty, options);
    const key = lineKey(line);
    setCart((c) =>
      c.some((l) => lineKey(l) === key)
        ? c.map((l) => (lineKey(l) === key ? { ...l, quantity: clampQty(l.quantity + line.quantity) } : l))
        : [...c, line]
    );
  }, []);
  const setQuantity = useCallback(
    (key, qty) => setCart((c) => c.map((l) => (lineKey(l) === key ? { ...l, quantity: clampQty(qty) } : l))),
    []
  );
  const removeItem = useCallback((key) => setCart((c) => c.filter((l) => lineKey(l) !== key)), []);
  const clearCart = useCallback(() => setCart([]), []);

  const value = useMemo(
    () => ({ lines, count, totals, addItem, setQuantity, removeItem, clearCart }),
    [lines, count, totals, addItem, setQuantity, removeItem, clearCart]
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
