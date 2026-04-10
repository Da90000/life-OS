/**
 * lib/water-filter-store.ts
 *
 * Manages water filter cartridge lifecycle data.
 * Primary storage: Supabase (water_filter_cartridges + water_filter_changes).
 * Offline fallback: localStorage cache.
 *
 * The 5 default cartridges and their max lifespans:
 *   PP Sediment    — 3–4 months  (max 120 days)
 *   GAC            — 5–6 months  (max 180 days)
 *   CTO            — 5–6 months  (max 180 days)
 *   RO Membrane    — 12–18 months (max 540 days)
 *   Post Carbon    — 9–12 months  (max 365 days)
 */

import { createClient } from "@/lib/supabase/client";

export interface FilterChangeRecord {
  id?: string;
  date: string;   // ISO date string YYYY-MM-DD
  cost?: number;  // optional cost in local currency
}

export interface WaterFilterCartridge {
  id: string;
  name: string;
  minLifeDays: number;
  maxLifeDays: number;
  installedDate: string;       // ISO date YYYY-MM-DD
  lastChangedDate: string;     // ISO date YYYY-MM-DD
  changeHistory: FilterChangeRecord[];
}

const CACHE_KEY = "lifeOS_water_filters_cache";

// ── Default cartridge definitions ──────────────────────────────────────────
export const DEFAULT_CARTRIDGES: Omit<WaterFilterCartridge, "changeHistory">[] = [
  { id: "pp-sediment", name: "PP Sediment",  minLifeDays: 90,  maxLifeDays: 120 , installedDate: today(), lastChangedDate: today() },
  { id: "gac",         name: "GAC",          minLifeDays: 150, maxLifeDays: 180,  installedDate: today(), lastChangedDate: today() },
  { id: "cto",         name: "CTO",          minLifeDays: 150, maxLifeDays: 180,  installedDate: today(), lastChangedDate: today() },
  { id: "ro-membrane", name: "RO Membrane",  minLifeDays: 365, maxLifeDays: 540,  installedDate: today(), lastChangedDate: today() },
  { id: "post-carbon", name: "Post Carbon",  minLifeDays: 270, maxLifeDays: 365,  installedDate: today(), lastChangedDate: today() },
];

function today(): string {
  return new Date().toISOString().split("T")[0]!;
}

// ── localStorage cache helpers ──────────────────────────────────────────────
function saveCache(filters: WaterFilterCartridge[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(CACHE_KEY, JSON.stringify(filters));
}

function loadCache(): WaterFilterCartridge[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as WaterFilterCartridge[]) : null;
  } catch {
    return null;
  }
}

// ── Supabase helpers ────────────────────────────────────────────────────────

/**
 * Fetches all cartridges + their change history from Supabase.
 * On the first call for a user, seeds the 5 defaults if none exist.
 * Falls back to localStorage cache if Supabase is unavailable.
 */
export async function loadFilters(): Promise<WaterFilterCartridge[]> {
  const supabase = createClient();
  if (!supabase) return loadCache() ?? DEFAULT_CARTRIDGES.map(d => ({ ...d, changeHistory: [] }));

  try {
    // 1. Fetch cartridges
    const { data: cartridges, error: cartErr } = await supabase
      .from("water_filter_cartridges")
      .select("id, name, min_life_days, max_life_days, installed_date, last_changed_date")
      .order("created_at", { ascending: true });

    if (cartErr) throw cartErr;

    // 2. Seed defaults if none exist
    if (!cartridges || cartridges.length === 0) {
      await seedDefaults(supabase);
      const seeded: WaterFilterCartridge[] = DEFAULT_CARTRIDGES.map(d => ({ ...d, changeHistory: [] }));
      saveCache(seeded);
      return seeded;
    }

    // 3. Fetch all change history for this user's cartridges
    const cartridgeIds = cartridges.map((c) => c.id as string);
    const { data: changes, error: changeErr } = await supabase
      .from("water_filter_changes")
      .select("id, cartridge_id, changed_date, cost")
      .in("cartridge_id", cartridgeIds)
      .order("changed_date", { ascending: true });

    if (changeErr) throw changeErr;

    // 4. Build result
    const changeMap: Record<string, FilterChangeRecord[]> = {};
    for (const ch of changes ?? []) {
      const cid = ch.cartridge_id as string;
      if (!changeMap[cid]) changeMap[cid] = [];
      changeMap[cid]!.push({
        id: ch.id as string,
        date: ch.changed_date as string,
        cost: ch.cost != null ? Number(ch.cost) : undefined,
      });
    }

    const result: WaterFilterCartridge[] = cartridges.map((c) => ({
      id: c.id as string,
      name: c.name as string,
      minLifeDays: Number(c.min_life_days),
      maxLifeDays: Number(c.max_life_days),
      installedDate: c.installed_date as string,
      lastChangedDate: c.last_changed_date as string,
      changeHistory: changeMap[c.id as string] ?? [],
    }));

    // Ensure all 5 exist (forward-compat)
    const existingIds = new Set(result.map((r) => r.id));
    for (const def of DEFAULT_CARTRIDGES) {
      if (!existingIds.has(def.id)) {
        result.push({ ...def, changeHistory: [] });
        await supabase.from("water_filter_cartridges").insert({
          id: def.id,
          name: def.name,
          min_life_days: def.minLifeDays,
          max_life_days: def.maxLifeDays,
          installed_date: def.installedDate,
          last_changed_date: def.lastChangedDate,
        });
      }
    }

    saveCache(result);
    return result;
  } catch {
    // Offline fallback
    return loadCache() ?? DEFAULT_CARTRIDGES.map(d => ({ ...d, changeHistory: [] }));
  }
}

