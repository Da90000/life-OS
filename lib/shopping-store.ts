import type { InventoryItem, ShoppingListItem } from "./types";
import { convertQuantity } from "./unit-conversions";
import { createClient } from "@/lib/supabase/client";

/**
 * Fetch all inventory items from Supabase.
 * Returns InventoryItem[] (dates converted as Date).
 */
export async function fetchInventoryFromSupabase(): Promise<InventoryItem[]> {
  const supabase = createClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("inventory")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return [];
  if (!data) return [];

  return data.map((item: any) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    basePrice: parseFloat(item.base_price) || 0,
    unit: item.unit,
    lastPaidPrice: item.last_paid_price ? parseFloat(item.last_paid_price) : undefined,
    createdAt: new Date(item.created_at),
  })) as InventoryItem[];
}

/**
 * Add a new inventory item to the Supabase 'inventory' table.
 * Returns the created InventoryItem (dates as Date).
 * If id is provided, it will be used as the item's ID in Supabase.
 */
export async function addInventoryItemToSupabase(
  item: Omit<InventoryItem, "id" | "createdAt">,
  id?: string
): Promise<InventoryItem | null> {
  const supabase = createClient();
  if (!supabase) return null;

  const payload: any = {
    name: item.name,
    category: item.category,
    base_price: item.basePrice,
    unit: item.unit,
    created_at: new Date().toISOString(),
  };
  if (id) payload.id = id;

  const { data, error } = await supabase
    .from("inventory")
    .insert(payload)
    .select()
    .single();

  if (error || !data) return null;

  return {
    id: data.id,
    name: data.name,
    category: data.category,
    basePrice: parseFloat(data.base_price) || 0,
    unit: data.unit,
    lastPaidPrice: data.last_paid_price ? parseFloat(data.last_paid_price) : undefined,
    createdAt: new Date(data.created_at),
  } as InventoryItem;
}

/**
 * Remove inventory item from the Supabase 'inventory' table.
 */
export async function deleteInventoryItemFromSupabase(id: string): Promise<boolean> {
  const supabase = createClient();
  if (!supabase) return false;
  const { error } = await supabase.from("inventory").delete().eq("id", id);
  return !error;
}

/**
 * Add purchased shopping items to the Supabase 'ledger' table.
 * Expects items to be ShoppingListItem[].
 * Returns array of inserted rows, or null if error.
 * You can modify this to set custom fields in your ledger schema.
 */
export async function addToLedger(items: ShoppingListItem[]): Promise<any[] | null> {
  if (!items.length) return [];
  const supabase = createClient();
  if (!supabase) return null;

  const payload = items.map((item) => {
    const price = item.manualPrice ?? item.basePrice;
    return {
      item_name: item.name,
      category: item.category,
      quantity: item.quantity,
      amount: price * item.quantity,
      created_at: new Date().toISOString(),
    };
  });

  const { data, error } = await supabase.from("ledger").insert(payload).select();
  if (error) return null;
  return data;
}

/**
 * The following INVENTORY operations use local storage for instant UI updates.
 * You can optionally sync these with Supabase using the async functions above.
 */

// --- Local State (to sync with UI instantly) ---
const INVENTORY_KEY = "shoplist-inventory";
const SHOPPING_LIST_KEY = "shoplist-shopping";

export function getInventory(): InventoryItem[] {
  if (typeof window === "undefined") return [];
  const stored = localStorage.getItem(INVENTORY_KEY);
  if (!stored) return [];
  const parsed = JSON.parse(stored);
  // Convert date strings back to Date objects
  return parsed.map((item: any) => ({
    ...item,
    createdAt: new Date(item.createdAt),
  }));
}

export function saveInventory(items: InventoryItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(INVENTORY_KEY, JSON.stringify(items));
}

/**
 * Add inventory item locally (synchronous version for UI updates).
 * Also syncs to Supabase in the background.
 */
export function addInventoryItem(
  item: Omit<InventoryItem, "id" | "createdAt">
): InventoryItem {
  const inventory = getInventory();
  const newItem: InventoryItem = {
    ...item,
    id: crypto.randomUUID(),
    createdAt: new Date(),
  };
  inventory.push(newItem);
  saveInventory(inventory);

  // Sync to Supabase in the background (using the same ID for consistency)
  addInventoryItemToSupabase(item, newItem.id).catch((error) => {
    const errorMsg = error instanceof Error ? error.message : JSON.stringify(error, null, 2);
    console.error("Failed to sync inventory item to Supabase:", errorMsg);
  });

  return newItem;
}

/**
 * Update inventory item in Supabase.
 * Updates name, category, and base_price (but NOT last_paid_price).
 */
