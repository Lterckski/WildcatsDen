"use client";

import { createContext, use, useEffect, useState, type ReactNode } from "react";

export type CartItem = {
  variantId: string;
  slug: string;
  name: string;
  size: string;
  price: number;
  image: string;
  qty: number;
  stock: number;
  preorder?: boolean;
};

type Cart = {
  items: CartItem[];
  add: (item: CartItem) => void;
  setQty: (variantId: string, qty: number) => void;
  clear: () => void;
  count: number;
  total: number;
};

const CartContext = createContext<Cart | null>(null);
const KEY = "wildcats-den-bag";
const MAX_PREORDER_QTY = 10;

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the saved bag only exists in the browser
      setItems(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
    } catch {}
  }, []);

  const save = (next: CartItem[]) => {
    setItems(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  };

  const maxFor = (item: Pick<CartItem, "stock" | "preorder">) =>
    item.preorder ? MAX_PREORDER_QTY : Math.max(0, item.stock);

  const setQty = (variantId: string, qty: number) =>
    save(
      items
        .map((i) => (i.variantId === variantId ? { ...i, qty: Math.min(qty, maxFor(i)) } : i))
        .filter((i) => i.qty > 0),
    );

  const add = (item: CartItem) => {
    const existing = items.find((i) => i.variantId === item.variantId);
    if (existing) {
      const updated = { ...existing, stock: item.stock, preorder: item.preorder };
      const nextQty = Math.min(existing.qty + item.qty, maxFor(updated));
      save(items.map((i) => (i.variantId === item.variantId ? { ...updated, qty: nextQty } : i)));
    } else {
      const nextQty = Math.min(item.qty, maxFor(item));
      if (nextQty > 0) save([...items, { ...item, qty: nextQty }]);
    }
  };

  return (
    <CartContext
      value={{
        items,
        add,
        setQty,
        clear: () => save([]),
        count: items.reduce((n, i) => n + i.qty, 0),
        total: items.reduce((n, i) => n + i.qty * i.price, 0),
      }}
    >
      {children}
    </CartContext>
  );
}

export function useCart() {
  const cart = use(CartContext);
  if (!cart) throw new Error("useCart needs CartProvider");
  return cart;
}
