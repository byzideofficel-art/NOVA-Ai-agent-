import React, { useState } from 'react';
import {
  Activity,
  History,
  Info,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  Shield,
  Sliders,
  User,
  Users,
  X,
} from 'lucide-react';
import type { LanguageCode, PageId, UserProfile } from '../types/app';
import { getCopy } from '../lib/i18n';
import { NovaLogo } from './NovaLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onNewChat: () => void;
  user: UserProfile | null;
  language: LanguageCode;
  onToggleLanguage: (lang: LanguageCode) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activePage,
  onNavigate,
  onNewChat,
  user,
  language,
  onToggleLanguage,
  onLogout,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const t = getCopy(language);

  const navigateAndClose = (page: PageId) => {
    setDrawerOpen(false);
    onNavigate(page);
  };

  const mainNav: { id: PageId; label: string; icon: React.ReactNode }[] = [
    { id: 'chat', label: t.chat, icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'history', label: t.history, icon: <History className="w-4 h-4" /> },
    { id: 'profile', label: t.profile, icon: <User className="w-4 h-4" /> },
    { id: 'settings', label: t.settings, icon: <Settings className="w-4 h-4" /> },
    { id: 'about', label: t.about, icon: <Info className="w-4 h-4" /> },
  ];

  const adminNav: { id: PageId; label: string; icon: React.ReactNode }[] = [
    { id: 'admin-dashboard', label: 'Dashboard', icon: <Shield className="w-4 h-4" /> },
    { id: 'admin-users', label: 'Users', icon: <Users className="w-4 h-4" /> },
    { id: 'admin-ai', label: 'AI Config', icon: <Sliders className="w-4 h-4" /> },
    { id: 'server-status', label: 'Server Status', icon: <Activity className="w-4 h-4" /> },
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#091022] border-r border-slate-800/80">
      <div className="p-4 flex items-center justify-between border-b border-slate-800/70">
        <button
          type="button"
          onClick={() => navigateAndClose('welcome')}
          className="text-left cursor-pointer"
        >
          <NovaLogo size="md" />
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 space-y-3">
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            onNewChat();
          }}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t.newChat}</span>
        </button>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
          <button
            type="button"
            onClick={() => onToggleLanguage('en')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              language === 'en' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onToggleLanguage('bn')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              language === 'bn' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            বাংলা
          </button>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 space-y-1">
        <div className="px-3 py-1.5 text-xs font-medium text-slate-500">Workspace</div>
        {mainNav.map((item) => {
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateAndClose(item.id)}
              className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-blue-600/15 text-blue-300 border border-blue-500/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900/80 border border-transparent'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}

        <div className="pt-4 px-3 py-1.5 text-xs font-medium text-slate-500">Administration</div>
        {user?.role === 'admin' ? (
          adminNav.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateAndClose(item.id)}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-violet-600/15 text-violet-300 border border-violet-500/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900/80 border border-transparent'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })
        ) : (
          <>
            <button
              type="button"
              onClick={() => navigateAndClose('admin-login')}
              className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activePage === 'admin-login'
                  ? 'bg-violet-600/15 text-violet-300 border border-violet-500/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900/80 border border-transparent'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>{t.adminLogin}</span>
            </button>
            <button
              type="button"
              onClick={() => navigateAndClose('server-status')}
              className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activePage === 'server-status'
                  ? 'bg-blue-600/15 text-blue-300 border border-blue-500/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900/80 border border-transparent'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Server Status</span>
            </button>
          </>
        )}
      </nav>

      <div className="p-3 border-t border-slate-800/80 space-y-2">
        <PWAInstallButton />
        {user ? (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-800">
            <div className="min-w-0">
              <div className="text-sm font-medium text-white truncate">{user.fullName}</div>
              <div className="text-xs text-slate-400 truncate">
                {user.role === 'admin' ? 'Administrator' : user.email}
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title={t.logout}
              aria-label={t.logout}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-300 hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => navigateAndClose('login')}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-sm font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogIn className="w-4 h-4 text-blue-400" />
            <span>{t.signIn}</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh flex bg-[#060B18] text-slate-100">
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 h-dvh sticky top-0">
        <SidebarContent />
      </aside>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-dvh">
        {/* Mobile top header bar (compact 56px) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-3 flex items-center justify-between gap-3 border-b border-slate-800/80 bg-[#060B18]/90 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-slate-900 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="cursor-pointer"
          >
            <NovaLogo size="sm" />
          </button>

          <button
            type="button"
            onClick={onNewChat}
            aria-label={t.newChat}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-300 hover:bg-blue-600/30 cursor-pointer"
          >
            <Plus className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 flex flex-col min-w-0">{children}</main>

        {/* Mobile bottom navigation bar shown on non-chat pages so chat composer owns thumb zone */}
        {activePage !== 'chat' && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden sticky bottom-0 z-30 grid grid-cols-4 items-center border-t border-slate-800/80 bg-[#080F22]/95 backdrop-blur-md pb-safe"
          >
            {[
              { id: 'chat' as PageId, label: t.chat, icon: <MessageSquare className="w-5 h-5" /> },
              { id: 'history' as PageId, label: t.history, icon: <History className="w-5 h-5" /> },
              { id: 'profile' as PageId, label: t.profile, icon: <User className="w-5 h-5" /> },
              { id: 'settings' as PageId, label: t.settings, icon: <Settings className="w-5 h-5" /> },
            ].map((tab) => {
              const active = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onNavigate(tab.id)}
                  className={`min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    active ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
};