export async function updateInventoryItemInSupabase(
  id: string,
  updates: { name: string; category: string; basePrice: number; unit?: string }
): Promise<InventoryItem | null> {
  const supabase = createClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("inventory")
    .update({ name: updates.name, category: updates.category, base_price: updates.basePrice, unit: updates.unit })
    .eq("id", id)
    .select()
    .single();

  if (error || !data) return null;

  return {
    id: data.id,
    name: data.name,
    category: data.category,
    basePrice: parseFloat(data.base_price) || 0,
    unit: data.unit,
    lastPaidPrice: data.last_paid_price ? parseFloat(data.last_paid_price) : undefined,
    createdAt: new Date(data.created_at),
  } as InventoryItem;
}

/**
 * Update inventory item locally (synchronous version for UI updates).
 * Also syncs to Supabase in the background.
 * Only updates name, category, and basePrice - preserves lastPaidPrice.
 */
export function updateInventoryItem(
  id: string,
  updates: { name: string; category: string; basePrice: number; unit?: string }
): void {
  const inventory = getInventory();
  const item = inventory.find((item) => item.id === id);
  if (!item) return;

  // Update the item while preserving lastPaidPrice
  item.name = updates.name;
  item.category = updates.category;
  item.basePrice = updates.basePrice;
  if (updates.unit) item.unit = updates.unit;
  // lastPaidPrice is preserved automatically

  saveInventory(inventory);

  // Sync to Supabase in the background
  updateInventoryItemInSupabase(id, updates).catch((error) => {
    const errorMsg = error instanceof Error ? error.message : JSON.stringify(error, null, 2);
    console.error("Failed to sync inventory update to Supabase:", errorMsg);
  });
}

/**
 * Delete inventory item locally (synchronous version for UI updates).
 * Also syncs to Supabase in the background.
 */
export function deleteInventoryItem(id: string): void {
  const inventory = getInventory();
  const filtered = inventory.filter((item) => item.id !== id);
  saveInventory(filtered);

  // Sync to Supabase in the background
  deleteInventoryItemFromSupabase(id).catch((error) => {
    const errorMsg = error instanceof Error ? error.message : JSON.stringify(error, null, 2);
    console.error("Failed to sync inventory deletion to Supabase:", errorMsg);
  });
}

// ── Shopping List helpers ───────────────────────────────────────────────────

/** Fetch active shopping list from Supabase (used on page load). */
export async function fetchShoppingListFromSupabase(): Promise<ShoppingListItem[]> {
  const supabase = createClient();
  if (!supabase) return getShoppingList();

  const { data, error } = await supabase
    .from("shopping_list")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error || !data) return getShoppingList();

  const items: ShoppingListItem[] = data.map((row: any) => ({
    id: row.id,
    inventoryItemId: row.inventory_item_id,
    name: row.name,
    category: row.category,
    basePrice: parseFloat(row.base_price) || 0,
    manualPrice: row.manual_price != null ? parseFloat(row.manual_price) : undefined,
    lastPaidPrice: row.last_paid_price != null ? parseFloat(row.last_paid_price) : undefined,
    quantity: parseFloat(row.quantity) || 1,
    unit: row.unit,
    baseUnit: row.base_unit,
    convertedQuantity: row.converted_quantity != null ? parseFloat(row.converted_quantity) : undefined,
    note: row.note,
    purchased: row.purchased,
  }));

  saveShoppingList(items); // sync to local cache
  return items;
}

/** Upsert a shopping list item to Supabase (fire-and-forget helper). */
function syncItemToSupabase(item: ShoppingListItem, sortOrder: number): void {
  const supabase = createClient();
  if (!supabase) return;

  const payload = {
    id: item.id,
    inventory_item_id: item.inventoryItemId,
    name: item.name,
    category: item.category,
    base_price: item.basePrice,
    manual_price: item.manualPrice ?? null,
    last_paid_price: item.lastPaidPrice ?? null,
    quantity: item.quantity,
    unit: item.unit ?? null,
    base_unit: item.baseUnit ?? null,
    converted_quantity: item.convertedQuantity ?? null,
    note: item.note ?? null,
    purchased: item.purchased,
    sort_order: sortOrder,
    updated_at: new Date().toISOString(),
  };

  supabase
    .from("shopping_list")
    .upsert(payload, { onConflict: "id" })
    .then(({ error }) => { if (error) console.warn("Shopping list sync error:", error.message); });
}

/** Delete a shopping list item from Supabase. */
function deleteItemFromSupabase(id: string): void {
  const supabase = createClient();
  if (!supabase) return;
  supabase.from("shopping_list").delete().eq("id", id)
    .then(({ error }) => { if (error) console.warn("Shopping list delete error:", error.message); });
}

export function getShoppingList(): ShoppingListItem[] {
  if (typeof window === "undefined") return [];
  const stored = localStorage.getItem(SHOPPING_LIST_KEY);
  return stored ? JSON.parse(stored) : [];
}

export function saveShoppingList(items: ShoppingListItem[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SHOPPING_LIST_KEY, JSON.stringify(items));
}

