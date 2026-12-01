import React, { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react';
import { RefreshCw, ChevronDown, CalendarDays, LogOut, ChevronRight, WifiOff, Check, Loader2 } from 'lucide-react';
import { supabase, supabaseConfigured } from './config/supabase';
import { BRANCH_OPTIONS, getSavedBranch, saveBranch } from './lib/branchMenu';
import { fetchAllRows } from './lib/fetchAll';
import { fetchMenuItems, buildCategoryLookup } from './lib/menu';
import { registerItemNamesMr } from './i18n/menuNames';
import { DashLangContext, dt } from './i18n/dashExtra';
import { getSession, onAuthChange, fetchAccount, canSeeDashboard, allowedBranchIds, signOut } from './lib/auth';
import { resolveRange, previousRange, formatISTTime, formatDateKey } from './lib/time';
import { enrichBills, inr, num } from './lib/analytics';

import { LoadingBlock } from './components/dashboard/shared';

// each tab loads only when opened (keeps the first load small on a phone; Reports pulls in the PDF library)
const OverviewTab = lazy(() => import('./components/dashboard/OverviewTab'));
const TimeAnalyticsTab = lazy(() => import('./components/dashboard/TimeAnalyticsTab'));
const MenuIntelligenceTab = lazy(() => import('./components/dashboard/MenuIntelligenceTab'));
const CustomerInsightsTab = lazy(() => import('./components/dashboard/CustomerInsightsTab'));
const ParcelTab = lazy(() => import('./components/dashboard/ParcelTab'));
const ReportsTab = lazy(() => import('./components/dashboard/ReportsTab'));
const ServiceTimingTab = lazy(() => import('./components/dashboard/ServiceTimingTab'));
const TrendsTab = lazy(() => import('./components/dashboard/TrendsTab'));

import Sheet from './components/shell/Sheet';
import BottomNav, { MAIN_TABS, MORE_TABS } from './components/shell/BottomNav';
import LoginGate from './components/shell/LoginGate';

const TITLES = {
  overview: 'Overview', time: 'Sales & Time', menu: 'Menu Intelligence', service: 'Service Speed',
  customers: 'Customer Insights', parcel: 'Parcel Analysis', reports: 'Reports', trends: 'Trends',
};
const RANGES = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last7days', label: '7 days' },
  { id: 'last30days', label: '30 days' },
];
const LANG_KEY = 'owner_lang';
const savedLang = () => { try { return localStorage.getItem(LANG_KEY) === 'mr' ? 'mr' : 'en'; } catch { return 'en'; } };
const COLUMNS = 'id, branch, table_number, total, items, completed_at, is_parcel';
const AUTO_REFRESH_MS = 60 * 1000;

function SetupScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gray-50">
      <div className="max-w-md bg-white rounded-2xl border border-gray-200 p-6 text-sm text-gray-700 space-y-3">
        <h1 className="text-lg font-bold text-gray-900">Almost there</h1>
        <p>Add your Supabase details (the same ones the billing app uses) to a <code className="bg-gray-100 px-1 rounded">.env</code> file, or to your hosting settings, then rebuild:</p>
        <pre className="bg-gray-900 text-green-300 rounded-lg p-3 text-xs overflow-x-auto">{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key`}</pre>
      </div>
    </div>
  );
}

// "All branches" quick comparison (only when the combined view is selected)
function BranchComparison({ bills, branchIds, lang }) {
  const by = {};
  bills.forEach(b => { const k = b.branch || 'unknown'; (by[k] = by[k] || { revenue: 0, orders: 0 }); by[k].revenue += parseFloat(b.total) || 0; by[k].orders += 1; });
  const rows = BRANCH_OPTIONS.filter(b => !branchIds || branchIds.includes(b.id))
    .map(b => ({ id: b.id, label: b.label[lang] || b.label.en, ...(by[b.id] || { revenue: 0, orders: 0 }) }));
  return (
    <div className="grid grid-cols-2 gap-3 mb-3">
      {rows.map(r => (
        <div key={r.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-3.5">
          <p className="text-xs text-gray-500">{r.label}</p>
          <p className="text-lg font-bold text-orange-600 leading-tight">{inr(r.revenue)}</p>
          <p className="text-[11px] text-gray-400">{dt('{n} orders', lang, { n: num(r.orders) })}</p>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  // signed in with a billing-app account that may see the dashboard
  const [auth, setAuth] = useState({ status: 'checking', account: null, message: '' }); // checking | signedOut | ok
  const [lang, setLangState] = useState(savedLang);
  const setLang = (l) => { setLangState(l); try { localStorage.setItem(LANG_KEY, l); } catch { /* private mode */ } };
  const L = (text, vars) => dt(text, lang, vars);
  const [activeTab, setActiveTab] = useState('overview');
  const [dateRange, setDateRange] = useState('today');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [branch, setBranch] = useState(getSavedBranch() || BRANCH_OPTIONS[0]?.id || 'all');
  const branchIds = allowedBranchIds(auth.account);                 // null = every branch
  const branchChoices = BRANCH_OPTIONS.filter(b => !branchIds || branchIds.includes(b.id));
  const canAll = !branchIds || branchChoices.length > 1;
  const [rawBills, setRawBills] = useState([]);
  const [rawPrev, setRawPrev] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [online, setOnline] = useState(navigator.onLine);
  const [sheet, setSheet] = useState(null); // 'range' | 'branch' | 'more'
  const [draftStart, setDraftStart] = useState('');
  const [draftEnd, setDraftEnd] = useState('');

  const range = useMemo(
    () => resolveRange(dateRange, customStart, customEnd),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dateRange, customStart, customEnd, lastRefresh]
  );
  const prevRange = useMemo(() => previousRange(range), [range]);
  const customIncomplete = dateRange === 'custom' && !range;
  const requestId = useRef(0);

  const fetchBillsBetween = useCallback((r) => fetchAllRows(() => {
    let q = supabase.from('completed_bills').select(COLUMNS, { count: 'exact' })
      .gte('completed_at', r.start).lt('completed_at', r.endExclusive)
      .order('completed_at', { ascending: false }).order('id', { ascending: true });
    if (branch !== 'all') q = q.eq('branch', branch);
    return q;
  }), [branch]);

  const fetchData = useCallback(async ({ silent = false } = {}) => {
    const r = resolveRange(dateRange, customStart, customEnd);
    if (!r) { setRawBills([]); setRawPrev([]); setLoading(false); return; }
    const id = ++requestId.current;
    try {
      if (silent) setRefreshing(true); else setLoading(true);
      setError('');
      const [current, previous] = await Promise.all([fetchBillsBetween(r), fetchBillsBetween(previousRange(r))]);
      if (id !== requestId.current) return;
      setRawBills(current);
      setRawPrev(previous);
      setLastRefresh(new Date());
    } catch (err) {
      console.error('Error fetching data:', err);
      if (id === requestId.current) setError('Could not load data. Check your connection and tap refresh.');
    } finally {
      if (id === requestId.current) { setLoading(false); setRefreshing(false); }
    }
  }, [dateRange, customStart, customEnd, fetchBillsBetween]);

  const ready = auth.status === 'ok' && supabaseConfigured;

  // who is signed in? (session is kept on this phone; the account is re-checked on every start)
  useEffect(() => {
    if (!supabaseConfigured) return undefined;
    let alive = true;
    const check = async (session) => {
      if (!session) { if (alive) setAuth(a => ({ status: 'signedOut', account: null, message: a.message })); return; }
      try {
        const account = await fetchAccount();
        if (!alive) return;
        if (canSeeDashboard(account)) setAuth({ status: 'ok', account, message: '' });
        else {
          await signOut();
          if (alive) setAuth({ status: 'signedOut', account: null, message: dt('This account is not allowed to see the dashboard. Ask the owner to give it the "Sales dashboard" permission.', savedLang()) });
        }
      } catch {
        if (alive) setAuth({ status: 'signedOut', account: null, message: dt('Could not check the account. Check the internet and try again.', savedLang()) });
      }
    };
    getSession().then(check);
    const off = onAuthChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') check(session);
    });
    return () => { alive = false; off(); };
  }, []);

  // keep the chosen branch inside what this account may see
  useEffect(() => {
    if (auth.status !== 'ok') return;
    const ok = (branch === 'all' && canAll) || branchChoices.some(b => b.id === branch);
    if (!ok) setBranch(branchChoices[0]?.id || 'all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.status, auth.account]);

  // load now, then keep fresh: every minute while visible, and the moment the app comes back / the network returns
  useEffect(() => {
    if (!ready) return undefined;
    fetchData();
    const quiet = () => { if (document.visibilityState === 'visible' && navigator.onLine) fetchData({ silent: true }); };
    const timer = setInterval(quiet, AUTO_REFRESH_MS);
    document.addEventListener('visibilitychange', quiet);
    window.addEventListener('online', quiet);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', quiet); window.removeEventListener('online', quiet); };
  }, [ready, fetchData]);

  useEffect(() => {
    const up = () => setOnline(true), down = () => setOnline(false);
    window.addEventListener('online', up); window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);

  useEffect(() => { if (ready) fetchMenuItems().then(({ items }) => { registerItemNamesMr(items); setMenuItems(items); }); }, [ready]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [activeTab]);

  const categoryLookup = useMemo(() => buildCategoryLookup(menuItems), [menuItems]);
  const bills = useMemo(() => enrichBills(rawBills, categoryLookup), [rawBills, categoryLookup]);
  const prevBills = useMemo(() => enrichBills(rawPrev, categoryLookup), [rawPrev, categoryLookup]);

  if (!supabaseConfigured) return <SetupScreen />;
  if (auth.status === 'checking') {
    return <div className="min-h-screen bg-orange-500 flex items-center justify-center text-white"><Loader2 size={30} className="animate-spin" /></div>;
  }
  if (auth.status !== 'ok') {
    return <DashLangContext.Provider value={lang}><LoginGate message={auth.message} lang={lang} onLanguage={setLang} /></DashLangContext.Provider>;
  }

  const props = { bills, prevBills, range, prevRange, dateRange, loading, menuItems, branch, lang };
  const tab = (() => {
    switch (activeTab) {
      case 'time': return <TimeAnalyticsTab {...props} />;
      case 'menu': return <MenuIntelligenceTab {...props} />;
      case 'service': return <ServiceTimingTab {...props} />;
      case 'parcel': return <ParcelTab {...props} />;
      case 'customers': return <CustomerInsightsTab {...props} />;
      case 'reports': return <ReportsTab {...props} />;
      case 'trends': return <TrendsTab {...props} />;
      default: return <OverviewTab {...props} />;
    }
  })();

  const showEmpty = !loading && !error && !customIncomplete && bills.length === 0;
  const branchLabel = branch === 'all' ? L('All branches') : (BRANCH_OPTIONS.find(b => b.id === branch)?.label[lang] || BRANCH_OPTIONS.find(b => b.id === branch)?.label.en || branch);
  const rangeLabel = range ? `${formatDateKey(range.startKey, false)}${range.days > 1 ? ` – ${formatDateKey(range.endKey, false)}` : ''}` : L('Pick dates');
  const isTrends = activeTab === 'trends'; // looks at the last 12 weeks by itself

  const applyCustom = () => { setCustomStart(draftStart); setCustomEnd(draftEnd); setDateRange('custom'); setSheet(null); };
  const chooseBranch = (id) => { setBranch(id); if (id !== 'all') saveBranch(id); setSheet(null); };

  return (
    <DashLangContext.Provider value={lang}>
    <div className="min-h-screen bg-gray-50">
      {/* ---------- sticky header ---------- */}
      <header className="sticky top-0 z-40 bg-orange-500 text-white shadow-md" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="max-w-6xl mx-auto px-4 pt-3 pb-2.5">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-bold leading-tight truncate">{L(TITLES[activeTab])}</h1>
              <p className="text-[11px] text-white/85 truncate">
                {isTrends ? `${L('Last 12 weeks')} · ` : range ? `${rangeLabel} · ${L('{n} bills', { n: num(bills.length) })} · ` : ''}{L('Updated {t}', { t: formatISTTime(lastRefresh) })}
              </p>
            </div>
            <button onClick={() => setLang(lang === 'mr' ? 'en' : 'mr')} aria-label="Language / भाषा"
              className="shrink-0 px-2.5 py-1.5 rounded-full bg-white/20 text-xs font-bold active:bg-white/30">
              {lang === 'mr' ? 'EN' : 'मराठी'}
            </button>
            <button onClick={() => setSheet('branch')} className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/20 text-sm font-semibold active:bg-white/30 max-w-[40%]">
              <span className="truncate">{branchLabel}</span><ChevronDown size={16} className="shrink-0" />
            </button>
            <button onClick={() => fetchData({ silent: true })} aria-label={L('Refresh data')} className="p-2 rounded-full bg-white/20 active:bg-white/30">
              <RefreshCw size={18} className={loading || refreshing ? 'animate-spin' : ''} />
            </button>
          </div>

          {!isTrends && <div className="flex gap-2 mt-2.5 overflow-x-auto no-scrollbar -mx-4 px-4">
            {RANGES.map(r => (
              <button
                key={r.id}
                onClick={() => setDateRange(r.id)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-sm font-semibold transition-colors ${dateRange === r.id ? 'bg-white text-orange-600' : 'bg-white/20 text-white active:bg-white/30'}`}
              >
                {L(r.label)}
              </button>
            ))}
            <button
              onClick={() => { setDraftStart(customStart); setDraftEnd(customEnd); setSheet('range'); }}
              className={`shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-semibold ${dateRange === 'custom' ? 'bg-white text-orange-600' : 'bg-white/20 text-white active:bg-white/30'}`}
            >
              <CalendarDays size={15} /> {dateRange === 'custom' && range ? rangeLabel : L('Custom')}
            </button>
          </div>}
        </div>
      </header>

      {/* ---------- content ---------- */}
      <main className="max-w-6xl mx-auto px-3 sm:px-4 pt-3 pb-28">
        {!online && (
          <div className="mb-3 flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm p-3">
            <WifiOff size={16} /> {L('You are offline. Showing the last data loaded.')}
          </div>
        )}
        {error && !isTrends && <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{L('Could not load data. Check your connection and try Refresh.')}</div>}

        {branch === 'all' && !loading && bills.length > 0 && activeTab === 'overview' && <BranchComparison bills={bills} branchIds={branchIds} lang={lang} />}

        {isTrends ? (
          <div key={activeTab} className="fade-up space-y-3"><Suspense fallback={<LoadingBlock />}>{tab}</Suspense></div>
        ) : customIncomplete ? (
          <div className="text-center py-14 text-gray-500 bg-white rounded-2xl border border-gray-100 text-sm">
            {L('Pick a start and an end date to see that period.')}
          </div>
        ) : showEmpty && activeTab !== 'reports' ? (
          <div className="text-center py-14 bg-white rounded-2xl border border-gray-100">
            <p className="text-base font-semibold text-gray-700">{L('No completed bills in this period')}</p>
            <p className="text-sm text-gray-500 mt-1">{L('Try a different date range or branch.')}</p>
          </div>
        ) : (
          <div key={activeTab} className="fade-up space-y-3"><Suspense fallback={<LoadingBlock />}>{tab}</Suspense></div>
        )}
      </main>

      <BottomNav active={activeTab} onChange={setActiveTab} onMore={() => setSheet('more')} />

      {/* ---------- sheets ---------- */}
      {sheet === 'range' && (
        <Sheet title={L('Custom dates')} onClose={() => setSheet(null)}>
          <div className="space-y-4">
            <label className="block text-sm font-medium text-gray-700">{L('From')}
              <input type="date" value={draftStart} max={draftEnd || undefined} onChange={e => setDraftStart(e.target.value)}
                className="mt-1 w-full px-4 py-3 border border-gray-300 rounded-xl text-base" />
            </label>
            <label className="block text-sm font-medium text-gray-700">{L('To')}
              <input type="date" value={draftEnd} min={draftStart || undefined} onChange={e => setDraftEnd(e.target.value)}
                className="mt-1 w-full px-4 py-3 border border-gray-300 rounded-xl text-base" />
            </label>
            <button onClick={applyCustom} disabled={!draftStart || !draftEnd}
              className="w-full py-3.5 rounded-xl bg-orange-500 text-white font-bold disabled:opacity-40 active:bg-orange-600">
              {L('Show this period')}
            </button>
          </div>
        </Sheet>
      )}

      {sheet === 'branch' && (
        <Sheet title={L('Branch')} onClose={() => setSheet(null)}>
          <div className="space-y-2">
            {[...branchChoices.map(b => ({ id: b.id, label: b.label[lang] || b.label.en })), ...(canAll ? [{ id: 'all', label: L('All Branches (Combined)') }] : [])].map(b => (
              <button key={b.id} onClick={() => chooseBranch(b.id)}
                className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl border text-left font-semibold ${branch === b.id ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-gray-200 text-gray-800 active:bg-gray-50'}`}>
                {b.label}{branch === b.id && <Check size={18} />}
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {sheet === 'more' && (
        <Sheet title={L('More')} onClose={() => setSheet(null)}>
          <div className="space-y-2">
            {MORE_TABS.map(t => (
              <button key={t.id} onClick={() => { setActiveTab(t.id); setSheet(null); }}
                className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl border text-left ${activeTab === t.id ? 'border-orange-500 bg-orange-50' : 'border-gray-200 active:bg-gray-50'}`}>
                <span>
                  <span className="flex items-center gap-1.5 font-semibold text-gray-900">{L(t.label)}{t.isNew && <span className="text-[10px] font-bold uppercase bg-orange-500 text-white rounded-full px-1.5 py-0.5">{L('New')}</span>}</span>
                  <span className="block text-xs text-gray-500">{L(t.hint)}</span>
                </span>
                <ChevronRight size={18} className="text-gray-400" />
              </button>
            ))}
            <button onClick={() => { setSheet(null); signOut(); }}
              className="w-full flex items-center gap-2 px-4 py-3.5 rounded-xl border border-gray-200 text-gray-700 font-semibold active:bg-gray-50 mt-3">
              <LogOut size={18} /> {L('Sign out')}
              <span className="ml-auto text-xs font-normal text-gray-400 truncate">{auth.account?.display_name || auth.account?.username}</span>
            </button>
          </div>
        </Sheet>
      )}
    </div>
    </DashLangContext.Provider>
  );
}
