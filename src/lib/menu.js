import { supabase } from '../config/supabase';

// Read-only copy of the billing app's menu helpers (the dashboard only needs names + categories).

export function normalizeMenuRow(row) {
    return {
        id: row.id,
        name: row.name,
        nameMr: row.name_mr || '',
        category: row.category,
        img: row.image_url || null,
        options: Array.isArray(row.options) ? row.options : [],
        isHidden: !!row.is_hidden,
        sortOrder: row.sort_order ?? 0,
        kitchenId: row.kitchen_id ?? null,
    };
}

const sortMenu = (items) => [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));

export async function fetchMenuItems() {
    try {
        const { data, error } = await supabase.from('menu_items').select('*').order('sort_order', { ascending: true });
        if (error) throw error;
        return { items: sortMenu((data || []).map(normalizeMenuRow)), error: null };
    } catch (err) {
        console.error('Error loading menu:', err);
        return { items: [], error: err };
    }
}

// item name -> category, for old bills that were saved before items carried a category.
export function buildCategoryLookup(items) {
    const map = {};
    sortMenu(items).forEach(i => { if (!(i.name in map)) map[i.name] = i.category; });
    return map;
}
