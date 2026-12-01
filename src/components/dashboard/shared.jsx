import React from 'react';
import { ArrowUp, ArrowDown } from 'lucide-react';
import { useDt } from '../../i18n/dashExtra';

/* Shared dashboard building blocks, tuned for phones:
   compact padding, 2-up cards, text sizes that stay readable at 360 px.            */

export const ChartCard = ({ title, subtitle, children, className = '' }) => (
  <section className={`fade-up bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6 ${className}`}>
    <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-snug">{title}</h3>
    {subtitle && <p className="text-xs sm:text-sm text-gray-500 mt-0.5 leading-snug">{subtitle}</p>}
    <div className="mt-3 sm:mt-4">{children}</div>
  </section>
);

// "yesterday" / "previous 7 days" in the dashboard language
export const useCompareText = () => {
  const L = useDt();
  return (label) => {
    const m = /^previous (\d+) days$/.exec(label || '');
    return m ? L('previous {n} days', { n: m[1] }) : L(label);
  };
};

export const LoadingBlock = ({ label: given }) => {
  const L = useDt();
  const label = given || L('Loading…');
  return (
  <div className="space-y-3" role="status" aria-label={label}>
    <div className="grid grid-cols-2 gap-3">
      {[0, 1, 2, 3].map(i => <div key={i} className="h-28 rounded-2xl bg-gray-200/70 animate-pulse" />)}
    </div>
    <div className="h-56 rounded-2xl bg-gray-200/70 animate-pulse" />
    <p className="text-center text-xs text-gray-400">{label}</p>
  </div>
  );
};

export const StatCard = ({ icon, title, value, change, compareLabel, color, invert = false }) => {
  const L = useDt();
  const compareText = useCompareText();
  const hasChange = change !== null && change !== undefined && isFinite(change);
  const rounded = hasChange ? Math.round(change * 10) / 10 : 0;
  const good = invert ? rounded < 0 : rounded > 0;
  return (
    <div className="fade-up bg-white rounded-2xl shadow-sm border border-gray-100 p-3.5 sm:p-5">
      <div className="flex items-center justify-between">
        <div className={`${color} w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0`}>{icon}</div>
        {hasChange && rounded !== 0 && (
          <div className={`flex items-center gap-0.5 text-xs font-semibold ${good ? 'text-green-600' : 'text-red-600'}`}>
            {rounded > 0 ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
            {Math.abs(rounded)}%
          </div>
        )}
      </div>
      <p className="mt-3 text-xs text-gray-500 leading-tight">{title}</p>
      <p className="text-xl sm:text-2xl font-bold text-gray-900 leading-tight break-words">{value}</p>
      {compareLabel && (
        <p className="text-[11px] text-gray-400 mt-1 leading-tight">
          {hasChange ? L('vs {x}', { x: compareText(compareLabel) }) : L('no data for {x}', { x: compareText(compareLabel) })}
        </p>
      )}
    </div>
  );
};

export const InsightCard = ({ icon, title, value, subtitle, color = 'bg-orange-500' }) => (
  <div className="fade-up bg-white rounded-2xl shadow-sm border border-gray-100 p-3.5 sm:p-5">
    <div className={`${color} w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0`}>{icon}</div>
    <p className="mt-3 text-xs text-gray-500 leading-tight">{title}</p>
    <p className="text-lg sm:text-xl font-bold text-gray-900 leading-tight break-words">{value}</p>
    {subtitle && <p className="text-[11px] sm:text-xs text-gray-500 mt-0.5 leading-snug">{subtitle}</p>}
  </div>
);

export const compactMoney = (v) => (v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : v >= 1000 ? `₹${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : `₹${v}`);
