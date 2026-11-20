import React from 'react';
import { LayoutDashboard, Users, UtensilsCrossed, Timer, MoreHorizontal } from 'lucide-react';

export const MAIN_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
  { id: 'service', label: 'Service', icon: Timer },
  { id: 'customers', label: 'Customer Insights', icon: Users },
];
export const MORE_TABS = [
  { id: 'time', label: 'Sales', hint: 'Sales trends, busy hours and best days' },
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
      className={`flex-1 min-w-0 flex flex-col items-center justify-start gap-0.5 pt-2 pb-1.5 text-[10.5px] leading-tight text-center font-semibold transition-colors ${on ? 'text-orange-600' : 'text-gray-500'}`}
    >
      <span className={`px-3.5 py-1 rounded-full transition-colors ${on ? 'bg-orange-100' : ''}`}><Icon size={22} /></span>
      <span className="px-0.5 break-words">{label}</span>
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


