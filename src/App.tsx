import { useCallback, useEffect, useState } from 'react';
import type { LanguageCode, PageId, PublicStatus, UserProfile } from './types/app';
import { api, setAuthToken } from './lib/api';
import { AppShell } from './components/AppShell';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  AboutPage,
  LoginPage,
  RegisterPage,
  SplashScreen,
  WelcomeScreen,
} from './pages/PublicPages';
import { ChatHistoryPage, MainChatPage } from './pages/ChatPages';
import { SettingsPage, UserProfilePage } from './pages/AccountPages';
import {
  AdminDashboardPage,
  AdminLoginPage,
  AIConfigurationPage,
  ServerStatusPage,
  UserManagementPage,
} from './pages/AdminPages';

export default function App() {
  const [page, setPage] = useState<PageId>('splash');
  const [language, setLanguage] = useState<LanguageCode>(() => {
    try {
      return localStorage.getItem('nova_ui_lang') === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nova_auto_speak') === 'true';
    } catch {
      return false;
    }
  });
  const [user, setUser] = useState<UserProfile | null>(null);
  const [publicStatus, setPublicStatus] = useState<PublicStatus | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>('gemini-4-hydrogen');

  const refreshPublicStatus = useCallback(async () => {
    try {
      const status = await api.getPublicStatus();
      setPublicStatus(status);
      if (status.activeModel) {
        setSelectedModel((prev) => prev || status.activeModel);
      }
    } catch {
      // Keep running with fallback defaults if offline
    }
  }, []);

  useEffect(() => {
    void refreshPublicStatus();
  }, [refreshPublicStatus]);

  const handleToggleLanguage = (lang: LanguageCode) => {
    setLanguage(lang);
    try {
      localStorage.setItem('nova_ui_lang', lang);
    } catch {
      // Ignore storage errors
    }
  };

  const handleToggleAutoSpeak = (val: boolean) => {
    setAutoSpeak(val);
    try {
      localStorage.setItem('nova_auto_speak', val ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  };

  const handleAuthSuccess = (authedUser: UserProfile, token: string) => {
    setAuthToken(token);
    setUser(authedUser);
    setLanguage(authedUser.preferredLanguage || 'en');
    setActiveConversationId(null);
  };

  const handleLogout = () => {
    void api.logout().catch(() => {});
    setAuthToken(null);
    setUser(null);
    setActiveConversationId(null);
    setPage('welcome');
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    setPage('chat');
  };

  const handleOpenConversation = (id: string) => {
    setActiveConversationId(id);
    setPage('chat');
  };

  const handleSplashComplete = useCallback(() => {
    setPage((prev) => (prev === 'splash' ? 'welcome' : prev));
  }, []);

  const renderPage = () => {
    if (page === 'splash') {
      return <SplashScreen language={language} onComplete={handleSplashComplete} />;
    }
    if (page === 'welcome') {
      return (
        <WelcomeScreen
          language={language}
          onToggleLanguage={handleToggleLanguage}
          onNavigate={setPage}
          user={user}
          publicStatus={publicStatus}
        />
      );
    }
    if (page === 'login') {
      return (
        <LoginPage
          language={language}
          onNavigate={setPage}
          onAuthSuccess={handleAuthSuccess}
          publicStatus={publicStatus}
        />
      );
    }
    if (page === 'register') {
      return (
        <RegisterPage
          language={language}
          onNavigate={setPage}
          onAuthSuccess={handleAuthSuccess}
          publicStatus={publicStatus}
        />
      );
    }
    if (page === 'admin-login') {
      return (
        <AdminLoginPage
          onNavigate={setPage}
          onAdminAuthenticated={handleAuthSuccess}
        />
      );
    }

    return (
      <AppShell
        activePage={page}
        onNavigate={setPage}
        onNewChat={handleNewChat}
        user={user}
        language={language}
        onToggleLanguage={handleToggleLanguage}
        onLogout={handleLogout}
      >
        {page === 'chat' && (
          <MainChatPage
            user={user}
            language={language}
            publicStatus={publicStatus}
            activeConversationId={activeConversationId}
            onConversationIdChange={setActiveConversationId}
            selectedModel={selectedModel}
            onChangeModel={setSelectedModel}
            autoSpeak={autoSpeak}
            onNavigate={setPage}
          />
        )}
        {page === 'history' && (
          <ChatHistoryPage
            user={user}
            language={language}
            onOpenConversation={handleOpenConversation}
            onNewChat={handleNewChat}
            onNavigate={setPage}
          />
        )}
        {page === 'profile' && (
          <UserProfilePage
            user={user}
            language={language}
            onUserUpdated={(updated) => {
              setUser(updated);
              handleToggleLanguage(updated.preferredLanguage);
            }}
            onNavigate={setPage}
          />
        )}
        {page === 'settings' && (
          <SettingsPage
            user={user}
            language={language}
            onToggleLanguage={handleToggleLanguage}
            selectedModel={selectedModel}
            onChangeModel={setSelectedModel}
            autoSpeak={autoSpeak}
            onToggleAutoSpeak={handleToggleAutoSpeak}
            publicStatus={publicStatus}
            onNavigate={setPage}
            onLogout={handleLogout}
          />
        )}
        {page === 'admin-dashboard' && (
          <AdminDashboardPage user={user} onNavigate={setPage} />
        )}
        {page === 'admin-users' && (
          <UserManagementPage user={user} onNavigate={setPage} />
        )}
        {page === 'admin-ai' && (
          <AIConfigurationPage
            user={user}
            onNavigate={setPage}
            onSettingsUpdated={() => void refreshPublicStatus()}
          />
        )}
        {page === 'server-status' && <ServerStatusPage />}
        {page === 'about' && <AboutPage language={language} onNavigate={setPage} />}
      </AppShell>
    );
  };

  return (
    <>
      {renderPage()}
      <OfflineIndicator />
    </>
  );
}
