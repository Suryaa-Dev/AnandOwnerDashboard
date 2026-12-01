import React, { useEffect, useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { TrendingUp, TrendingDown, Minus, Sparkles, CalendarDays, UtensilsCrossed, Users, Timer, Store, Lightbulb, Sun } from 'lucide-react';
import { supabase } from '../../config/supabase';
import { fetchAllRows } from '../../lib/fetchAll';
import { fetchTimelineRows } from '../../lib/timeline';
import { buildCategoryLookup } from '../../lib/menu';
import { enrichBills, inr, num } from '../../lib/analytics';
import { addDaysToKey, todayISTKey, istDayStartISO, formatDateKey, formatHour } from '../../lib/time';
import { analyzeTrends, TREND_DAYS, SERVICE_DAYS } from '../../lib/trends';
import { BRANCH_OPTIONS } from '../../lib/branchMenu';
import { useDt, useDashLang, rich } from '../../i18n/dashExtra';
import { translateItemName } from '../../i18n/menuNames';
import { LoadingBlock } from './shared';

/* Trends: the business explained in plain sentences. Looks at the last 12 weeks (independent of the
   period picked at the top), compares the last 4 weeks with the 4 before, and says what changed,
   what repeats (days, hours, dishes) and what to do about it. All numbers come from lib/trends.js. */

const BILL_COLUMNS = 'id, branch, table_number, total, items, completed_at, is_parcel';
const TIMING_COLUMNS = 'item_name, sent_at, served_at';

// dot colour in front of each sentence: green = good news, red = needs attention, grey = worth knowing
const TONE = { good: { dot: 'bg-green-500' }, bad: { dot: 'bg-red-500' }, info: { dot: 'bg-gray-400' } };
const FLAT_PCT = 3; // changes within 3 % either way count as 'about the same'
const r0 = (v) => Math.round(Math.abs(v));
const r1 = (v) => (Math.round(v * 10) / 10).toString();

function Section({ icon: Icon, title, items }) {
  if (!items.length) return null;
  return (
    <section className="fade-up bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5">
      <h3 className="flex items-center gap-2 text-base font-bold text-gray-900"><Icon size={18} className="text-orange-500" /> {title}</h3>
      <ul className="mt-3 space-y-2.5">
        {items.map((it, i) => (
          <li key={i} className="flex gap-2.5 text-sm text-gray-700 leading-relaxed">
            <span className={`mt-2 w-2 h-2 rounded-full shrink-0 ${TONE[it.tone || 'info'].dot}`} />
            <span>{rich(it.text)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function TrendsTab({ branch, menuItems = [] }) {
  const L = useDt();
  const lang = useDashLang();
  const dish = (n) => translateItemName(n, lang);
  const [bills, setBills] = useState(null);
  const [timings, setTimings] = useState(null);
  const [error, setError] = useState(false);
  const today = todayISTKey();

  useEffect(() => {
    let alive = true;
    setBills(null); setTimings(null); setError(false);
    const start = istDayStartISO(addDaysToKey(today, -TREND_DAYS));
    const end = istDayStartISO(addDaysToKey(today, 1));
    fetchAllRows(() => {
      let q = supabase.from('completed_bills').select(BILL_COLUMNS, { count: 'exact' })
        .gte('completed_at', start).lt('completed_at', end)
        .order('completed_at', { ascending: false }).order('id', { ascending: true });
      if (branch !== 'all') q = q.eq('branch', branch);
      return q;
    }).then(rows => { if (alive) setBills(rows); }).catch(() => { if (alive) { setError(true); setBills([]); } });

    // dish timings come second (bigger); the page shows everything else meanwhile
    const tStart = istDayStartISO(addDaysToKey(today, -SERVICE_DAYS));
    fetchTimelineRows({ range: { start: tStart, endExclusive: end }, branch, columns: TIMING_COLUMNS })
      .then(rows => { if (alive) setTimings(rows); })
      .catch(() => { if (alive) setTimings([]); });
    return () => { alive = false; };
  }, [branch, today]);

  const lookup = useMemo(() => buildCategoryLookup(menuItems), [menuItems]);
  const enriched = useMemo(() => (bills ? enrichBills(bills, lookup) : null), [bills, lookup]);
  const a = useMemo(() => (enriched ? analyzeTrends({
    bills: enriched, today, timings, menuItems,
    branchOf: branch === 'all' ? (id) => { const b = BRANCH_OPTIONS.find(x => x.id === id); return b ? (b.label[lang] || b.label.en) : id; } : null,
  }) : null), [enriched, today, timings, menuItems, branch, lang]);

  if (!a) return <LoadingBlock label={L('Reading the last 12 weeks…')} />;
  if (error) return <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{L('Could not load data. Check your connection and try Refresh.')}</div>;
  if (!a.hasData) {
    return (
      <div className="text-center py-14 bg-white rounded-2xl border border-gray-100">
        <p className="text-base font-semibold text-gray-700">{L('No bills in the last 12 weeks yet')}</p>
        <p className="text-sm text-gray-500 mt-1">{L('Trends appear once there are a few weeks of sales.')}</p>
      </div>
    );
  }

  /* ---------- sentences ---------- */
  const big = [];
  if (a.B.bills > 0 && a.salesPct != null) {
    if (a.direction === 'up') big.push({ tone: 'good', text: L('Sales in the last 4 weeks were **{x}**, **{p}% more** than the 4 weeks before.', { x: inr(a.R.sales), p: r0(a.salesPct) }) });
    else if (a.direction === 'down') big.push({ tone: 'bad', text: L('Sales in the last 4 weeks were **{x}**, **{p}% less** than the 4 weeks before.', { x: inr(a.R.sales), p: r0(a.salesPct) }) });
    else big.push({ tone: 'info', text: L('Sales in the last 4 weeks were **{x}**, about the same as the 4 weeks before.', { x: inr(a.R.sales) }) });
    if (a.driver === 'bills') {
      big.push({ tone: a.billsPct > 0 ? 'good' : 'bad', text: L(a.billsPct > 0 ? 'Mainly because there were **{p}% more bills** ({a} → {b}).' : 'Mainly because there were **{p}% fewer bills** ({a} → {b}).', { p: r0(a.billsPct), a: num(a.B.bills), b: num(a.R.bills) }) });
    } else if (a.driver === 'avg') {
      big.push({ tone: a.avgPct > 0 ? 'good' : 'bad', text: L(a.avgPct > 0 ? 'Mainly because the average bill grew **{p}%** ({a} → {b}).' : 'Mainly because the average bill fell **{p}%** ({a} → {b}).', { p: r0(a.avgPct), a: inr(a.B.avg), b: inr(a.R.avg) }) });
    }
  } else if (a.R.bills > 0) {
    big.push({ tone: 'info', text: L('Sales in the last 4 weeks were **{x}** from **{n} bills**.', { x: inr(a.R.sales), n: num(a.R.bills) }) });
  }
  if (a.weeklySlope != null) {
    if (a.weeklySlope > 1.5) big.push({ tone: 'good', text: L('Over the last {n} weeks sales have been **rising about {p}% a week**.', { n: a.weeks.length, p: r1(a.weeklySlope) }) });
    else if (a.weeklySlope < -1.5) big.push({ tone: 'bad', text: L('Over the last {n} weeks sales have been **falling about {p}% a week**.', { n: a.weeks.length, p: r1(-a.weeklySlope) }) });
    else big.push({ tone: 'info', text: L('Over the last {n} weeks sales have stayed **steady**.', { n: a.weeks.length }) });
  }
  if (a.bestWeek) big.push({ tone: 'info', text: L('Best week: **{d}** with {x}.', { d: `${formatDateKey(a.bestWeek.start, false)} – ${formatDateKey(a.bestWeek.end, false)}`, x: inr(a.bestWeek.sales) }) });
  if (a.swing != null) {
    if (a.swing > 45) big.push({ tone: 'info', text: L('Daily sales **swing a lot** — some days are much busier than others, so plan staff day by day.') });
    else if (a.swing < 20) big.push({ tone: 'good', text: L('Daily sales are **very steady** from day to day.') });
  }
  if (a.closedDays > 0) big.push({ tone: 'info', text: L('{n} days in the last 4 weeks had no sales at all.', { n: a.closedDays }) });
  if (a.daysOfData < 56) big.push({ tone: 'info', text: L('Only {n} days of data so far — trends become more reliable after 8 weeks.', { n: a.daysOfData }) });

  const time = [];
  if (a.bestDay && a.worstDay && a.bestDay.name !== a.worstDay.name) {
    time.push({ tone: 'info', text: L('Your best day is **{best}** (usually {a}); the slowest is **{worst}** ({b}, {p}% less).', { best: L(a.bestDay.name), a: inr(a.bestDay.avg), worst: L(a.worstDay.name), b: inr(a.worstDay.avg), p: r0(100 - (a.worstDay.avg / a.bestDay.avg) * 100) }) });
  }
  if (a.weekendLift != null) {
    if (a.weekendLift > 10) time.push({ tone: 'info', text: L('Weekends bring **{p}% more** sales per day than weekdays.', { p: r0(a.weekendLift) }) });
    else if (a.weekendLift < -10) time.push({ tone: 'info', text: L('Weekdays are busier than weekends, by **{p}%** per day.', { p: r0(a.weekendLift) }) });
    else time.push({ tone: 'info', text: L('Weekends and weekdays sell about the same per day.') });
  }
  if (a.peak) time.push({ tone: 'info', text: L('Most business happens between **{a} and {b}** — {p}% of all sales in just 3 hours.', { a: formatHour(a.peak.start), b: formatHour(a.peak.end), p: r0(a.peak.share) }) });
  if (a.peakNow != null && a.peakBefore != null && a.peakNow !== a.peakBefore) {
    time.push({ tone: 'info', text: L('The busiest hour moved from **{a}** to **{b}**.', { a: formatHour(a.peakBefore), b: formatHour(a.peakNow) }) });
  }
  if (a.partShift) {
    time.push({ tone: a.partShift.diff > 0 ? 'good' : 'bad', text: L(a.partShift.diff > 0 ? '**{part}** is growing: its share of sales went from {a}% to {b}%.' : '**{part}** is shrinking: its share of sales went from {a}% to {b}%.', { part: L(a.partShift.part), a: r0(a.partShift.before), b: r0(a.partShift.now) }) });
  }
  a.unusual.forEach(u => time.push({
    tone: u.ratio < 1 ? 'bad' : 'good',
    text: L(u.ratio < 1 ? '**{d}** ({w}) was unusually slow: {x} against a usual {u}.' : '**{d}** ({w}) was unusually busy: {x} against a usual {u}.', { d: formatDateKey(u.key, false), w: L(u.weekday), x: inr(u.sales), u: inr(u.usual) }),
  }));

  const menu = [];
  if (a.top) menu.push({ tone: 'info', text: L('**{name}** is your top earner — {p}% of dish sales in the last 4 weeks ({n} sold).', { name: dish(a.top.name), p: r0(a.top.share), n: num(a.top.qty) }) });
  if (a.top5Share != null) {
    menu.push(a.top5Share >= 55
      ? { tone: 'info', text: L('Your top 5 dishes bring in **{p}%** of dish sales — the business leans on them, so never let them run out.', { p: r0(a.top5Share) }) }
      : { tone: 'good', text: L('Your top 5 dishes bring in {p}% of dish sales — sales are spread well across the menu.', { p: r0(a.top5Share) }) });
  }
  a.newHits.forEach(m => menu.push({ tone: 'good', text: L('New favourite: **{name}** — {n} plates in the last 4 weeks.', { name: dish(m.name), n: m.now }) }));
  a.rising.forEach(m => menu.push({ tone: 'good', text: L('Rising: **{name}** — {a} → {b} plates (+{p}%).', { name: dish(m.name), a: m.was, b: m.now, p: r0(m.pct) }) }));
  a.falling.forEach(m => menu.push({ tone: 'bad', text: L('Falling: **{name}** — {a} → {b} plates (−{p}%).', { name: dish(m.name), a: m.was, b: m.now, p: r0(m.pct) }) }));
  a.stopped.forEach(m => menu.push({ tone: 'bad', text: L('**{name}** sold {n} plates the 4 weeks before but **none** in the last 4 weeks.', { name: dish(m.name), n: m.was }) }));
  if (a.categoryShift) menu.push({ tone: 'info', text: L('**{cat}** went from {a}% to {b}% of dish sales.', { cat: a.categoryShift.category, a: r0(a.categoryShift.before), b: r0(a.categoryShift.now) }) });
  if (a.neverSold.length) menu.push({ tone: 'info', text: L('{n} dishes on the menu have not sold even once in 12 weeks (for example {list}).', { n: a.neverSold.length, list: a.neverSold.slice(0, 3).map(dish).join(', ') }) });

  const people = [];
  if (a.R.bills > 0) {
    if (a.avgPct != null && a.avgPct > FLAT_PCT) people.push({ tone: 'good', text: L('The average bill rose to **{x}** (+{p}%).', { x: inr(a.R.avg), p: r0(a.avgPct) }) });
    else if (a.avgPct != null && a.avgPct < -FLAT_PCT) people.push({ tone: 'bad', text: L('The average bill dropped to **{x}** (−{p}%).', { x: inr(a.R.avg), p: r0(a.avgPct) }) });
    else people.push({ tone: 'info', text: L('The average bill stays around **{x}**.', { x: inr(a.R.avg) }) });
  }
  if (a.ipbPct != null && Math.abs(a.ipbPct) >= 5) {
    people.push({ tone: a.ipbPct > 0 ? 'good' : 'bad', text: L(a.ipbPct > 0 ? 'People are ordering more dishes per bill ({a} → {b}).' : 'People are ordering fewer dishes per bill ({a} → {b}).', { a: r1(a.B.ipb), b: r1(a.R.ipb) }) });
  }
  if (a.parcelNow != null) {
    if (a.parcelBefore != null && a.parcelNow - a.parcelBefore >= 3) people.push({ tone: 'info', text: L('Parcel orders grew to **{a}%** of bills (from {b}%).', { a: r0(a.parcelNow), b: r0(a.parcelBefore) }) });
    else if (a.parcelBefore != null && a.parcelBefore - a.parcelNow >= 3) people.push({ tone: 'info', text: L('Parcel orders dropped to **{a}%** of bills (from {b}%).', { a: r0(a.parcelNow), b: r0(a.parcelBefore) }) });
    else people.push({ tone: 'info', text: L('Parcel orders stay around **{a}%** of bills.', { a: r0(a.parcelNow) }) });
  }
  if (a.bigShare != null && a.bigShare >= 25) people.push({ tone: 'info', text: L('Big bills (double the usual or more) bring in **{p}%** of sales — group and family orders matter.', { p: r0(a.bigShare) }) });

  const service = [];
  const s = a.service;
  if (s) {
    if (s.diff != null && s.diff <= -1) service.push({ tone: 'good', text: L('Food usually reaches the customer in **{m} min**, **{d} min faster** than the 4 weeks before.', { m: r0(s.medNow), d: r0(s.diff) }) });
    else if (s.diff != null && s.diff >= 1) service.push({ tone: 'bad', text: L('Food usually reaches the customer in **{m} min**, **{d} min slower** than the 4 weeks before.', { m: r0(s.medNow), d: r0(s.diff) }) });
    else service.push({ tone: 'info', text: L('Food usually reaches the customer in **{m} min**.', { m: r0(s.medNow) }) });
    service.push({ tone: s.within10 >= 70 ? 'good' : s.within10 < 50 ? 'bad' : 'info', text: L('**{p}%** of dishes are served within 10 minutes.', { p: r0(s.within10) }) });
    if (s.slowHour) service.push({ tone: 'bad', text: L('The kitchen is slowest around **{h}** (usually {m} min per dish).', { h: formatHour(s.slowHour.hour), m: r0(s.slowHour.med) }) });
    if (s.slowDish) service.push({ tone: 'info', text: L('**{name}** takes the longest: usually {m} min.', { name: dish(s.slowDish.name), m: r0(s.slowDish.med) }) });
  }

  const branchItems = (a.branches || []).map(b => ({
    tone: b.pct == null ? 'info' : b.pct > FLAT_PCT ? 'good' : b.pct < -FLAT_PCT ? 'bad' : 'info',
    text: b.pct == null
      ? L('**{name}**: {x} in the last 4 weeks.', { name: b.label, x: inr(b.sales) })
      : L('**{name}**: {x} in the last 4 weeks ({p}).', { name: b.label, x: inr(b.sales), p: `${b.pct >= 0 ? '+' : '−'}${r0(b.pct)}%` }),
  }));

  // what to do next: concrete, at most 5
  const todo = [];
  if (a.worstDay && a.bestDay && a.worstDay.avg < a.bestDay.avg * 0.7) todo.push(L('Give **{d}** a push: a small offer or a special could lift your slowest day.', { d: L(a.worstDay.name) }));
  if (a.direction === 'down' && a.driver === 'bills') todo.push(L('Fewer customers are coming: remind regulars, check online reviews and how visible the shop is from the street.'));
  if (a.direction === 'down' && a.driver === 'avg') todo.push(L('Bills are getting smaller: suggest add-ons like drinks or desserts while taking orders.'));
  if (a.falling[0]) todo.push(L('Taste-check **{name}** and look at its price — its sales dropped.', { name: dish(a.falling[0].name) }));
  if (s?.slowHour && s.slowHour.med >= 12) todo.push(L('Add kitchen help around **{h}**, when dishes take the longest.', { h: formatHour(s.slowHour.hour) }));
  if (a.top5Share != null && a.top5Share >= 55) todo.push(L('Keep stock of your top 5 dishes high — they carry the business.'));
  if (a.parcelNow != null && a.parcelBefore != null && a.parcelNow - a.parcelBefore >= 3) todo.push(L('Parcel is growing: keep packing material ready and the ready-time estimates honest.'));
  if (a.neverSold.length >= 5) todo.push(L('Rework or remove dishes that never sell — a shorter menu is quicker to cook.'));
  if (a.peak) todo.push(L('Have everyone in and the prep done before **{a}**.', { a: formatHour(a.peak.start) }));

  const DirIcon = a.direction === 'up' ? TrendingUp : a.direction === 'down' ? TrendingDown : Minus;
  const headline = a.B.bills === 0 ? L('Getting to know your business')
    : a.direction === 'up' ? L('Business is growing') : a.direction === 'down' ? L('Business has slowed down') : L('Business is steady');
  const chart = a.weeks.map(w => ({ label: formatDateKey(w.start, false), sales: Math.round(w.sales), range: `${formatDateKey(w.start, false)} – ${formatDateKey(w.end, false)}` }));

  return (
    <div className="space-y-3">
      {/* headline + 12 weeks at a glance */}
      <section className={`fade-up rounded-2xl p-4 sm:p-5 text-white shadow-sm ${a.direction === 'down' ? 'bg-gradient-to-br from-rose-500 to-orange-500' : 'bg-gradient-to-br from-orange-500 to-amber-500'}`}>
        <p className="flex items-center gap-1.5 text-xs font-semibold text-white/85"><Sparkles size={14} /> {L('Last 12 weeks, in plain words')}</p>
        <h2 className="mt-1 text-xl font-extrabold flex items-center gap-2"><DirIcon size={22} /> {headline}</h2>
        {big[0] && <p className="mt-1 text-sm text-white/95 leading-relaxed">{rich(big[0].text)}</p>}
        {chart.length >= 2 && (
          <div className="mt-3 h-24 -mx-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ fill: 'rgba(255,255,255,.8)', fontSize: 9 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <Tooltip cursor={{ fill: 'rgba(255,255,255,.15)' }} formatter={(v) => [inr(v), L('Sales')]} labelFormatter={(l, p) => p?.[0]?.payload?.range || l} />
                <Bar dataKey="sales" radius={[4, 4, 0, 0]}>
                  {chart.map((c, i) => <Cell key={i} fill={i === chart.length - 1 ? '#ffffff' : 'rgba(255,255,255,.55)'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <p className="mt-1 text-[11px] text-white/80">{L('Each bar is one week; the white bar is the last 7 days. The period picked at the top does not change this page.')}</p>
      </section>

      {a.todayPace && (
        <section className="fade-up bg-white rounded-2xl shadow-sm border border-gray-100 p-4 flex gap-3 items-start">
          <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0"><Sun size={18} /></span>
          <p className="text-sm text-gray-700 leading-relaxed">
            {rich(a.todayPace.pct > 10
              ? L('Today so far: **{x}** — **{p}% ahead** of a usual {w} at this time ({u}).', { x: inr(a.todayPace.sales), p: r0(a.todayPace.pct), w: L(a.todayPace.weekday), u: inr(a.todayPace.usual) })
              : a.todayPace.pct < -10
                ? L('Today so far: **{x}** — **{p}% behind** a usual {w} at this time ({u}).', { x: inr(a.todayPace.sales), p: r0(a.todayPace.pct), w: L(a.todayPace.weekday), u: inr(a.todayPace.usual) })
                : L('Today so far: **{x}** — in line with a usual {w} at this time ({u}).', { x: inr(a.todayPace.sales), w: L(a.todayPace.weekday), u: inr(a.todayPace.usual) }))}
          </p>
        </section>
      )}

      <Section icon={TrendingUp} title={L('The big picture')} items={big.slice(1)} />
      <Section icon={CalendarDays} title={L('Days and hours')} items={time} />
      <Section icon={UtensilsCrossed} title={L('Dishes')} items={menu} />
      <Section icon={Users} title={L('Customers and bills')} items={people} />
      {timings === null
        ? <p className="text-center text-xs text-gray-400 py-2">{L('Reading kitchen times…')}</p>
        : <Section icon={Timer} title={L('Kitchen speed')} items={service} />}
      <Section icon={Store} title={L('Branches')} items={branchItems} />

      {todo.length > 0 && (
        <section className="fade-up rounded-2xl border border-orange-200 bg-orange-50 p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-base font-bold text-orange-900"><Lightbulb size={18} /> {L('What to do next')}</h3>
          <ol className="mt-3 space-y-2.5 list-decimal pl-5 text-sm text-orange-950 leading-relaxed">
            {todo.slice(0, 5).map((t, i) => <li key={i}>{rich(t)}</li>)}
          </ol>
        </section>
      )}

      <p className="text-center text-[11px] text-gray-400 px-4">
        {L('“Last 4 weeks” = the 28 full days before today, compared with the 28 days before them. Small changes (under 3%) count as “about the same”.')}
      </p>
    </div>
  );
}
