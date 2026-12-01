import { billTotal, billQty } from './analytics';
import { addDaysToKey, eachDateKey, weekdayOfKey, WEEKDAYS_MON_FIRST, toISTParts } from './time';

/* =====================================================================
   Trends — reads the last 12 weeks of business and finds the patterns worth saying out loud.
   Pure functions: bills (enriched, see analytics.enrichBills) + dish timings in, findings out.
   The Trends tab turns each finding into a sentence (English / Marathi).

   Windows (all complete days, so today's half-finished day never skews a comparison):
     recent  = the last 28 complete days (yesterday and the 27 days before)
     before  = the 28 days before that
     weeks   = 12 blocks of 7 days ending yesterday (oldest first)
   Every finding needs a minimum amount of data, so a quiet week never produces a dramatic claim.
   ===================================================================== */

export const TREND_DAYS = 84;                 // bills loaded for the analysis
export const SERVICE_DAYS = 56;               // dish timings loaded (recent + before)
const FLAT = 3;                               // a change within ±3 % is "about the same"
const MIN_DISH = 8;                           // a dish needs this many plates before we talk about it

const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const median = (a) => {
    if (!a.length) return null;
    const v = [...a].sort((x, y) => x - y);
    const m = Math.floor(v.length / 2);
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
const pct = (now, before) => (before > 0 ? ((now - before) / before) * 100 : null);
const dir = (p) => (p == null ? 'none' : p > FLAT ? 'up' : p < -FLAT ? 'down' : 'flat');

// dishes / categories sold in a set of bills -> { name: { qty, revenue } }
function dishTotals(bills, field = 'name') {
    const m = {};
    bills.forEach(b => (b.items || []).forEach(it => {
        const k = it[field] || 'Other';
        const e = (m[k] = m[k] || { qty: 0, revenue: 0 });
        e.qty += it.qty || 0;
        e.revenue += (it.price || 0) * (it.qty || 0);
    }));
    return m;
}

// part of day by IST hour
export const PARTS = [
    { id: 'Morning', from: 6, to: 11 },
    { id: 'Lunch', from: 11, to: 15 },
    { id: 'Evening', from: 15, to: 19 },
    { id: 'Dinner', from: 19, to: 23 },
    { id: 'Late night', from: 23, to: 30 },
];
const partOf = (h) => (PARTS.find(p => (h >= p.from && h < p.to) || (h + 24 >= p.from && h + 24 < p.to)) || PARTS[0]).id;

export function analyzeTrends({ bills, today, timings = null, menuItems = [], branchOf = null }) {
    const yesterday = addDaysToKey(today, -1);
    const recentStart = addDaysToKey(today, -28);
    const beforeStart = addDaysToKey(today, -56);
    const firstDay = addDaysToKey(today, -TREND_DAYS);

    const done = bills.filter(b => b.date_ist && b.date_ist < today && b.date_ist >= firstDay);
    const todays = bills.filter(b => b.date_ist === today);
    const recent = done.filter(b => b.date_ist >= recentStart);
    const before = done.filter(b => b.date_ist >= beforeStart && b.date_ist < recentStart);

    // ---- per day ----
    const days = eachDateKey(firstDay, yesterday).map(key => ({ key, weekday: weekdayOfKey(key), sales: 0, bills: 0 }));
    const dayMap = Object.fromEntries(days.map(d => [d.key, d]));
    done.forEach(b => { const d = dayMap[b.date_ist]; if (d) { d.sales += billTotal(b); d.bills += 1; } });
    const firstSale = days.find(d => d.bills > 0)?.key || null;
    const activeDays = firstSale ? days.filter(d => d.key >= firstSale) : [];
    const openDays = activeDays.filter(d => d.bills > 0);

    // ---- big picture ----
    const R = { sales: sum(recent, billTotal), bills: recent.length, items: sum(recent, billQty) };
    const B = { sales: sum(before, billTotal), bills: before.length, items: sum(before, billQty) };
    R.avg = R.bills ? R.sales / R.bills : 0; B.avg = B.bills ? B.sales / B.bills : 0;
    R.ipb = R.bills ? R.items / R.bills : 0; B.ipb = B.bills ? B.items / B.bills : 0;
    const salesPct = pct(R.sales, B.sales);
    const billsPct = pct(R.bills, B.bills);
    const avgPct = pct(R.avg, B.avg);
    // what drove the change: number of bills or the size of a bill
    let driver = null;
    if (salesPct != null && Math.abs(salesPct) > FLAT && billsPct != null && avgPct != null) {
        driver = Math.abs(billsPct) >= Math.abs(avgPct) ? 'bills' : 'avg';
    }

    // ---- 12 weeks ----
    const weeks = [];
    for (let w = 11; w >= 0; w--) {
        const end = addDaysToKey(yesterday, -7 * w);
        const start = addDaysToKey(end, -6);
        const list = days.filter(d => d.key >= start && d.key <= end);
        weeks.push({ start, end, sales: sum(list, d => d.sales), bills: sum(list, d => d.bills), active: !firstSale || end >= firstSale });
    }
    const usedWeeks = weeks.filter(w => w.active && (firstSale ? w.start >= firstSale : true));
    let weeklySlope = null; // % of the average week, per week
    if (usedWeeks.length >= 4) {
        const n = usedWeeks.length;
        const xs = usedWeeks.map((_, i) => i);
        const ys = usedWeeks.map(w => w.sales);
        const mx = sum(xs, x => x) / n, my = sum(ys, y => y) / n;
        const slope = sum(xs.map((x, i) => (x - mx) * (ys[i] - my)), v => v) / (sum(xs, x => (x - mx) ** 2) || 1);
        weeklySlope = my > 0 ? (slope / my) * 100 : null;
    }
    const bestWeek = usedWeeks.length >= 2 ? [...usedWeeks].sort((a, b) => b.sales - a.sales)[0] : null;

    // steadiness of daily sales (open days of the last 4 weeks)
    const recentOpen = openDays.filter(d => d.key >= recentStart);
    let swing = null;
    if (recentOpen.length >= 10) {
        const m = sum(recentOpen, d => d.sales) / recentOpen.length;
        const sd = Math.sqrt(sum(recentOpen, d => (d.sales - m) ** 2) / recentOpen.length);
        swing = m > 0 ? (sd / m) * 100 : null;
    }
    const closedDays = activeDays.filter(d => d.key >= recentStart && d.bills === 0).length;

    // ---- weekdays ----
    const wd = WEEKDAYS_MON_FIRST.map(name => {
        const list = openDays.filter(d => d.weekday === name);
        return { name, n: list.length, avg: list.length ? sum(list, d => d.sales) / list.length : 0 };
    }).filter(w => w.n >= 2);
    const bestDay = wd.length >= 4 ? [...wd].sort((a, b) => b.avg - a.avg)[0] : null;
    const worstDay = wd.length >= 4 ? [...wd].sort((a, b) => a.avg - b.avg)[0] : null;
    const weekend = wd.filter(w => w.name === 'Saturday' || w.name === 'Sunday');
    const weekday = wd.filter(w => w.name !== 'Saturday' && w.name !== 'Sunday');
    const weekendLift = weekend.length && weekday.length
        ? pct(sum(weekend, w => w.avg) / weekend.length, sum(weekday, w => w.avg) / weekday.length) : null;

    // unusual days in the last 4 weeks, against the usual for that weekday (needs 3+ other samples)
    const unusual = [];
    recentOpen.forEach(d => {
        const others = openDays.filter(o => o.weekday === d.weekday && o.key !== d.key);
        if (others.length < 3) return;
        const usual = median(others.map(o => o.sales));
        if (!usual) return;
        const ratio = d.sales / usual;
        if (ratio <= 0.6 || ratio >= 1.6) unusual.push({ key: d.key, weekday: d.weekday, sales: d.sales, usual, ratio });
    });
    unusual.sort((a, b) => Math.abs(Math.log(b.ratio)) - Math.abs(Math.log(a.ratio)));

    // ---- hours ----
    const hourSales = (list) => { const h = Array(24).fill(0); list.forEach(b => { h[b.hour_of_day] += billTotal(b); }); return h; };
    const hAll = hourSales(done.filter(b => b.date_ist >= beforeStart));
    const total56 = sum(hAll, v => v);
    let peak = null; // best 3-hour window
    if (total56 > 0) {
        for (let s = 0; s < 24; s++) {
            const v = hAll[s] + hAll[(s + 1) % 24] + hAll[(s + 2) % 24];
            if (!peak || v > peak.v) peak = { start: s, end: (s + 3) % 24, v, share: (v / total56) * 100 };
        }
    }
    const busiestHour = (list) => {
        if (list.length < 30) return null;
        const h = hourSales(list);
        return h.indexOf(Math.max(...h));
    };
    const peakNow = busiestHour(recent), peakBefore = busiestHour(before);

    // part of day: which part grew most
    const partShare = (list) => {
        const m = {}; const tot = sum(list, billTotal) || 1;
        list.forEach(b => { const p = partOf(b.hour_of_day); m[p] = (m[p] || 0) + billTotal(b); });
        return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, (v / tot) * 100]));
    };
    let partShift = null;
    if (recent.length >= 40 && before.length >= 40) {
        const a = partShare(recent), b = partShare(before);
        PARTS.forEach(p => {
            const d = (a[p.id] || 0) - (b[p.id] || 0);
            if (Math.abs(d) >= 5 && (!partShift || Math.abs(d) > Math.abs(partShift.diff))) partShift = { part: p.id, now: a[p.id] || 0, before: b[p.id] || 0, diff: d };
        });
    }

    // ---- menu ----
    const dR = dishTotals(recent), dB = dishTotals(before);
    const revR = Object.values(dR).reduce((s, e) => s + e.revenue, 0);
    const ranked = Object.entries(dR).sort((a, b) => b[1].revenue - a[1].revenue);
    const top = ranked[0] ? { name: ranked[0][0], qty: ranked[0][1].qty, share: revR ? (ranked[0][1].revenue / revR) * 100 : 0 } : null;
    // only meaningful with a real menu behind it (10+ different dishes sold)
    const top5Share = revR && ranked.length >= 10 ? (ranked.slice(0, 5).reduce((s, [, e]) => s + e.revenue, 0) / revR) * 100 : null;
    const moves = Object.keys({ ...dR, ...dB }).map(name => {
        const now = dR[name]?.qty || 0, was = dB[name]?.qty || 0;
        return { name, now, was, change: now - was, pct: pct(now, was) };
    });
    // a dish that barely sold before and sells well now is a "new favourite", not a +4900 % riser
    const isNew = (m) => m.now >= 5 && m.was <= Math.max(2, m.now * 0.1);
    const newHits = moves.filter(isNew).sort((a, b) => b.now - a.now).slice(0, 3);
    const rising = moves.filter(m => !isNew(m) && m.was >= 5 && m.now + m.was >= MIN_DISH * 1.5 && m.pct >= 30).sort((a, b) => b.change - a.change).slice(0, 3);
    const falling = moves.filter(m => m.was >= MIN_DISH && m.now > 0 && m.pct <= -30).sort((a, b) => a.change - b.change).slice(0, 3);
    const stopped = moves.filter(m => m.was >= 5 && m.now === 0).sort((a, b) => b.was - a.was).slice(0, 3);
    const soldEver = new Set(done.flatMap(b => (b.items || []).map(i => i.name)));
    const neverSold = done.length >= 50 ? menuItems.filter(i => !i.isHidden && !soldEver.has(i.name)).map(i => i.name) : [];

    const cR = dishTotals(recent, 'category'), cB = dishTotals(before, 'category');
    const revB = Object.values(dB).reduce((s, e) => s + e.revenue, 0);
    let categoryShift = null;
    if (revR > 0 && revB > 0) {
        Object.keys({ ...cR, ...cB }).forEach(cat => {
            const a = ((cR[cat]?.revenue || 0) / revR) * 100, b = ((cB[cat]?.revenue || 0) / revB) * 100;
            const d = a - b;
            if (Math.abs(d) >= 4 && (!categoryShift || Math.abs(d) > Math.abs(categoryShift.diff))) categoryShift = { category: cat, now: a, before: b, diff: d };
        });
    }

    // ---- bills & customers ----
    const parcelShare = (list) => (list.length ? (list.filter(b => b.is_parcel).length / list.length) * 100 : null);
    const parcelNow = parcelShare(recent), parcelBefore = parcelShare(before);
    const medBill = median(recent.map(billTotal));
    const bigBills = medBill ? recent.filter(b => billTotal(b) >= 2 * medBill) : [];
    const bigShare = R.sales ? (sum(bigBills, billTotal) / R.sales) * 100 : null;

    // ---- today so far vs a usual day of this weekday at the same time ----
    let todayPace = null;
    if (todays.length) {
        const nowParts = toISTParts(new Date());
        const cut = nowParts.hour * 60 + nowParts.minute;
        const wdToday = weekdayOfKey(today);
        const sameDays = openDays.filter(d => d.weekday === wdToday).slice(-6).map(d => d.key);
        if (sameDays.length >= 2) {
            const upTo = (b) => { const p = toISTParts(b.completed_at); return p.hour * 60 + p.minute <= cut; };
            const usual = sameDays.map(k => sum(done.filter(b => b.date_ist === k && upTo(b)), billTotal));
            const usualMed = median(usual);
            const sales = sum(todays, billTotal);
            if (usualMed > 0) todayPace = { sales, usual: usualMed, pct: pct(sales, usualMed), weekday: wdToday };
        }
    }

    // ---- branches ----
    let branches = null;
    if (branchOf) {
        const ids = [...new Set(done.map(b => b.branch).filter(Boolean))];
        if (ids.length > 1) {
            branches = ids.map(id => {
                const r = sum(recent.filter(b => b.branch === id), billTotal);
                const b = sum(before.filter(x => x.branch === id), billTotal);
                return { id, label: branchOf(id), sales: r, pct: pct(r, b) };
            }).sort((a, b) => b.sales - a.sales);
        }
    }

    // ---- service (dish timings) ----
    let service = null;
    if (timings && timings.length) {
        const mins = (r) => {
            const a = Date.parse(r.sent_at), z = Date.parse(r.served_at);
            const m = (z - a) / 60000;
            return Number.isFinite(m) && m >= 0.3 && m <= 240 ? m : null;
        };
        const rows = timings.map(r => ({ r, m: mins(r), key: r.sent_at ? toISTParts(r.sent_at).dateKey : null })).filter(x => x.m != null && x.key);
        const rNow = rows.filter(x => x.key >= recentStart && x.key < today);
        const rWas = rows.filter(x => x.key >= beforeStart && x.key < recentStart);
        if (rNow.length >= 20) {
            const medNow = median(rNow.map(x => x.m)), medWas = rWas.length >= 20 ? median(rWas.map(x => x.m)) : null;
            const within10 = (rNow.filter(x => x.m <= 10).length / rNow.length) * 100;
            const byHour = {};
            rNow.forEach(x => { const h = toISTParts(x.r.sent_at).hour; (byHour[h] = byHour[h] || []).push(x.m); });
            const slowHour = Object.entries(byHour).filter(([, l]) => l.length >= 15)
                .map(([h, l]) => ({ hour: Number(h), med: median(l), n: l.length })).sort((a, b) => b.med - a.med)[0] || null;
            const byDish = {};
            rNow.forEach(x => { (byDish[x.r.item_name] = byDish[x.r.item_name] || []).push(x.m); });
            const slowDish = Object.entries(byDish).filter(([, l]) => l.length >= MIN_DISH)
                .map(([name, l]) => ({ name, med: median(l), n: l.length })).sort((a, b) => b.med - a.med)[0] || null;
            service = { medNow, medWas, diff: medWas != null ? medNow - medWas : null, within10, slowHour, slowDish, n: rNow.length };
        }
    }

    return {
        hasData: done.length > 0 || todays.length > 0,
        daysOfData: activeDays.length,
        R, B, salesPct, billsPct, avgPct, driver, weeks: usedWeeks, weeklySlope, bestWeek, swing, closedDays,
        bestDay, worstDay, weekendLift, unusual: unusual.slice(0, 4), peak, peakNow, peakBefore, partShift,
        top, top5Share, rising, falling, stopped, newHits, neverSold, categoryShift,
        parcelNow, parcelBefore, ipbPct: pct(R.ipb, B.ipb), bigShare, todayPace, branches, service,
        direction: dir(salesPct),
    };
}
