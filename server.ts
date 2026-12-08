import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import {
  checkRateLimit,
  corsMiddleware,
  hashPassword,
  revokeToken,
  sanitizeText,
  signSessionToken,
  validateEmail,
  validatePassword,
  verifyPassword,
  verifySessionToken,
  verifyTimingSafeString,
} from './server/security.ts';
import { store, toPublicUser } from './server/store.ts';
import { getProviderStatuses, ProviderError, streamAIReply } from './server/aiService.ts';
import type { AIProviderId, LanguageCode, StoredUser } from './server/types.ts';

interface AuthedRequest extends Request {
  authUser?: StoredUser;
  authJti?: string;
}

const SERVER_STARTED_AT = Date.now();

function getClientIp(req: Request): string {
  const fwd = req.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.ip || 'unknown';
}

function extractBearer(req: Request): string | null {
  const header = req.get('authorization');
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

function attachOptionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const user = store.findUserById(payload.sub);
      if (user && !user.blocked) {
        req.authUser = user;
        req.authJti = payload.jti;
      }
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const user = store.findUserById(payload.sub);
  if (!user) {
    res.status(401).json({ error: 'Account no longer exists.' });
    return;
  }
  if (user.blocked) {
    res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
    return;
  }
  req.authUser = user;
  req.authJti = payload.jti;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    next();
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use(corsMiddleware);

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Privacy-safe request logging for /api routes
  app.use('/api', (req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      console.log(`[API] ${req.method} ${req.path} -> ${res.statusCode} (${duration}ms)`);
    });
    next();
  });

  // 1. Health endpoint
  app.get('/api/health', (_req, res) => {
    const settings = store.getSettings();
    const providers = getProviderStatuses();
    const active = providers.find((p) => p.id === settings.activeProvider);
    res.json({
      status: settings.maintenanceMode ? 'maintenance' : 'healthy',
      service: 'NOVA AI API',
      runtime: `Node.js ${process.version}`,
      uptimeSeconds: Math.floor((Date.now() - SERVER_STARTED_AT) / 1000),
      timestamp: new Date().toISOString(),
      database: {
        adapter: process.env.SUPABASE_URL ? 'supabase-configured' : 'local-persistent-store',
        connected: true,
      },
      ai: {
        activeProvider: settings.activeProvider,
        activeModel: settings.activeModel,
        activeProviderConfigured: Boolean(active?.configured),
        providers: providers.map((p) => ({
          id: p.id,
          label: p.label,
          configured: p.configured,
        })),
      },
      flags: {
        maintenanceMode: settings.maintenanceMode,
        publicAccess: settings.publicAccess,
        allowRegistration: settings.allowRegistration,
      },
    });
  });

  // 2. Public status & announcements
  app.get('/api/public/status', (_req, res) => {
    const settings = store.getSettings();
    const providers = getProviderStatuses();
    res.json({
      maintenanceMode: settings.maintenanceMode,
      maintenanceMessage: settings.maintenanceMessage,
      publicAccess: settings.publicAccess,
      allowRegistration: settings.allowRegistration,
      activeProvider: settings.activeProvider,
      activeModel: settings.activeModel,
      providers,
      announcements: store.listAnnouncements(true),
      adminBootstrap: {
        hasAdmin: store.hasAdminUser(),
        envPasscodeConfigured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
      },
    });
  });

  // 3. Auth: Register
  app.post('/api/auth/register', (req, res) => {
    const rl = checkRateLimit(`register:${getClientIp(req)}`, 15, 60_000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many registration attempts. Please try again shortly.' });
      return;
    }

    const settings = store.getSettings();
    if (!settings.allowRegistration) {
      res.status(403).json({ error: 'New user registration is currently disabled by the administrator.' });
      return;
    }

    const email = validateEmail(req.body?.email);
    const password = validatePassword(req.body?.password);
    const fullName = sanitizeText(req.body?.fullName, 80);
    const preferredLanguage: LanguageCode = req.body?.preferredLanguage === 'bn' ? 'bn' : 'en';

    if (!email) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (!password) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    if (fullName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (store.findUserByEmail(email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const user: StoredUser = {
      id: crypto.randomUUID(),
      email,
      fullName,
      passwordHash: hashPassword(password),
      role: 'user',
      preferredLanguage,
      blocked: false,
      createdAt: now,
      lastActiveAt: now,
    };
    store.createUser(user);
    const token = signSessionToken(user.id, user.email, user.role);
    res.status(201).json({ token, user: toPublicUser(user) });
  });

  // 4. Auth: Login
  app.post('/api/auth/login', (req, res) => {
    const rl = checkRateLimit(`login:${getClientIp(req)}`, 20, 60_000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a minute.' });
      return;
    }

    const email = validateEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = store.findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (user.blocked) {
      res.status(403).json({ error: 'This account has been blocked by an administrator.' });
      return;
    }

    store.updateUser(user.id, { lastActiveAt: new Date().toISOString() });
    const token = signSessionToken(user.id, user.email, user.role);
    res.json({ token, user: toPublicUser(user) });
  });

  // 5. Auth: Profile & Logout
  app.get('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const db = store.getDb();
    const conversationCount = db.conversations.filter((c) => c.userId === user.id).length;
    const messageCount = db.messages.filter((m) => m.userId === user.id && m.role === 'user').length;
    const dailyRequests = store.countUserDailyRequests(user.id);
    const settings = store.getSettings();
    res.json({
      user: toPublicUser(user),
      stats: {
        conversationCount,
        messageCount,
        dailyRequests,
        dailyLimit: settings.maxDailyRequestsPerUser,
      },
    });
  });

  app.put('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const fullName = sanitizeText(req.body?.fullName, 80);
    const preferredLanguage: LanguageCode =
      req.body?.preferredLanguage === 'bn' ? 'bn' : req.body?.preferredLanguage === 'en' ? 'en' : user.preferredLanguage;

    if (fullName && fullName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }

    const updated = store.updateUser(user.id, {
      ...(fullName ? { fullName } : {}),
      preferredLanguage,
      lastActiveAt: new Date().toISOString(),
    });
    res.json({ user: toPublicUser(updated!) });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.authJti) revokeToken(req.authJti);
    res.json({ ok: true });
  });

  // 6. Conversations CRUD (strictly user-scoped)
  app.get('/api/conversations', requireAuth, (req: AuthedRequest, res) => {
    const list = store.listConversations(req.authUser!.id).map((conv) => {
      const msgs = store.listMessages(conv.id);
      const last = msgs[msgs.length - 1];
      return {
        ...conv,
        messageCount: msgs.length,
        preview: last ? last.content.slice(0, 120) : '',
      };
    });
    res.json({ conversations: list });
  });

  app.post('/api/conversations', requireAuth, (req: AuthedRequest, res) => {
    const title = sanitizeText(req.body?.title, 100) || 'New Conversation';
    const language =
      req.body?.language === 'bn' || req.body?.language === 'en' ? req.body.language : 'auto';
    const settings = store.getSettings();
    const now = new Date().toISOString();
    const conv = store.createConversation({
      id: crypto.randomUUID(),
      userId: req.authUser!.id,
      title,
      language,
      model: sanitizeText(req.body?.model, 64) || settings.activeModel,
      createdAt: now,
      updatedAt: now,
    });
    res.status(201).json({ conversation: conv });
  });

  app.get('/api/conversations/:id', requireAuth, (req: AuthedRequest, res) => {
    const conv = store.getConversation(String(req.params.id));
    if (!conv || conv.userId !== req.authUser!.id) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    const messages = store.listMessages(conv.id);
    res.json({ conversation: conv, messages });
  });

  app.delete('/api/conversations/:id', requireAuth, (req: AuthedRequest, res) => {
    const conv = store.getConversation(String(req.params.id));
    if (!conv || conv.userId !== req.authUser!.id) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    store.deleteConversation(conv.id);
    res.json({ ok: true });
  });

  // 7. Chat Endpoint (streaming SSE or JSON, supports authenticated & public guest when enabled)
  app.post('/api/chat', attachOptionalAuth, async (req: AuthedRequest, res) => {
    const start = Date.now();
    const settings = store.getSettings();
    const user = req.authUser;

    if (settings.maintenanceMode && user?.role !== 'admin') {
      res.status(503).json({ error: settings.maintenanceMessage });
      return;
    }

    if (!user && !settings.publicAccess) {
      res.status(401).json({ error: 'Public guest access is disabled. Please sign in to use NOVA AI.' });
      return;
    }

    const rateKey = user ? `chat:user:${user.id}` : `chat:ip:${getClientIp(req)}`;
    const rl = checkRateLimit(rateKey, 30, 60_000);
    if (!rl.allowed) {
      store.addUsageLog({
        id: crypto.randomUUID(),
        userId: user?.id ?? null,
        actorType: user ? user.role : 'guest',
        action: 'chat',
        provider: settings.activeProvider,
        model: settings.activeModel,
        status: 'rate_limited',
        latencyMs: Date.now() - start,
        createdAt: new Date().toISOString(),
      });
      res.status(429).json({ error: 'Rate limit reached. Please wait a few seconds before sending another message.' });
      return;
    }

    if (user && user.role !== 'admin') {
      const dailyCount = store.countUserDailyRequests(user.id);
      if (dailyCount >= settings.maxDailyRequestsPerUser) {
        res.status(429).json({
          error: `Daily limit of ${settings.maxDailyRequestsPerUser} AI requests reached. Please try again tomorrow.`,
        });
        return;
      }
    }

    const message = sanitizeText(req.body?.message, 8000);
    if (!message) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const language: LanguageCode | 'auto' =
      req.body?.language === 'bn' || req.body?.language === 'en' ? req.body.language : 'auto';
    const requestedModel = sanitizeText(req.body?.model, 64) || settings.activeModel;
    const provider = settings.activeProvider;
    const wantStream = req.body?.stream !== false;
    const regenerate = Boolean(req.body?.regenerate);

    let conversationId = typeof req.body?.conversationId === 'string' ? req.body.conversationId : '';
    let historyTurns: { role: 'user' | 'assistant'; content: string }[] = [];

    if (user) {
      if (conversationId) {
        const existing = store.getConversation(conversationId);
        if (!existing || existing.userId !== user.id) {
          res.status(404).json({ error: 'Conversation not found.' });
          return;
        }
        const existingMsgs = store.listMessages(conversationId);
        if (regenerate && existingMsgs.length > 0 && existingMsgs[existingMsgs.length - 1].role === 'assistant') {
          const lastAssistant = existingMsgs.pop()!;
          store.deleteMessage(lastAssistant.id);
        }
        historyTurns = existingMsgs.map((m) => ({ role: m.role, content: m.content }));
      } else {
        const now = new Date().toISOString();
        const title = message.replace(/\s+/g, ' ').slice(0, 52) + (message.length > 52 ? '…' : '');
        const conv = store.createConversation({
          id: crypto.randomUUID(),
          userId: user.id,
          title,
          language,
          model: requestedModel,
          createdAt: now,
          updatedAt: now,
        });
        conversationId = conv.id;
      }

      if (!regenerate) {
        store.addMessage({
          id: crypto.randomUUID(),
          conversationId,
          userId: user.id,
          role: 'user',
          content: message,
          model: requestedModel,
          createdAt: new Date().toISOString(),
        });
      }
      store.updateUser(user.id, { lastActiveAt: new Date().toISOString() });
    } else if (Array.isArray(req.body?.history)) {
      historyTurns = req.body.history
        .slice(-12)
        .filter(
          (item: unknown): item is { role: 'user' | 'assistant'; content: string } =>
            typeof item === 'object' &&
            item !== null &&
            ((item as { role?: string }).role === 'user' || (item as { role?: string }).role === 'assistant') &&
            typeof (item as { content?: string }).content === 'string'
        )
        .map((item: { role: 'user' | 'assistant'; content: string }) => ({
          role: item.role,
          content: item.content.slice(0, 6000),
        }));
    }

    if (wantStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const sendEvent = (event: string, data: unknown) => {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      if (conversationId) {
        sendEvent('meta', { conversationId, model: requestedModel, provider });
      }

      let fullReply = '';
      try {
        for await (const delta of streamAIReply({
          provider,
          model: requestedModel,
          systemInstruction: settings.systemInstruction,
          language,
          history: historyTurns,
          message,
        })) {
          fullReply += delta;
          sendEvent('chunk', { text: delta });
        }

        if (!fullReply.trim()) {
          throw new ProviderError('AI provider returned an empty response.', 502, 'EMPTY_RESPONSE');
        }

        let assistantMessageId: string = crypto.randomUUID();
        if (user && conversationId) {
          const saved = store.addMessage({
            id: assistantMessageId,
            conversationId,
            userId: user.id,
            role: 'assistant',
            content: fullReply,
            model: requestedModel,
            createdAt: new Date().toISOString(),
          });
          assistantMessageId = saved.id;
          store.updateConversation(conversationId, { updatedAt: new Date().toISOString(), model: requestedModel });
        }

        store.addUsageLog({
          id: crypto.randomUUID(),
          userId: user?.id ?? null,
          actorType: user ? user.role : 'guest',
          action: 'chat',
          provider,
          model: requestedModel,
          status: 'success',
          latencyMs: Date.now() - start,
          createdAt: new Date().toISOString(),
        });

        sendEvent('done', { conversationId, messageId: assistantMessageId, model: requestedModel });
        res.end();
      } catch (err) {
        const mapped = err instanceof ProviderError ? err : new ProviderError('AI generation failed.', 500);
        store.addUsageLog({
          id: crypto.randomUUID(),
          userId: user?.id ?? null,
          actorType: user ? user.role : 'guest',
          action: 'chat',
          provider,
          model: requestedModel,
          status: 'error',
          latencyMs: Date.now() - start,
          createdAt: new Date().toISOString(),
        });
        sendEvent('error', { error: mapped.message, code: mapped.code });
        res.end();
      }
      return;
    }

    // Non-streaming JSON mode
    try {
      let fullReply = '';
      for await (const delta of streamAIReply({
        provider,
        model: requestedModel,
        systemInstruction: settings.systemInstruction,
        language,
        history: historyTurns,
        message,
      })) {
        fullReply += delta;
      }
      let assistantMessageId: string = crypto.randomUUID();
      if (user && conversationId) {
        const saved = store.addMessage({
          id: assistantMessageId,
          conversationId,
          userId: user.id,
          role: 'assistant',
          content: fullReply,
          model: requestedModel,
          createdAt: new Date().toISOString(),
        });
        assistantMessageId = saved.id;
        store.updateConversation(conversationId, { updatedAt: new Date().toISOString(), model: requestedModel });
      }
      store.addUsageLog({
        id: crypto.randomUUID(),
        userId: user?.id ?? null,
        actorType: user ? user.role : 'guest',
        action: 'chat',
        provider,
        model: requestedModel,
        status: 'success',
        latencyMs: Date.now() - start,
        createdAt: new Date().toISOString(),
      });
      res.json({ reply: fullReply, conversationId, messageId: assistantMessageId, model: requestedModel });
    } catch (err) {
      const mapped = err instanceof ProviderError ? err : new ProviderError('AI generation failed.', 500);
      store.addUsageLog({
        id: crypto.randomUUID(),
        userId: user?.id ?? null,
        actorType: user ? user.role : 'guest',
        action: 'chat',
        provider,
        model: requestedModel,
        status: 'error',
        latencyMs: Date.now() - start,
        createdAt: new Date().toISOString(),
      });
      res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
    }
  });

  // 8. Admin Bootstrap & Auth
  app.get('/api/admin/bootstrap-status', (_req, res) => {
    res.json({
      hasAdmin: store.hasAdminUser(),
      envPasscodeConfigured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    if (process.env.ADMIN_PASSCODE?.trim()) {
      res.status(403).json({
        error: 'An administrator passcode is configured in server environment variables. Use Admin Login instead.',
      });
      return;
    }
    if (store.hasAdminUser()) {
      res.status(409).json({ error: 'Administrator account has already been claimed.' });
      return;
    }

    const email = validateEmail(req.body?.email);
    const password = validatePassword(req.body?.password);
    const fullName = sanitizeText(req.body?.fullName, 80) || 'NOVA AI Administrator';
    if (!email || !password) {
      res.status(400).json({ error: 'Valid email and password (8+ chars) are required to claim admin.' });
      return;
    }

    const existing = store.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'This email is already registered as a regular account.' });
      return;
    }

    const now = new Date().toISOString();
    const adminUser: StoredUser = {
      id: crypto.randomUUID(),
      email,
      fullName,
      passwordHash: hashPassword(password),
      role: 'admin',
      preferredLanguage: 'en',
      blocked: false,
      createdAt: now,
      lastActiveAt: now,
    };
    store.createUser(adminUser);
    const token = signSessionToken(adminUser.id, adminUser.email, 'admin');
    res.status(201).json({ token, user: toPublicUser(adminUser) });
  });

  app.post('/api/admin/login', (req, res) => {
    const rl = checkRateLimit(`admin-login:${getClientIp(req)}`, 10, 60_000);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many admin login attempts. Please wait a minute.' });
      return;
    }

    const email = validateEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();

    if (!email || !password) {
      res.status(400).json({ error: 'Administrator email and password/passcode are required.' });
      return;
    }

    let adminUser = store.findUserByEmail(email);

    // If ADMIN_PASSCODE is configured on server, it verifies server-side and elevates/creates the admin profile
    if (envPasscode) {
      if (!verifyTimingSafeString(password, envPasscode)) {
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }
      const now = new Date().toISOString();
      if (!adminUser) {
        adminUser = store.createUser({
          id: crypto.randomUUID(),
          email,
          fullName: 'NOVA AI Administrator',
          passwordHash: hashPassword(envPasscode),
          role: 'admin',
          preferredLanguage: 'en',
          blocked: false,
          createdAt: now,
          lastActiveAt: now,
        });
      } else if (adminUser.role !== 'admin') {
        adminUser = store.updateUser(adminUser.id, { role: 'admin', lastActiveAt: now })!;
      }
      const token = signSessionToken(adminUser.id, adminUser.email, 'admin');
      res.json({ token, user: toPublicUser(adminUser) });
      return;
    }

    if (!adminUser || adminUser.role !== 'admin' || !verifyPassword(password, adminUser.passwordHash)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    if (adminUser.blocked) {
      res.status(403).json({ error: 'Administrator account is disabled.' });
      return;
    }

    store.updateUser(adminUser.id, { lastActiveAt: new Date().toISOString() });
    const token = signSessionToken(adminUser.id, adminUser.email, 'admin');
    res.json({ token, user: toPublicUser(adminUser) });
  });

  // 9. Admin Protected Endpoints
  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const db = store.getDb();
    const now = Date.now();
    const activeCutoff = now - 1000 * 60 * 60 * 24;
    const totalUsers = db.users.length;
    const activeUsers = db.users.filter((u) => !u.blocked && Date.parse(u.lastActiveAt) >= activeCutoff).length;
    const blockedUsers = db.users.filter((u) => u.blocked).length;
    const totalConversations = db.conversations.length;
    const totalMessages = db.messages.length;
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const requestsToday = db.usageLogs.filter((l) => l.createdAt.startsWith(todayPrefix)).length;
    const errorCount = db.usageLogs.filter((l) => l.status === 'error').length;

    res.json({
      metrics: {
        totalUsers,
        activeUsers,
        blockedUsers,
        totalConversations,
        totalMessages,
        requestsToday,
        errorCount,
      },
      settings: db.settings,
      announcements: store.listAnnouncements(false),
      recentLogs: db.usageLogs.slice(0, 25),
    });
  });

  app.get('/api/admin/users', requireAdmin, (_req, res) => {
    const db = store.getDb();
    const users = db.users.map((u) => {
      const conversations = db.conversations.filter((c) => c.userId === u.id).length;
      const messages = db.messages.filter((m) => m.userId === u.id && m.role === 'user').length;
      return {
        ...toPublicUser(u),
        conversations,
        messages,
      };
    });
    res.json({ users });
  });

  app.patch('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
    const targetId = String(req.params.id);
    if (targetId === req.authUser!.id) {
      res.status(400).json({ error: 'Administrators cannot block their own active account.' });
      return;
    }
    const target = store.findUserById(targetId);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (typeof req.body?.blocked !== 'boolean') {
      res.status(400).json({ error: 'blocked boolean is required.' });
      return;
    }
    const updated = store.updateUser(targetId, { blocked: req.body.blocked });
    res.json({ user: toPublicUser(updated!) });
  });

  app.delete('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
    const targetId = String(req.params.id);
    if (targetId === req.authUser!.id) {
      res.status(400).json({ error: 'Administrators cannot delete their own account.' });
      return;
    }
    const target = store.findUserById(targetId);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.role === 'admin') {
      res.status(403).json({ error: 'Cannot delete another administrator account from the panel.' });
      return;
    }
    store.deleteUser(targetId);
    res.json({ ok: true });
  });

  app.get('/api/admin/settings', requireAdmin, (_req, res) => {
    res.json({
      settings: store.getSettings(),
      providers: getProviderStatuses(),
    });
  });

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const body = req.body ?? {};
    const validProviders = new Set<AIProviderId>(['gemini', 'openai', 'anthropic']);
    const patch: Record<string, unknown> = {};

    if (typeof body.activeProvider === 'string' && validProviders.has(body.activeProvider as AIProviderId)) {
      patch.activeProvider = body.activeProvider;
    }
    if (typeof body.activeModel === 'string' && body.activeModel.trim()) {
      patch.activeModel = sanitizeText(body.activeModel, 64);
    }
    if (typeof body.systemInstruction === 'string') {
      patch.systemInstruction = sanitizeText(body.systemInstruction, 4000);
    }
    if (typeof body.maxDailyRequestsPerUser === 'number' && Number.isFinite(body.maxDailyRequestsPerUser)) {
      patch.maxDailyRequestsPerUser = Math.max(1, Math.min(5000, Math.round(body.maxDailyRequestsPerUser)));
    }
    if (typeof body.maintenanceMode === 'boolean') {
      patch.maintenanceMode = body.maintenanceMode;
    }
    if (typeof body.maintenanceMessage === 'string') {
      patch.maintenanceMessage = sanitizeText(body.maintenanceMessage, 300);
    }
    if (typeof body.publicAccess === 'boolean') {
      patch.publicAccess = body.publicAccess;
    }
    if (typeof body.allowRegistration === 'boolean') {
      patch.allowRegistration = body.allowRegistration;
    }

    const updated = store.updateSettings(patch);
    res.json({ settings: updated });
  });

  app.post('/api/admin/announcements', requireAdmin, (req: AuthedRequest, res) => {
    const title = sanitizeText(req.body?.title, 120);
    const content = sanitizeText(req.body?.content, 1000);
    const level =
      req.body?.level === 'warning' || req.body?.level === 'update' ? req.body.level : 'info';
    if (!title || !content) {
      res.status(400).json({ error: 'Announcement title and content are required.' });
      return;
    }
    const created = store.addAnnouncement({
      id: crypto.randomUUID(),
      title,
      content,
      level,
      active: true,
      createdBy: req.authUser!.email,
      createdAt: new Date().toISOString(),
    });
    res.status(201).json({ announcement: created });
  });

  app.patch('/api/admin/announcements/:id', requireAdmin, (req, res) => {
    const id = String(req.params.id);
    if (typeof req.body?.active !== 'boolean') {
      res.status(400).json({ error: 'active boolean is required.' });
      return;
    }
    const updated = store.updateAnnouncement(id, { active: req.body.active });
    if (!updated) {
      res.status(404).json({ error: 'Announcement not found.' });
      return;
    }
    res.json({ announcement: updated });
  });

  app.delete('/api/admin/announcements/:id', requireAdmin, (req, res) => {
    const ok = store.deleteAnnouncement(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Announcement not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Vite dev middleware or static production build
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NOVA AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
