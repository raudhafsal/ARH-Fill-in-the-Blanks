"use client";

import { createClient } from "@/lib/supabase/client";
import type { HeldOrder } from "./types";

/**
 * Held (pre-payment) orders are stored in the database (table `held_orders`) so they survive
 * closing the POS and show on every device. If the database can't be reached (offline), the
 * order is kept in this browser instead and moved to the database the next time it loads.
 */

const MAX_AGE_DAYS = 30;

function localKey(cashierId: string): string {
  return `arh_pos_held_orders_${cashierId}`;
}

function readLocal(cashierId: string): HeldOrder[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(localKey(cashierId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocal(cashierId: string, orders: HeldOrder[]) {
  if (typeof window === "undefined") return;
  try {
    if (orders.length === 0) window.localStorage.removeItem(localKey(cashierId));
    else window.localStorage.setItem(localKey(cashierId), JSON.stringify(orders));
  } catch {
    // ignore quota errors
  }
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now());
}

function toRow(cashierId: string, cashierName: string | null, o: HeldOrder) {
  return {
    id: o.id,
    cashier_id: cashierId,
    cashier_name: cashierName,
    cart: o.cart,
    order_type: o.orderType,
    order_notes: o.orderNotes,
    customer_id: o.customerId,
    customer_name: o.customerName,
    order_discount: o.orderDiscount,
    held_at: o.heldAt,
  };
}

function fromRow(r: any): HeldOrder {
  return {
    id: r.id,
    heldAt: r.held_at,
    cart: r.cart,
    orderType: r.order_type,
    orderNotes: r.order_notes ?? "",
    customerId: r.customer_id ?? null,
    customerName: r.customer_name ?? null,
    orderDiscount: r.order_discount,
    heldByName: r.cashier_name ?? null,
  };
}

export async function holdOrder(
  cashierId: string,
  cashierName: string | null,
  order: Omit<HeldOrder, "id" | "heldAt">
): Promise<HeldOrder> {
  const entry: HeldOrder = { ...order, id: newId(), heldAt: new Date().toISOString(), heldByName: cashierName };
  try {
    const supabase = createClient();
    const { error } = await supabase.from("held_orders").insert(toRow(cashierId, cashierName, entry));
    if (error) throw error;
  } catch {
    writeLocal(cashierId, [...readLocal(cashierId), entry]);
  }
  return entry;
}

export async function listHeldOrders(cashierId: string, cashierName: string | null): Promise<HeldOrder[]> {
  const local = readLocal(cashierId);
  let remote: HeldOrder[] = [];
  try {
    const supabase = createClient();

    // Move anything saved on this device while offline (or by the old version) into the database.
    if (local.length > 0) {
      const { error } = await supabase
        .from("held_orders")
        .upsert(local.map((o) => toRow(cashierId, cashierName, o)), { onConflict: "id", ignoreDuplicates: true });
      if (!error) writeLocal(cashierId, []);
    }

    const cutoff = new Date(Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000).toISOString();
    await supabase.from("held_orders").delete().lt("held_at", cutoff);

    const { data, error } = await supabase.from("held_orders").select("*").gte("held_at", cutoff).order("held_at", { ascending: false });
    if (error) throw error;
    remote = (data ?? []).map(fromRow);
  } catch {
    return [...readLocal(cashierId)].sort((a, b) => (a.heldAt < b.heldAt ? 1 : -1));
  }
  const stillLocal = readLocal(cashierId);
  return [...remote, ...stillLocal].sort((a, b) => (a.heldAt < b.heldAt ? 1 : -1));
}

export async function discardHeldOrder(cashierId: string, id: string) {
  writeLocal(cashierId, readLocal(cashierId).filter((o) => o.id !== id));
  try {
    const supabase = createClient();
    await supabase.from("held_orders").delete().eq("id", id);
  } catch {
    // ignore
  }
}
