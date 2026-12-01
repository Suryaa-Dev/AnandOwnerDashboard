import { supabase } from '../config/supabase';
import { fetchAllRows } from './fetchAll';

// Dish timing log (item_timeline) — same query as the billing app's dashboard.
// every dish timing row cleared within the range
export function fetchTimelineRows({ range, branch, columns }) {
    return fetchAllRows(() => {
        let q = supabase.from('item_timeline').select(columns, { count: 'exact' })
            .gte('cleared_at', range.start).lt('cleared_at', range.endExclusive)
            .order('cleared_at', { ascending: false }).order('id', { ascending: true });
        if (branch && branch !== 'all') q = q.eq('branch', branch);
        return q;
    });
}
