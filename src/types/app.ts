export type PageId =
  | 'splash'
  | 'welcome'
  | 'login'
  | 'register'
  | 'chat'
  | 'history'
  | 'profile'
  | 'settings'
  | 'admin-login'
  | 'admin-dashboard'
  | 'admin-users'
  | 'admin-ai'
  | 'server-status'
  | 'about';

export type LanguageCode = 'en' | 'bn';
export type ChatLanguageMode = 'auto' | 'en' | 'bn';
export type AIProviderId = 'gemini' | 'openai' | 'anthropic';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: 'user' | 'admin';
  preferredLanguage: LanguageCode;
  blocked: boolean;
  createdAt: string;
  lastActiveAt: string;
}

export interface UserStats {
  conversationCount: number;
  messageCount: number;
  dailyRequests: number;
  dailyLimit: number;
}

export interface ConversationSummary {
  id: string;
  userId: string;
  title: string;
  language: ChatLanguageMode;
  model: string;
  createdAt: string;
  updatedAt: string;
  messageCount?: number;
  preview?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  createdAt: string;
}

export interface ProviderInfo {
  id: AIProviderId;
  label: string;
  configured: boolean;
  models: { id: string; label: string; description: string }[];
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  level: 'info' | 'warning' | 'update';
  active: boolean;
  createdBy: string;
  createdAt: string;
}

export interface PublicStatus {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  publicAccess: boolean;
  allowRegistration: boolean;
  activeProvider: AIProviderId;
  activeModel: string;
  providers: ProviderInfo[];
  announcements: Announcement[];
  adminBootstrap: {
    hasAdmin: boolean;
    envPasscodeConfigured: boolean;
  };
}

export interface AppSettings {
  activeProvider: AIProviderId;
  activeModel: string;
  systemInstruction: string;
  maxDailyRequestsPerUser: number;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  publicAccess: boolean;
  allowRegistration: boolean;
  updatedAt: string;
}

export interface AdminDashboardData {
  metrics: {
    totalUsers: number;
    activeUsers: number;
    blockedUsers: number;
    totalConversations: number;
    totalMessages: number;
    requestsToday: number;
    errorCount: number;
  };
  settings: AppSettings;
  announcements: Announcement[];
  recentLogs: {
    id: string;
    userId: string | null;
    actorType: 'user' | 'admin' | 'guest';
    action: string;
    provider: string;
    model: string;
    status: 'success' | 'error' | 'rate_limited';
    latencyMs: number;
    createdAt: string;
  }[];
}

export interface AdminUserRow extends UserProfile {
  conversations: number;
  messages: number;
}

export interface HealthData {
  status: 'healthy' | 'maintenance';
  service: string;
  runtime: string;
  uptimeSeconds: number;
  timestamp: string;
  database: {
    adapter: string;
    connected: boolean;
  };
  ai: {
    activeProvider: AIProviderId;
    activeModel: string;
    activeProviderConfigured: boolean;
    providers: { id: string; label: string; configured: boolean }[];
  };
  flags: {
    maintenanceMode: boolean;
    publicAccess: boolean;
    allowRegistration: boolean;
  };
}
