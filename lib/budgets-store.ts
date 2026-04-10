import { createClient } from "@/lib/supabase/client";

export interface CategoryBudget {
    id: string;
    category: string;
    amount: number;
    created_at: string;
}

export async function fetchBudgets(): Promise<CategoryBudget[]> {
    const supabase = createClient();
    if (!supabase) return [];

    const { data, error } = await supabase
        .from("budgets")
        .select("*")
        .order("category");

    if (error) {
        console.error("Error fetching budgets:", error);
        return [];
    }

    return data || [];
}

export async function upsertBudget(category: string, amount: number): Promise<{ success: boolean; error: unknown }> {
    const supabase = createClient();
    if (!supabase) return { success: false, error: new Error("Supabase not initialized") };

    const { error } = await supabase
        .from("budgets")
        .upsert({ category, amount }, { onConflict: "category" });

    return { success: !error, error: error ?? null };
}

export async function deleteBudget(id: string): Promise<{ success: boolean; error: unknown }> {
    const supabase = createClient();
    if (!supabase) return { success: false, error: new Error("Supabase not initialized") };

    const { error } = await supabase
        .from("budgets")
        .delete()
        .eq("id", id);

    return { success: !error, error: error ?? null };
}
