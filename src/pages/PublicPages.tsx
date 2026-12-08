import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Globe,
  Mic,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { LanguageCode, PageId, PublicStatus, UserProfile } from '../types/app';
import { api, setAuthToken } from '../lib/api';
import { getCopy } from '../lib/i18n';
import { NovaLogo } from '../components/NovaLogo';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface SplashProps {
  language: LanguageCode;
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashProps> = ({ language, onComplete }) => {
  const t = getCopy(language);

  useEffect(() => {
    const timer = setTimeout(onComplete, 1600);
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className="min-h-dvh flex flex-col items-center justify-between bg-[#060B18] text-slate-100 p-6">
      <div />
      <div className="flex flex-col items-center text-center max-w-sm space-y-6">
        <div className="w-24 h-24 rounded-3xl overflow-hidden border border-slate-800 bg-[#0B1328] shadow-2xl">
          <img
            src="/src/assets/images/nova_emblem_mark_1796703344187.jpg"
            alt="NOVA AI emblem"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-4xl font-bold tracking-tight text-white">
            NOVA <span className="text-blue-400">AI</span>
          </h1>
          <p className="text-sm text-slate-400">{t.tagline}</p>
        </div>
        <div className="w-44 h-1 rounded-full bg-slate-800 overflow-hidden">
          <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-blue-500 to-violet-500 animate-pulse" />
        </div>
      </div>
      <button
        type="button"
        onClick={onComplete}
        className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
      >
        {t.enterNova}
      </button>
    </div>
  );
};

interface WelcomeProps {
  language: LanguageCode;
  onToggleLanguage: (lang: LanguageCode) => void;
  onNavigate: (page: PageId) => void;
  user: UserProfile | null;
  publicStatus: PublicStatus | null;
}

export const WelcomeScreen: React.FC<WelcomeProps> = ({
  language,
  onToggleLanguage,
  onNavigate,
  user,
  publicStatus,
}) => {
  const t = getCopy(language);

  return (
    <div className="min-h-dvh bg-[#060B18] text-slate-100 flex flex-col">
      {/* 3-zone top bar contract */}
      <header className="max-w-6xl w-full mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8 border-b border-slate-800/70">
        <button type="button" onClick={() => onNavigate('welcome')} className="cursor-pointer">
          <NovaLogo size="md" />
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.chat}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.about}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('server-status')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Status
          </button>
          <button
            type="button"
            onClick={() => onNavigate(user?.role === 'admin' ? 'admin-dashboard' : 'admin-login')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Admin
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate(user ? 'chat' : 'login')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user ? t.chat : t.signIn}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 lg:py-16 space-y-12">
        {/* Hero Split */}
        <section className="grid lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => onToggleLanguage('en')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    language === 'en' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => onToggleLanguage('bn')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    language === 'bn' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  বাংলা
                </button>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.15] text-balance">
                {t.welcomeHeroTitle}
              </h1>

              <p className="text-base text-slate-300 leading-relaxed max-w-xl">
                {t.welcomeHeroDesc}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('chat')}
                className="min-h-[48px] inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{t.startChatting}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {!user && (
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="min-h-[48px] inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-700 bg-slate-900/80 hover:bg-slate-800 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{t.createAccount}</span>
                </button>
              )}

              <PWAInstallButton variant="subtle" />
            </div>

            {publicStatus?.maintenanceMode && (
              <p className="text-xs text-amber-300 border border-amber-500/30 bg-amber-950/40 rounded-xl px-4 py-2.5">
                {publicStatus.maintenanceMessage}
              </p>
            )}
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-64 sm:h-80 lg:h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-800 bg-[#0C1428]">
              <img
                src="/src/assets/images/nova_welcome_backdrop_1796703342995.jpg"
                alt="NOVA AI dark glass architecture"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060B18]/90 via-[#060B18]/30 to-transparent flex flex-col justify-end p-6">
                <p className="text-xs font-medium text-blue-300">
                  {publicStatus?.activeModel || 'gemini-4-hydrogen'} · Bengali & English
                </p>
                <p className="mt-1 font-display text-lg font-semibold text-white">
                  {t.tagline}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section className="grid sm:grid-cols-3 gap-6 border-t border-slate-800/70 pt-10">
          <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-6 space-y-2.5">
            <Globe className="w-5 h-5 text-blue-400" />
            <h2 className="font-display text-base font-semibold text-white">
              {language === 'bn' ? 'বাংলা ও ইংরেজি এআই' : 'Bengali & English Fluency'}
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              {language === 'bn'
                ? 'প্রশ্ন, অনুবাদ, লেখালেখি এবং কোডিংয়ে বাংলা ও ইংরেজিতে নির্ভুল উত্তর পান।'
                : 'Converse, translate, draft documents, and debug code seamlessly across Bengali and English.'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-6 space-y-2.5">
            <Mic className="w-5 h-5 text-violet-400" />
            <h2 className="font-display text-base font-semibold text-white">
              {language === 'bn' ? 'ভয়েস অ্যাসিস্ট্যান্ট' : 'Hands-Free Voice Mode'}
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              {language === 'bn'
                ? 'মাইক্রোফোনে কথা বলে প্রশ্ন করুন এবং স্পিচের মাধ্যমে উত্তর শুনুন।'
                : 'Speak directly with speech-to-text capture and listen to spoken responses on mobile.'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-6 space-y-2.5">
            <Smartphone className="w-5 h-5 text-blue-400" />
            <h2 className="font-display text-base font-semibold text-white">
              {language === 'bn' ? 'অ্যান্ড্রয়েড PWA অ্যাপ' : 'Android PWA Ready'}
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              {language === 'bn'
                ? 'ব্রাউজার থেকেই আপনার ফোনের হোম স্ক্রিনে ইনস্টল করে দ্রুত ব্যবহার করুন।'
                : 'Install directly to your Android home screen for standalone app speed and thumb-zone ergonomics.'}
            </p>
          </div>
        </section>
      </main>
    </div>
  );
};

interface AuthPageProps {
  language: LanguageCode;
  onNavigate: (page: PageId) => void;
  onAuthSuccess: (user: UserProfile, token: string) => void;
  publicStatus: PublicStatus | null;
}

export const LoginPage: React.FC<AuthPageProps> = ({
  language,
  onNavigate,
  onAuthSuccess,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login({ email, password });
      setAuthToken(res.token);
      onAuthSuccess(res.user, res.token);
      onNavigate('chat');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#060B18] flex flex-col justify-center px-4 py-10">
      <div className="w-full max-w-md mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => onNavigate('welcome')} className="cursor-pointer">
            <NovaLogo size="md" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
          >
            Continue as guest
          </button>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-white">
              {language === 'bn' ? 'সাইন ইন করুন' : 'Sign in to NOVA AI'}
            </h1>
            <p className="text-sm text-slate-400">
              Access your personal conversations, profile, and settings.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-300">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-xs font-medium text-slate-300">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/80 pl-3.5 pr-11 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="text-blue-400 hover:text-blue-300 font-medium cursor-pointer"
            >
              Create an account
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin-login')}
              className="text-violet-400 hover:text-violet-300 font-medium cursor-pointer"
            >
              Admin Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC<AuthPageProps> = ({
  language,
  onNavigate,
  onAuthSuccess,
  publicStatus,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(language);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const registrationClosed = publicStatus && !publicStatus.allowRegistration;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.register({ fullName, email, password, preferredLanguage });
      setAuthToken(res.token);
      onAuthSuccess(res.user, res.token);
      onNavigate('chat');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#060B18] flex flex-col justify-center px-4 py-10">
      <div className="w-full max-w-md mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => onNavigate('welcome')} className="cursor-pointer">
            <NovaLogo size="md" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
          >
            Already have an account?
          </button>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-white">
              {language === 'bn' ? 'নতুন অ্যাকাউন্ট তৈরি করুন' : 'Create your NOVA AI account'}
            </h1>
            <p className="text-sm text-slate-400">
              Save chat history, sync preferences, and customize your assistant.
            </p>
          </div>

          {registrationClosed && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-sm text-amber-200">
              New registrations are currently paused by the administrator.
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="reg-name" className="block text-xs font-medium text-slate-300">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Arif Rahman"
                className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="block text-xs font-medium text-slate-300">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-password" className="block text-xs font-medium text-slate-300">
                Password (minimum 8 characters)
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-300">Preferred Language</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPreferredLanguage('en')}
                  className={`min-h-[44px] rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                    preferredLanguage === 'en'
                      ? 'border-blue-500 bg-blue-600/20 text-white'
                      : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:text-white'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setPreferredLanguage('bn')}
                  className={`min-h-[44px] rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                    preferredLanguage === 'bn'
                      ? 'border-blue-500 bg-blue-600/20 text-white'
                      : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:text-white'
                  }`}
                >
                  বাংলা (Bengali)
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || Boolean(registrationClosed)}
              className="w-full min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export const AboutPage: React.FC<{
  language: LanguageCode;
  onNavigate: (page: PageId) => void;
}> = ({ language, onNavigate }) => {
  return (
    <div className="max-w-4xl w-full mx-auto p-4 sm:p-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">About NOVA AI</h1>
          <p className="text-sm text-slate-400">
            {language === 'bn'
              ? 'আপনার বুদ্ধিমান বাংলা ও ইংরেজি এআই সহকারী প্ল্যাটফর্ম'
              : 'Your Intelligent AI Assistant for Bengali and English productivity'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('splash')}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
        >
          Replay Splash Screen
        </button>
      </div>

      <div className="grid sm:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-6 space-y-3">
          <ShieldCheck className="w-5 h-5 text-blue-400" />
          <h2 className="font-display text-lg font-semibold text-white">Security & Architecture</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            All AI provider keys stay strictly on the server. User accounts, conversation histories, and administrator policies are protected with hashed passwords, signed session tokens, rate limiting, and Supabase Row Level Security.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-6 space-y-3">
          <Smartphone className="w-5 h-5 text-violet-400" />
          <h2 className="font-display text-lg font-semibold text-white">Android PWA Installation</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Open NOVA AI in Chrome on Android and tap Install App (or Chrome Menu → Add to Home Screen) to run NOVA AI as a standalone mobile application with voice input and offline shell caching.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-6 space-y-3">
        <h2 className="font-display text-lg font-semibold text-white">Platform Ownership</h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          Operated by NOVA AI Administrator. Built with React, TypeScript, Tailwind CSS, Express / Cloudflare Workers, and multi-provider AI integration supporting Google Gemini, OpenAI, and Anthropic.
        </p>
      </div>
    </div>
  );
};
