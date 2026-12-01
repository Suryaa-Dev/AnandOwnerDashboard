import React from 'react';
import { LayoutDashboard, UtensilsCrossed, Timer, Users, MoreHorizontal } from 'lucide-react';
import { useDt } from '../../i18n/dashExtra';

// Bottom bar: Overview · Service · Menu · Customers · More (Trends, Sales, Parcel Analysis, Reports)
export const MAIN_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'service', label: 'Service', icon: Timer },
  { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
  { id: 'customers', label: 'Customers', icon: Users },
];
export const MORE_TABS = [
  { id: 'trends', label: 'Trends', hint: 'The whole business in plain words: what changed and what to do', isNew: true },
  { id: 'time', label: 'Sales', hint: 'Days, hours, weekdays and weeks' },
  { id: 'parcel', label: 'Parcel Analysis', hint: 'Dine-in vs parcel, ready-time estimates' },
  { id: 'reports', label: 'Reports', hint: 'Download PDF reports' },
];

export default function BottomNav({ active, onChange, onMore }) {
  const L = useDt();
  const moreActive = MORE_TABS.some(t => t.id === active);
  const item = (on, Icon, label, onClick) => (
    <button
      key={label}
      onClick={onClick}
      aria-current={on ? 'page' : undefined}
      className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 pt-2 pb-1.5 text-[11px] font-semibold transition-colors ${on ? 'text-orange-600' : 'text-gray-500'}`}
    >
      <span className={`px-4 py-1 rounded-full transition-colors ${on ? 'bg-orange-100' : ''}`}><Icon size={22} /></span>
      <span className="truncate max-w-full px-0.5">{L(label)}</span>
    </button>
  );
  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-gray-200 flex"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {MAIN_TABS.map(t => item(active === t.id, t.icon, t.label, () => onChange(t.id)))}
      {item(moreActive, MoreHorizontal, 'More', onMore)}
    </nav>
  );
}
