import React, { useEffect, useState } from 'react';
import { LogIn, LogOut, Shield, User as UserIcon } from 'lucide-react';
import type { LanguageCode, PageId, PublicStatus, UserProfile, UserStats } from '../types/app';
import { api } from '../lib/api';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface ProfileProps {
  user: UserProfile | null;
  language: LanguageCode;
  onUserUpdated: (user: UserProfile) => void;
  onNavigate: (page: PageId) => void;
}

export const UserProfilePage: React.FC<ProfileProps> = ({
  user,
  language,
  onUserUpdated,
  onNavigate,
}) => {
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [prefLang, setPrefLang] = useState<LanguageCode>(user?.preferredLanguage || language);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setPrefLang(user.preferredLanguage);
    api
      .getProfile()
      .then((res) => setStats(res.stats))
      .catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-xl w-full mx-auto p-6 sm:p-10 text-center space-y-5">
        <UserIcon className="w-10 h-10 text-blue-400 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-white">Your Profile</h1>
        <p className="text-sm text-slate-400">
          Sign in to view your account details, usage quota, and saved preferences.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-slate-200 text-sm font-medium cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await api.updateProfile({ fullName, preferredLanguage: prefLang });
      onUserUpdated(res.user);
      setMessage('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const initials = user.fullName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="max-w-3xl w-full mx-auto p-4 sm:p-8 space-y-8">
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center font-display text-xl font-bold text-white shrink-0">
          {initials}
        </div>
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold text-white truncate">{user.fullName}</h1>
          <p className="text-sm text-slate-400 truncate">
            {user.email} · {user.role === 'admin' ? 'Administrator' : 'Member'}
          </p>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-4">
            <div className="text-xs text-slate-400">Conversations</div>
            <div className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
              {stats.conversationCount}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-4">
            <div className="text-xs text-slate-400">Messages Sent</div>
            <div className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
              {stats.messageCount}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-4">
            <div className="text-xs text-slate-400">Today Usage</div>
            <div className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
              {stats.dailyRequests} / {stats.dailyLimit}
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-800 bg-[#0C1428] p-6 space-y-5"
      >
        <h2 className="font-display text-lg font-semibold text-white">Account Details</h2>

        {message && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-2.5 text-sm text-emerald-200">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-sm text-rose-200">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="prof-name" className="block text-xs font-medium text-slate-300">
            Full Name
          </label>
          <input
            id="prof-name"
            type="text"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 text-sm text-white focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-300">Preferred Language</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPrefLang('en')}
              className={`min-h-[44px] rounded-xl border text-sm font-medium cursor-pointer ${
                prefLang === 'en'
                  ? 'border-blue-500 bg-blue-600/20 text-white'
                  : 'border-slate-700 bg-slate-950/60 text-slate-400'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setPrefLang('bn')}
              className={`min-h-[44px] rounded-xl border text-sm font-medium cursor-pointer ${
                prefLang === 'bn'
                  ? 'border-blue-500 bg-blue-600/20 text-white'
                  : 'border-slate-700 bg-slate-950/60 text-slate-400'
              }`}
            >
              বাংলা
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
};

interface SettingsProps {
  user: UserProfile | null;
  language: LanguageCode;
  onToggleLanguage: (lang: LanguageCode) => void;
  selectedModel: string;
  onChangeModel: (model: string) => void;
  autoSpeak: boolean;
  onToggleAutoSpeak: (val: boolean) => void;
  publicStatus: PublicStatus | null;
  onNavigate: (page: PageId) => void;
  onLogout: () => void;
}

export const SettingsPage: React.FC<SettingsProps> = ({
  user,
  language,
  onToggleLanguage,
  selectedModel,
  onChangeModel,
  autoSpeak,
  onToggleAutoSpeak,
  publicStatus,
  onNavigate,
  onLogout,
}) => {
  const activeProviderInfo = publicStatus?.providers.find(
    (p) => p.id === (publicStatus?.activeProvider || 'gemini')
  );
  const models = activeProviderInfo?.models || [
    { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', description: 'Fast bilingual intelligence' },
    { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite', description: 'Ultra-low latency' },
  ];

  return (
    <div className="max-w-3xl w-full mx-auto p-4 sm:p-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">
          {language === 'bn' ? 'সেটিংস' : 'Settings'}
        </h1>
        <p className="text-sm text-slate-400">
          Customize language, AI model, voice behavior, and device installation.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0C1428] divide-y divide-slate-800/80">
        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-white">Interface Language</div>
            <div className="text-xs text-slate-400">Switch UI labels between English and বাংলা.</div>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => onToggleLanguage('en')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                language === 'en' ? 'bg-blue-600 text-white' : 'text-slate-400'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onToggleLanguage('bn')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                language === 'bn' ? 'bg-blue-600 text-white' : 'text-slate-400'
              }`}
            >
              বাংলা
            </button>
          </div>
        </div>

        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-white">Default AI Model</div>
            <div className="text-xs text-slate-400">Choose your preferred model for new conversations.</div>
          </div>
          <select
            value={selectedModel}
            onChange={(e) => onChangeModel(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-sm text-white focus:outline-none focus:border-blue-500 cursor-pointer"
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-white">Auto-Speak AI Replies</div>
            <div className="text-xs text-slate-400">Read finished replies aloud automatically using device TTS.</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoSpeak}
            onClick={() => onToggleAutoSpeak(!autoSpeak)}
            className={`w-12 h-7 rounded-full transition-colors p-1 cursor-pointer ${
              autoSpeak ? 'bg-blue-600' : 'bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                autoSpeak ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-white">Android / Mobile App</div>
            <div className="text-xs text-slate-400">Install NOVA AI as a standalone Progressive Web App.</div>
          </div>
          <PWAInstallButton variant="primary" />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Shield className="w-5 h-5 text-violet-400" />
          <div>
            <div className="text-sm font-semibold text-white">Administration & System Health</div>
            <div className="text-xs text-slate-400">Manage users, AI settings, or inspect server diagnostics.</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('server-status')}
            className="min-h-[42px] px-4 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
          >
            Server Status
          </button>
          <button
            type="button"
            onClick={() => onNavigate(user?.role === 'admin' ? 'admin-dashboard' : 'admin-login')}
            className="min-h-[42px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
          >
            {user?.role === 'admin' ? 'Admin Dashboard' : 'Admin Login'}
          </button>
        </div>
      </div>

      {user ? (
        <button
          type="button"
          onClick={onLogout}
          className="min-h-[46px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 hover:bg-rose-950/60 text-rose-200 text-sm font-semibold cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="min-h-[46px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          <span>Sign In</span>
        </button>
      )}
    </div>
  );
};
