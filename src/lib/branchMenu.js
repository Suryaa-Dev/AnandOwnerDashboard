// Branches. Keep `id`s identical to the billing app (they are what bills.branch contains).
export const BRANCH_OPTIONS = [
    { id: 'branch1', label: { en: 'Branch 1', mr: 'शाखा १' } },
    { id: 'branch2', label: { en: 'Branch 2', mr: 'शाखा २' } },
];

const KEY = 'owner_branch';
export const getSavedBranch = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const saveBranch = (id) => { try { localStorage.setItem(KEY, id); } catch { /* ignore */ } };
