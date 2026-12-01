import React, { useState } from 'react';
import { BarChart3, Eye, EyeOff, Loader2 } from 'lucide-react';
import { signIn } from '../../lib/auth';
import { useDt } from '../../i18n/dashExtra';

// Sign in with a billing-app account (admin, or an account with the "Sales dashboard" permission).
export default function LoginGate({ message, onLanguage, lang }) {
  const L = useDt();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setBusy(true); setError('');
    try {
      await signIn(username, password);
    } catch (err) {
      const m = String(err?.message || '');
      setError(/invalid login|invalid credentials/i.test(m) ? L('Wrong username or password.')
        : /fetch|network/i.test(m) ? L('No internet connection. Try again.') : m);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-orange-500 flex flex-col items-center justify-center px-6 text-white"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <button onClick={() => onLanguage(lang === 'mr' ? 'en' : 'mr')} className="absolute top-4 right-4 px-3 py-1.5 rounded-full bg-white/20 text-sm font-bold active:bg-white/30" style={{ marginTop: 'env(safe-area-inset-top)' }}>
        {lang === 'mr' ? 'EN' : 'मराठी'}
      </button>
      <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center mb-4"><BarChart3 size={30} /></div>
      <h1 className="text-xl font-bold">{L('Owner Dashboard')}</h1>
      <p className="text-sm text-white/85 mt-1 mb-6 text-center">{L('Sign in with your billing app account')}</p>

      <form onSubmit={submit} className="w-full max-w-sm bg-white text-gray-900 rounded-2xl p-5 space-y-3 shadow-lg">
        {(message || error) && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">{error || message}</p>}
        <label className="block text-sm font-medium text-gray-700">{L('Username')}
          <input value={username} onChange={e => setUsername(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="username"
            className="mt-1 w-full px-4 py-3 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-orange-400" />
        </label>
        <label className="block text-sm font-medium text-gray-700">{L('Password')}
          <span className="relative block mt-1">
            <input type={show ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password"
              className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-orange-400" />
            <button type="button" onClick={() => setShow(v => !v)} aria-label={show ? L('Hide password') : L('Show password')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-gray-500">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </span>
        </label>
        <button type="submit" disabled={busy || !username.trim() || !password}
          className="w-full py-3.5 rounded-xl bg-orange-500 text-white font-bold disabled:opacity-40 active:bg-orange-600 flex items-center justify-center gap-2">
          {busy && <Loader2 size={18} className="animate-spin" />} {L('Sign in')}
        </button>
      </form>
    </div>
  );
}
