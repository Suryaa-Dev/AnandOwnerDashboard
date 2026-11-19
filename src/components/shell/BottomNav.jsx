import React from 'react';
import { LayoutDashboard, TrendingUp, UtensilsCrossed, Timer, MoreHorizontal } from 'lucide-react';

export const MAIN_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'time', label: 'Sales', icon: TrendingUp },
  { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
  { id: 'service', label: 'Service', icon: Timer },
];
export const MORE_TABS = [
  { id: 'customers', label: 'Customer Insights', hint: 'Who orders what, repeat patterns' },
  { id: 'parcel', label: 'Parcel Analysis', hint: 'Dine-in vs parcel' },
  { id: 'reports', label: 'Reports', hint: 'Download PDF reports' },
];

export default function BottomNav({ active, onChange, onMore }) {
  const moreActive = MORE_TABS.some(t => t.id === active);
  const item = (on, Icon, label, onClick) => (
    <button
      key={label}
      onClick={onClick}
      aria-current={on ? 'page' : undefined}
      className={`flex-1 flex flex-col items-center justify-center gap-0.5 pt-2 pb-1.5 text-[11px] font-semibold transition-colors ${on ? 'text-orange-600' : 'text-gray-500'}`}
    >
      <span className={`px-4 py-1 rounded-full transition-colors ${on ? 'bg-orange-100' : ''}`}><Icon size={22} /></span>
      {label}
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
