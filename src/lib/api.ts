import type {
  AdminDashboardData,
  AdminUserRow,
  AppSettings,
  ChatLanguageMode,
  ChatMessage,
  ConversationSummary,
  HealthData,
  LanguageCode,
  ProviderInfo,
  PublicStatus,
  UserProfile,
  UserStats,
} from '../types/app';

let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (memoryAuthToken) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }

  const res = await fetch(path, {
    ...init,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = (data as { error?: string }).error || `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const api = {
  getPublicStatus(): Promise<PublicStatus> {
    return apiRequest<PublicStatus>('/api/public/status');
  },

  getHealth(): Promise<HealthData> {
    return apiRequest<HealthData>('/api/health');
  },

  register(payload: {
    fullName: string;
    email: string;
    password: string;
    preferredLanguage: LanguageCode;
  }): Promise<{ token: string; user: UserProfile }> {
    return apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<{ token: string; user: UserProfile }> {
    return apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout(): Promise<{ ok: boolean }> {
    return apiRequest('/api/auth/logout', { method: 'POST' });
  },

  getProfile(): Promise<{ user: UserProfile; stats: UserStats }> {
    return apiRequest('/api/auth/profile');
  },

  updateProfile(payload: { fullName?: string; preferredLanguage?: LanguageCode }): Promise<{ user: UserProfile }> {
    return apiRequest('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  listConversations(): Promise<{ conversations: ConversationSummary[] }> {
    return apiRequest('/api/conversations');
  },

  getConversation(id: string): Promise<{ conversation: ConversationSummary; messages: ChatMessage[] }> {
    return apiRequest(`/api/conversations/${encodeURIComponent(id)}`);
  },

  deleteConversation(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/conversations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async streamChat(
    payload: {
      message: string;
      conversationId?: string;
      language: ChatLanguageMode;
      model?: string;
      history?: { role: 'user' | 'assistant'; content: string }[];
      regenerate?: boolean;
    },
    handlers: {
      onMeta?: (meta: { conversationId?: string; model?: string }) => void;
      onChunk: (delta: string) => void;
      onDone: (info: { conversationId?: string; messageId?: string; model?: string }) => void;
    }
  ): Promise<void> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (memoryAuthToken) {
      headers.Authorization = `Bearer ${memoryAuthToken}`;
    }

    const res = await fetch('/api/chat', {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...payload, stream: true }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error((errData as { error?: string }).error || `Chat request failed (${res.status})`);
    }

    if (!res.body) {
      throw new Error('Streaming response body unavailable.');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() || '';

      for (const block of blocks) {
        const lines = block.split('\n');
        let eventName = 'message';
        let dataStr = '';
        for (const line of lines) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
        }
        if (!dataStr) continue;
        const parsed = JSON.parse(dataStr) as Record<string, unknown>;
        if (eventName === 'meta') {
          handlers.onMeta?.(parsed as { conversationId?: string; model?: string });
        } else if (eventName === 'chunk') {
          handlers.onChunk(String(parsed.text || ''));
        } else if (eventName === 'error') {
          throw new Error(String(parsed.error || 'AI provider error'));
        } else if (eventName === 'done') {
          handlers.onDone(parsed as { conversationId?: string; messageId?: string; model?: string });
        }
      }
    }
  },

  // Admin endpoints
  getAdminBootstrapStatus(): Promise<{ hasAdmin: boolean; envPasscodeConfigured: boolean }> {
    return apiRequest('/api/admin/bootstrap-status');
  },

  claimAdmin(payload: {
    fullName: string;
    email: string;
    password: string;
  }): Promise<{ token: string; user: UserProfile }> {
    return apiRequest('/api/admin/claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  adminLogin(payload: { email: string; password: string }): Promise<{ token: string; user: UserProfile }> {
    return apiRequest('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAdminDashboard(): Promise<AdminDashboardData> {
    return apiRequest('/api/admin/dashboard');
  },

  getAdminUsers(): Promise<{ users: AdminUserRow[] }> {
    return apiRequest('/api/admin/users');
  },

  setUserBlocked(id: string, blocked: boolean): Promise<{ user: UserProfile }> {
    return apiRequest(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ blocked }),
    });
  },

  deleteUser(id: string): Promise<{ ok: boolean }> {
    return apiRequest(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getAdminSettings(): Promise<{ settings: AppSettings; providers: ProviderInfo[] }> {
    return apiRequest('/api/admin/settings');
  },

  updateAdminSettings(patch: Partial<AppSettings>): Promise<{ settings: AppSettings }> {
    return apiRequest('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  createAnnouncement(payload: { title: string; content: string; level: 'info' | 'warning' | 'update' }) {
    return apiRequest('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  toggleAnnouncement(id: string, active: boolean) {
    return apiRequest(`/api/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    });
  },

  deleteAnnouncement(id: string) {
    return apiRequest(`/api/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
