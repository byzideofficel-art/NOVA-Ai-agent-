/**
 * NOVA AI — Cloudflare Workers Backend API
 * Connects to Supabase Auth + PostgREST and multi-provider AI APIs (Gemini / OpenAI / Anthropic).
 */

export interface Env {
  GEMINI_API_KEY?: string;
  OPENAI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  ALLOWED_ORIGINS?: string;
  AI_PROVIDER?: string;
  AI_DEFAULT_MODEL?: string;
}

interface VerifiedUser {
  id: string;
  email: string;
  fullName: string;
  preferredLanguage: 'en' | 'bn';
  blocked: boolean;
  isAdmin: boolean;
}

const rateMap = new Map<string, { count: number; resetAt: number }>();

function checkRate(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateMap.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= max) return false;
  bucket.count += 1;
  return true;
}

function getCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'X-Content-Type-Options': 'nosniff',
  };
  if (origin && allowed.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin';
  }
  return headers;
}

function jsonResponse(data: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...cors,
    },
  });
}

async function supabaseFetch(env: Env, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
}

async function verifySupabaseJwt(request: Request, env: Env): Promise<VerifiedUser | null> {
  const auth = request.headers.get('Authorization');
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();

  const userRes = await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`, {
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!userRes.ok) return null;
  const authUser = (await userRes.json()) as { id: string; email?: string };

  const profRes = await supabaseFetch(
    env,
    `profiles?id=eq.${encodeURIComponent(authUser.id)}&select=id,email,full_name,preferred_language,blocked`
  );
  const profiles = (await profRes.json()) as {
    id: string;
    email: string;
    full_name: string;
    preferred_language: 'en' | 'bn';
    blocked: boolean;
  }[];
  const profile = profiles[0];
  if (!profile) return null;

  const adminRes = await supabaseFetch(
    env,
    `admin_users?user_id=eq.${encodeURIComponent(authUser.id)}&select=user_id,role`
  );
  const admins = (await adminRes.json()) as { user_id: string }[];

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    preferredLanguage: profile.preferred_language,
    blocked: profile.blocked,
    isAdmin: admins.length > 0 && !profile.blocked,
  };
}

async function callGemini(
  env: Env,
  model: string,
  systemInstruction: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  message: string
): Promise<string> {
  if (!env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured in Cloudflare Worker secrets.');
  }
  const contents = [
    ...history.slice(-14).map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.content }],
    })),
    { role: 'user', parts: [{ text: message }] },
  ];
  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents,
      }),
    }
  );
  if (!resp.ok) {
    throw new Error(`Gemini upstream error (${resp.status})`);
  }
  const data = (await resp.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  return data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = getCorsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';

    // /api/health
    if (path === '/api/health' && request.method === 'GET') {
      const settingsRes = await supabaseFetch(env, 'app_settings?id=eq.1&select=*');
      const [settings] = (await settingsRes.json()) as Record<string, unknown>[];
      return jsonResponse(
        {
          status: settings?.maintenance_mode ? 'maintenance' : 'healthy',
          runtime: 'Cloudflare Workers',
          timestamp: new Date().toISOString(),
          ai: {
            activeProvider: settings?.active_provider || env.AI_PROVIDER || 'gemini',
            activeModel: settings?.active_model || env.AI_DEFAULT_MODEL || 'gemini-4-hydrogen',
            geminiConfigured: Boolean(env.GEMINI_API_KEY),
            openaiConfigured: Boolean(env.OPENAI_API_KEY),
            anthropicConfigured: Boolean(env.ANTHROPIC_API_KEY),
          },
        },
        200,
        cors
      );
    }

    // /api/auth/profile
    if (path === '/api/auth/profile') {
      const user = await verifySupabaseJwt(request, env);
      if (!user) return jsonResponse({ error: 'Authentication required' }, 401, cors);
      if (user.blocked) return jsonResponse({ error: 'Account is suspended' }, 403, cors);

      if (request.method === 'GET') {
        return jsonResponse({ user }, 200, cors);
      }
      if (request.method === 'PUT') {
        const body = (await request.json()) as { fullName?: string; preferredLanguage?: 'en' | 'bn' };
        await supabaseFetch(env, `profiles?id=eq.${encodeURIComponent(user.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            ...(body.fullName ? { full_name: body.fullName.trim().slice(0, 80) } : {}),
            ...(body.preferredLanguage === 'bn' || body.preferredLanguage === 'en'
              ? { preferred_language: body.preferredLanguage }
              : {}),
            last_active_at: new Date().toISOString(),
          }),
        });
        return jsonResponse({ ok: true }, 200, cors);
      }
    }

    // /api/chat
    if (path === '/api/chat' && request.method === 'POST') {
      if (!checkRate(`chat:${ip}`, 30, 60_000)) {
        return jsonResponse({ error: 'Rate limit exceeded' }, 429, cors);
      }
      const user = await verifySupabaseJwt(request, env);
      if (user?.blocked) return jsonResponse({ error: 'Account is suspended' }, 403, cors);

      const settingsRes = await supabaseFetch(env, 'app_settings?id=eq.1&select=*');
      const [settings] = (await settingsRes.json()) as {
        active_provider: string;
        active_model: string;
        system_instruction: string;
        maintenance_mode: boolean;
        maintenance_message: string;
        public_access: boolean;
      }[];

      if (settings?.maintenance_mode && !user?.isAdmin) {
        return jsonResponse({ error: settings.maintenance_message }, 503, cors);
      }
      if (!user && !settings?.public_access) {
        return jsonResponse({ error: 'Authentication required' }, 401, cors);
      }

      const body = (await request.json()) as {
        message?: string;
        model?: string;
        history?: { role: 'user' | 'assistant'; content: string }[];
      };
      const message = (body.message || '').trim().slice(0, 8000);
      if (!message) return jsonResponse({ error: 'Message cannot be empty' }, 400, cors);

      const started = Date.now();
      try {
        const model = body.model || settings?.active_model || 'gemini-4-hydrogen';
        const reply = await callGemini(
          env,
          model,
          settings?.system_instruction || 'You are NOVA AI.',
          body.history || [],
          message
        );
        await supabaseFetch(env, 'usage_logs', {
          method: 'POST',
          body: JSON.stringify({
            user_id: user?.id || null,
            actor_type: user ? (user.isAdmin ? 'admin' : 'user') : 'guest',
            action: 'chat',
            provider: settings?.active_provider || 'gemini',
            model,
            status: 'success',
            latency_ms: Date.now() - started,
          }),
        });
        return jsonResponse({ reply, model }, 200, cors);
      } catch (err) {
        return jsonResponse(
          { error: err instanceof Error ? err.message : 'AI provider error' },
          502,
          cors
        );
      }
    }

    // /api/admin/dashboard
    if (path === '/api/admin/dashboard' && request.method === 'GET') {
      const user = await verifySupabaseJwt(request, env);
      if (!user?.isAdmin) return jsonResponse({ error: 'Admin privileges required' }, 403, cors);
      const [profilesRes, logsRes, settingsRes] = await Promise.all([
        supabaseFetch(env, 'profiles?select=id,blocked,last_active_at'),
        supabaseFetch(env, 'usage_logs?select=*&order=created_at.desc&limit=25'),
        supabaseFetch(env, 'app_settings?id=eq.1&select=*'),
      ]);
      return jsonResponse(
        {
          profiles: await profilesRes.json(),
          recentLogs: await logsRes.json(),
          settings: ((await settingsRes.json()) as unknown[])[0],
        },
        200,
        cors
      );
    }

    // /api/admin/users
    if (path.startsWith('/api/admin/users')) {
      const user = await verifySupabaseJwt(request, env);
      if (!user?.isAdmin) return jsonResponse({ error: 'Admin privileges required' }, 403, cors);

      if (request.method === 'GET') {
        const res = await supabaseFetch(env, 'profiles?select=*&order=created_at.desc');
        return jsonResponse({ users: await res.json() }, 200, cors);
      }
      const targetId = path.split('/').pop() || '';
      if (request.method === 'PATCH' && targetId && targetId !== user.id) {
        const body = (await request.json()) as { blocked?: boolean };
        await supabaseFetch(env, `profiles?id=eq.${encodeURIComponent(targetId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ blocked: Boolean(body.blocked) }),
        });
        return jsonResponse({ ok: true }, 200, cors);
      }
      if (request.method === 'DELETE' && targetId && targetId !== user.id) {
        await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1/admin/users/${encodeURIComponent(targetId)}`, {
          method: 'DELETE',
          headers: {
            apikey: env.SUPABASE_SERVICE_ROLE_KEY,
            Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          },
        });
        return jsonResponse({ ok: true }, 200, cors);
      }
    }

    // /api/admin/settings
    if (path === '/api/admin/settings') {
      const user = await verifySupabaseJwt(request, env);
      if (!user?.isAdmin) return jsonResponse({ error: 'Admin privileges required' }, 403, cors);

      if (request.method === 'GET') {
        const res = await supabaseFetch(env, 'app_settings?id=eq.1&select=*');
        const [settings] = (await res.json()) as unknown[];
        return jsonResponse({ settings }, 200, cors);
      }
      if (request.method === 'PUT') {
        const body = (await request.json()) as Record<string, unknown>;
        await supabaseFetch(env, 'app_settings?id=eq.1', {
          method: 'PATCH',
          body: JSON.stringify({ ...body, updated_at: new Date().toISOString() }),
        });
        return jsonResponse({ ok: true }, 200, cors);
      }
    }

    return jsonResponse({ error: 'Not found' }, 404, cors);
  },
};