export function addToShoppingList(
  inventoryItem: InventoryItem,
  options?: { quantity?: number; unit?: string }
): ShoppingListItem {
  const shoppingList = getShoppingList();
  const existing = shoppingList.find(
    (item) => item.inventoryItemId === inventoryItem.id
  );

  const quantity = options?.quantity ?? 1;
  const selectedUnit = options?.unit ?? inventoryItem.unit ?? "pc";
  const baseUnit = inventoryItem.unit ?? "pc";
  const convertedQty = selectedUnit === baseUnit
    ? quantity
    : (convertQuantity(quantity, selectedUnit, baseUnit) ?? quantity);

  if (existing) {
    existing.quantity += quantity;
    existing.unit = selectedUnit;
    existing.convertedQuantity = (existing.convertedQuantity ?? existing.quantity) + convertedQty;
    saveShoppingList(shoppingList);
    const idx = shoppingList.indexOf(existing);
    syncItemToSupabase(existing, idx);
    return existing;
  }

  const newItem: ShoppingListItem = {
    id: crypto.randomUUID(),
    inventoryItemId: inventoryItem.id,
    name: inventoryItem.name,
    category: inventoryItem.category,
    basePrice: inventoryItem.basePrice,
    lastPaidPrice: inventoryItem.lastPaidPrice,
    quantity,
    unit: selectedUnit,
    baseUnit,
    convertedQuantity: convertedQty,
    purchased: false,
  };
  shoppingList.push(newItem);
  saveShoppingList(shoppingList);
  syncItemToSupabase(newItem, shoppingList.length - 1);
  return newItem;
}

export function removeFromShoppingList(id: string): void {
  const shoppingList = getShoppingList();
  const filtered = shoppingList.filter((item) => item.id !== id);
  saveShoppingList(filtered);
  deleteItemFromSupabase(id);
}

export function togglePurchased(id: string): void {
  const shoppingList = getShoppingList();
  const index = shoppingList.findIndex((item) => item.id === id);
  if (index !== -1) {
    const item = shoppingList[index];
    item.purchased = !item.purchased;
    shoppingList.splice(index, 1);
    if (item.purchased) {
      shoppingList.push(item);
    } else {
      shoppingList.unshift(item);
    }
    saveShoppingList(shoppingList);
    const newIdx = shoppingList.indexOf(item);
    syncItemToSupabase(item, newIdx);
  }
}

export function updateQuantity(id: string, quantity: number): void {
  const shoppingList = getShoppingList();
  const item = shoppingList.find((item) => item.id === id);
  if (item) {
    item.quantity = Math.max(1, quantity);
    if (item.unit && item.baseUnit && item.unit !== item.baseUnit) {
      const converted = convertQuantity(item.quantity, item.unit, item.baseUnit);
      item.convertedQuantity = converted ?? item.quantity;
    } else {
      item.convertedQuantity = item.quantity;
    }
    saveShoppingList(shoppingList);
    const idx = shoppingList.indexOf(item);
    syncItemToSupabase(item, idx);
  }
}

export function updateItemPrice(id: string, price: number | undefined): void {
  const shoppingList = getShoppingList();
  const item = shoppingList.find((item) => item.id === id);
  if (!item) return;
  if (price === undefined) {
    delete item.manualPrice;
  } else if (Number.isFinite(price) && price >= 0) {
    item.manualPrice = price;
  }
  saveShoppingList(shoppingList);
  const idx = shoppingList.indexOf(item);
  syncItemToSupabase(item, idx);
}

export function updateItemUnit(id: string, unit: string): void {
  const shoppingList = getShoppingList();
  const item = shoppingList.find((item) => item.id === id);
  if (item) {
    item.unit = unit;
    if (item.baseUnit && item.unit !== item.baseUnit) {
      const converted = convertQuantity(item.quantity, item.unit, item.baseUnit);
      item.convertedQuantity = converted ?? item.quantity;
    } else {
      item.convertedQuantity = item.quantity;
    }
    saveShoppingList(shoppingList);
    const idx = shoppingList.indexOf(item);
    syncItemToSupabase(item, idx);
  }
}

export function updateItemNote(id: string, note: string): void {
  const shoppingList = getShoppingList();
  const item = shoppingList.find((item) => item.id === id);
  if (item) {
    item.note = note;
    saveShoppingList(shoppingList);
    const idx = shoppingList.indexOf(item);
    syncItemToSupabase(item, idx);
  }
}

export function clearShoppingList(): void {
  const supabase = createClient();
  saveShoppingList([]);
  // Delete all rows for this user in Supabase
  if (supabase) {
    supabase.from("shopping_list").delete().neq("id", "00000000-0000-0000-0000-000000000000")
      .then(({ error }) => { if (error) console.warn("Shopping list clear error:", error.message); });
  }
}
