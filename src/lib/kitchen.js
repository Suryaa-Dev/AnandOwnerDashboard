import { supabase } from '../config/supabase';

const normalizeKitchen = (r) => ({ id: r.id, name: r.name, sortOrder: r.sort_order ?? 0, kdsConfig: r.kds_config || {} });

export async function fetchKitchens() {
    const { data, error } = await supabase
        .from('kitchens')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true });
    if (error) throw error;
    return (data || []).map(normalizeKitchen);
}
