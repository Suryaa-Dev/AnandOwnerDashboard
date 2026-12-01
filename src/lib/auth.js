import { supabase } from '../config/supabase';

/* Sign-in with the SAME accounts as the billing app (Settings -> User Management there).
   Since the database was locked down, the data can only be read by a signed-in account that is
   an admin or has the "Sales dashboard" permission — the anon key alone no longer sees anything.
   Usernames map to an internal e-mail "<username>@staff.local", exactly like the billing app. */

const toEmail = (username) => `${String(username || '').trim().toLowerCase()}@staff.local`;

export async function signIn(username, password) {
    const { error } = await supabase.auth.signInWithPassword({ email: toEmail(username), password });
    if (error) throw error;
}

export async function signOut() {
    await supabase.auth.signOut({ scope: 'local' });
}

export async function getSession() {
    const { data } = await supabase.auth.getSession();
    return data.session || null;
}

export function onAuthChange(cb) {
    const { data } = supabase.auth.onAuthStateChange((event, session) => cb(event, session));
    return () => data.subscription.unsubscribe();
}

// -> { username, display_name, role, permissions, branches, is_active } | null
export async function fetchAccount() {
    const { data, error } = await supabase.rpc('app_current_user');
    if (error) throw error;
    return data || null;
}

export const canSeeDashboard = (acc) =>
    !!acc && acc.is_active !== false && (acc.role === 'admin' || (acc.permissions || []).includes('dashboard.view'));

// branch ids this account may see; null = every branch
export const allowedBranchIds = (acc) =>
    (!acc || acc.role === 'admin' || !Array.isArray(acc.branches) || acc.branches.length === 0) ? null : acc.branches;
