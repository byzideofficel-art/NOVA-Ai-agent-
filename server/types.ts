export type LanguageCode = 'en' | 'bn';
export type UserRole = 'user' | 'admin';
export type AIProviderId = 'gemini' | 'openai' | 'anthropic';

export interface StoredUser {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  role: UserRole;
  preferredLanguage: LanguageCode;
  blocked: boolean;
  createdAt: string;
  lastActiveAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  preferredLanguage: LanguageCode;
  blocked: boolean;
  createdAt: string;
  lastActiveAt: string;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  language: LanguageCode | 'auto';
  model: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  model: string;
  createdAt: string;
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

export interface Announcement {
  id: string;
  title: string;
  content: string;
  level: 'info' | 'warning' | 'update';
  active: boolean;
  createdBy: string;
  createdAt: string;
}

export interface UsageLog {
  id: string;
  userId: string | null;
  actorType: 'user' | 'admin' | 'guest';
  action: string;
  provider: string;
  model: string;
  status: 'success' | 'error' | 'rate_limited';
  latencyMs: number;
  createdAt: string;
}

export interface NovaDatabase {
  users: StoredUser[];
  conversations: Conversation[];
  messages: ChatMessage[];
  settings: AppSettings;
  announcements: Announcement[];
  usageLogs: UsageLog[];
}
