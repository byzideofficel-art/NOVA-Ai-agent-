import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  Announcement,
  AppSettings,
  ChatMessage,
  Conversation,
  NovaDatabase,
  PublicUser,
  StoredUser,
  UsageLog,
} from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'nova-store.json');

const DEFAULT_SETTINGS: AppSettings = {
  activeProvider: 'gemini',
  activeModel: 'gemini-4-hydrogen',
  systemInstruction:
    'You are NOVA AI, an intelligent, helpful, accurate, and polite AI assistant. Respond naturally in the user language (Bengali or English). Format technical explanations with clear Markdown and fenced code blocks.',
  maxDailyRequestsPerUser: 100,
  maintenanceMode: false,
  maintenanceMessage: 'NOVA AI is undergoing scheduled maintenance. Please check back shortly.',
  publicAccess: true,
  allowRegistration: true,
  updatedAt: new Date().toISOString(),
};

function createInitialDb(): NovaDatabase {
  return {
    users: [],
    conversations: [],
    messages: [],
    settings: { ...DEFAULT_SETTINGS },
    announcements: [
      {
        id: crypto.randomUUID(),
        title: 'Welcome to NOVA AI',
        content: 'NOVA AI now supports real-time Bengali and English conversations with voice input and speech output.',
        level: 'update',
        active: true,
        createdBy: 'system',
        createdAt: new Date().toISOString(),
      },
    ],
    usageLogs: [],
  };
}

let dbCache: NovaDatabase | null = null;

function ensureLoaded(): NovaDatabase {
  if (dbCache) return dbCache;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<NovaDatabase>;
      dbCache = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
        announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
        usageLogs: Array.isArray(parsed.usageLogs) ? parsed.usageLogs : [],
      };
      return dbCache;
    } catch {
      dbCache = createInitialDb();
      persist();
      return dbCache;
    }
  }
  dbCache = createInitialDb();
  persist();
  return dbCache;
}

function persist(): void {
  if (!dbCache) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(dbCache, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    preferredLanguage: user.preferredLanguage,
    blocked: user.blocked,
    createdAt: user.createdAt,
    lastActiveAt: user.lastActiveAt,
  };
}

export const store = {
  getDb(): NovaDatabase {
    return ensureLoaded();
  },

  findUserByEmail(email: string): StoredUser | undefined {
    return ensureLoaded().users.find((u) => u.email === email.toLowerCase());
  },

  findUserById(id: string): StoredUser | undefined {
    return ensureLoaded().users.find((u) => u.id === id);
  },

  hasAdminUser(): boolean {
    return ensureLoaded().users.some((u) => u.role === 'admin');
  },

  createUser(user: StoredUser): StoredUser {
    const db = ensureLoaded();
    db.users.push(user);
    persist();
    return user;
  },

  updateUser(id: string, patch: Partial<StoredUser>): StoredUser | null {
    const db = ensureLoaded();
    const target = db.users.find((u) => u.id === id);
    if (!target) return null;
    Object.assign(target, patch);
    persist();
    return target;
  },

  deleteUser(id: string): boolean {
    const db = ensureLoaded();
    const idx = db.users.findIndex((u) => u.id === id);
    if (idx === -1) return false;
    db.users.splice(idx, 1);
    db.conversations = db.conversations.filter((c) => c.userId !== id);
    db.messages = db.messages.filter((m) => m.userId !== id);
    persist();
    return true;
  },

  listUsers(): PublicUser[] {
    return ensureLoaded().users.map(toPublicUser);
  },

  listConversations(userId: string): Conversation[] {
    return ensureLoaded()
      .conversations.filter((c) => c.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  getConversation(id: string): Conversation | undefined {
    return ensureLoaded().conversations.find((c) => c.id === id);
  },

  createConversation(conv: Conversation): Conversation {
    const db = ensureLoaded();
    db.conversations.push(conv);
    persist();
    return conv;
  },

  updateConversation(id: string, patch: Partial<Conversation>): Conversation | null {
    const db = ensureLoaded();
    const conv = db.conversations.find((c) => c.id === id);
    if (!conv) return null;
    Object.assign(conv, patch);
    persist();
    return conv;
  },

  deleteConversation(id: string): boolean {
    const db = ensureLoaded();
    const idx = db.conversations.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    db.conversations.splice(idx, 1);
    db.messages = db.messages.filter((m) => m.conversationId !== id);
    persist();
    return true;
  },

  listMessages(conversationId: string): ChatMessage[] {
    return ensureLoaded()
      .messages.filter((m) => m.conversationId === conversationId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  addMessage(msg: ChatMessage): ChatMessage {
    const db = ensureLoaded();
    db.messages.push(msg);
    persist();
    return msg;
  },

  deleteMessage(id: string): boolean {
    const db = ensureLoaded();
    const idx = db.messages.findIndex((m) => m.id === id);
    if (idx === -1) return false;
    db.messages.splice(idx, 1);
    persist();
    return true;
  },

  getSettings(): AppSettings {
    return { ...ensureLoaded().settings };
  },

  updateSettings(patch: Partial<AppSettings>): AppSettings {
    const db = ensureLoaded();
    db.settings = {
      ...db.settings,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    persist();
    return { ...db.settings };
  },

  listAnnouncements(activeOnly = false): Announcement[] {
    const items = ensureLoaded().announcements;
    const filtered = activeOnly ? items.filter((a) => a.active) : items;
    return [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  addAnnouncement(item: Announcement): Announcement {
    const db = ensureLoaded();
    db.announcements.unshift(item);
    persist();
    return item;
  },

  updateAnnouncement(id: string, patch: Partial<Announcement>): Announcement | null {
    const db = ensureLoaded();
    const found = db.announcements.find((a) => a.id === id);
    if (!found) return null;
    Object.assign(found, patch);
    persist();
    return found;
  },

  deleteAnnouncement(id: string): boolean {
    const db = ensureLoaded();
    const idx = db.announcements.findIndex((a) => a.id === id);
    if (idx === -1) return false;
    db.announcements.splice(idx, 1);
    persist();
    return true;
  },

  addUsageLog(log: UsageLog): void {
    const db = ensureLoaded();
    db.usageLogs.unshift(log);
    if (db.usageLogs.length > 500) {
      db.usageLogs.length = 500;
    }
    persist();
  },

  countUserDailyRequests(userId: string): number {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    return ensureLoaded().usageLogs.filter(
      (l) => l.userId === userId && l.action === 'chat' && l.createdAt.startsWith(todayPrefix)
    ).length;
  },
};