/** Seeds the 5 default cartridges for a new user. */
async function seedDefaults(supabase: NonNullable<ReturnType<typeof createClient>>): Promise<void> {
  const rows = DEFAULT_CARTRIDGES.map((d) => ({
    id: d.id,
    name: d.name,
    min_life_days: d.minLifeDays,
    max_life_days: d.maxLifeDays,
    installed_date: d.installedDate,
    last_changed_date: d.lastChangedDate,
  }));
  await supabase.from("water_filter_cartridges").insert(rows);
}

/**
 * Marks a cartridge as changed:
 *  1. Inserts a row into water_filter_changes
 *  2. Updates last_changed_date on water_filter_cartridges
 * Returns updated filters list.
 */
export async function markFilterChanged(
  filterId: string,
  date: string,
  cost?: number
): Promise<WaterFilterCartridge[]> {
  const supabase = createClient();

  if (supabase) {
    try {
      // Insert change record
      await supabase.from("water_filter_changes").insert({
        cartridge_id: filterId,
        changed_date: date,
        cost: cost ?? null,
      });

      // Update last_changed_date on cartridge
      await supabase
        .from("water_filter_cartridges")
        .update({ last_changed_date: date, updated_at: new Date().toISOString() })
        .eq("id", filterId);
    } catch {
      // If Supabase fails, fall through to cache update below
    }
  }

  // Also update local cache for instant UI feedback
  const cached = loadCache();
  if (cached) {
    const idx = cached.findIndex((f) => f.id === filterId);
    if (idx !== -1) {
      cached[idx]!.changeHistory.push({ date, cost });
      cached[idx]!.lastChangedDate = date;
      saveCache(cached);
    }
  }

  return loadFilters();
}

// ── Pure calculation helpers (no Supabase needed) ───────────────────────────

/** Calculate % of max lifespan consumed since last change. */
export function getFilterProgress(filter: WaterFilterCartridge): number {
  const last = new Date(filter.lastChangedDate);
  if (isNaN(last.getTime())) return 0;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  last.setHours(0, 0, 0, 0);
  const elapsed = Math.floor((now.getTime() - last.getTime()) / (24 * 60 * 60 * 1000));
  return Math.min(100, Math.max(0, (elapsed / filter.maxLifeDays) * 100));
}

/** Days remaining until max lifespan from last change date. */
export function getFilterDaysRemaining(filter: WaterFilterCartridge): number {
  const last = new Date(filter.lastChangedDate);
  if (isNaN(last.getTime())) return 0;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  last.setHours(0, 0, 0, 0);
  const elapsed = Math.floor((now.getTime() - last.getTime()) / (24 * 60 * 60 * 1000));
  return Math.max(0, filter.maxLifeDays - elapsed);
}

/** Returns filters that are at or above 80% of their max lifespan (from cache — sync-safe). */
export function getFilterAlerts(): WaterFilterCartridge[] {
  const cached = loadCache();
  if (!cached) return [];
  return cached.filter((f) => getFilterProgress(f) >= 80);
}

/** Human-readable lifespan label, e.g. "3–4 months" */
export function getLifespanLabel(filter: WaterFilterCartridge): string {
  const minMonths = Math.round(filter.minLifeDays / 30);
  const maxMonths = Math.round(filter.maxLifeDays / 30);
  if (minMonths === maxMonths) return `${minMonths} months`;
  return `${minMonths}–${maxMonths} months`;
}
