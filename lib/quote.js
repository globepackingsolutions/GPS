"use client";
import { useSyncExternalStore } from "react";
const KEY = "gps-quote", EMPTY = [];
let items;
const subs = new Set();
function read() {
  if (items) return items;
  try { items = JSON.parse(localStorage.getItem(KEY)) || []; } catch { items = []; }
  return items;
}
export function setQuote(next) {
  items = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  subs.forEach(f => f());
}
export function addToQuote(p) {
  if (!read().some(i => i.id === p.id)) setQuote([...read(), { id: p.id, name: p.name, qty: 100 }]);
}
export function useQuote() {
  return useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), read, () => EMPTY);
}
