import React, { useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Megaphone,
  RefreshCw,
  Shield,
  Sliders,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AdminDashboardData,
  AdminUserRow,
  AIProviderId,
  AppSettings,
  HealthData,
  PageId,
  ProviderInfo,
  UserProfile,
} from '../types/app';
import { api, setAuthToken } from '../lib/api';
import { NovaLogo } from '../components/NovaLogo';

interface AdminLoginProps {
  onNavigate: (page: PageId) => void;
  onAdminAuthenticated: (user: UserProfile, token: string) => void;
}

export const AdminLoginPage: React.FC<AdminLoginProps> = ({
  onNavigate,
  onAdminAuthenticated,
}) => {
  const [bootstrap, setBootstrap] = useState<{
    hasAdmin: boolean;
    envPasscodeConfigured: boolean;
  } | null>(null);
  const [fullName, setFullName] = useState('NOVA AI Administrator');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getAdminBootstrapStatus()
      .then(setBootstrap)
      .catch(() => setBootstrap({ hasAdmin: true, envPasscodeConfigured: false }));
  }, []);

  const needsFirstRunClaim =
    bootstrap !== null && !bootstrap.hasAdmin && !bootstrap.envPasscodeConfigured;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = needsFirstRunClaim
        ? await api.claimAdmin({ fullName, email, password })
        : await api.adminLogin({ email, password });
      setAuthToken(res.token);
      onAdminAuthenticated(res.user, res.token);
      onNavigate('admin-dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Administrator authentication failed.');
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
            Back to Chat
          </button>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3">
            <Shield className="w-6 h-6 text-violet-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h1 className="font-display text-2xl font-bold text-white">
                {needsFirstRunClaim ? 'Claim Administrator Account' : 'Administrator Login'}
              </h1>
              <p className="text-sm text-slate-400">
                {needsFirstRunClaim
                  ? 'First-run setup: create the primary owner account. This one-time claim locks immediately after creation.'
                  : 'Server-verified administrator sign-in for NOVA AI control panel.'}
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {needsFirstRunClaim && (
              <div className="space-y-1.5">
                <label htmlFor="adm-name" className="block text-xs font-medium text-slate-300">
                  Administrator Name
                </label>
                <input
                  id="adm-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="adm-email" className="block text-xs font-medium text-slate-300">
                Administrator Email
              </label>
              <input
                id="adm-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@nova-ai.app"
                className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="adm-pass" className="block text-xs font-medium text-slate-300">
                {bootstrap?.envPasscodeConfigured ? 'Server Admin Passcode' : 'Password (8+ characters)'}
              </label>
              <input
                id="adm-pass"
                type="password"
                required
                minLength={bootstrap?.envPasscodeConfigured ? 1 : 8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator credential"
                className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading || bootstrap === null}
              className="w-full min-h-[46px] rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {loading
                ? 'Verifying...'
                : needsFirstRunClaim
                ? 'Claim Admin & Continue'
                : 'Sign In as Administrator'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

const AdminForbidden: React.FC<{ onNavigate: (p: PageId) => void }> = ({ onNavigate }) => (
  <div className="max-w-lg mx-auto p-8 text-center space-y-4">
    <Shield className="w-10 h-10 text-violet-400 mx-auto" />
    <h1 className="font-display text-2xl font-bold text-white">Administrator Access Required</h1>
    <p className="text-sm text-slate-400">
      Please sign in with an authorized administrator account to access this section.
    </p>
    <button
      type="button"
      onClick={() => onNavigate('admin-login')}
      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold cursor-pointer"
    >
      Go to Admin Login
    </button>
  </div>
);

export const AdminDashboardPage: React.FC<{
  user: UserProfile | null;
  onNavigate: (page: PageId) => void;
}> = ({ user, onNavigate }) => {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annLevel, setAnnLevel] = useState<'info' | 'warning' | 'update'>('info');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminDashboard();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') void load();
  }, [user]);

  if (user?.role !== 'admin') return <AdminForbidden onNavigate={onNavigate} />;

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createAnnouncement({ title: annTitle, content: annContent, level: annLevel });
      setAnnTitle('');
      setAnnContent('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post announcement.');
    }
  };

  const handleToggleAnnouncement = async (id: string, active: boolean) => {
    await api.toggleAnnouncement(id, active);
    await load();
  };

  const handleDeleteAnnouncement = async (id: string) => {
    await api.deleteAnnouncement(id);
    await load();
  };

  return (
    <div className="max-w-6xl w-full mx-auto p-4 sm:p-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Admin Dashboard</h1>
          <p className="text-sm text-slate-400">
            Platform metrics, active announcements, and live request audit log.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('admin-users')}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
          >
            <Users className="w-4 h-4" />
            <span>Users</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin-ai')}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
          >
            <Sliders className="w-4 h-4" />
            <span>AI Config</span>
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer"
            aria-label="Refresh dashboard"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading || !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-900/70 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-5">
              <div className="text-xs text-slate-400">Total Users</div>
              <div className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
                {data.metrics.totalUsers}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {data.metrics.blockedUsers} blocked
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-5">
              <div className="text-xs text-slate-400">Active Users (24h)</div>
              <div className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
                {data.metrics.activeUsers}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Public Access: {data.settings.publicAccess ? 'On' : 'Off'}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-5">
              <div className="text-xs text-slate-400">Conversations</div>
              <div className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
                {data.metrics.totalConversations}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {data.metrics.totalMessages} messages
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-5">
              <div className="text-xs text-slate-400">Requests Today</div>
              <div className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
                {data.metrics.requestsToday}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {data.metrics.errorCount} logged errors
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Announcements Management */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0C1428] p-5 space-y-5">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-blue-400" />
                <h2 className="font-display text-lg font-semibold text-white">Announcements</h2>
              </div>

              <form onSubmit={handleCreateAnnouncement} className="space-y-3">
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="w-full min-h-[42px] rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
                <textarea
                  rows={2}
                  required
                  value={annContent}
                  onChange={(e) => setAnnContent(e.target.value)}
                  placeholder="Broadcast message to users..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 p-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={annLevel}
                    onChange={(e) => setAnnLevel(e.target.value as 'info' | 'warning' | 'update')}
                    className="min-h-[40px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-white"
                  >
                    <option value="info">Info</option>
                    <option value="update">Update</option>
                    <option value="warning">Warning</option>
                  </select>
                  <button
                    type="submit"
                    className="flex-1 min-h-[40px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Publish Announcement
                  </button>
                </div>
              </form>

              <div className="divide-y divide-slate-800/80">
                {data.announcements.map((a) => (
                  <div key={a.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-medium text-white truncate">{a.title}</div>
                      <div className="text-xs text-slate-400 line-clamp-2">{a.content}</div>
                      <div className="text-[11px] text-slate-500">
                        {a.level} · {a.active ? 'Visible' : 'Hidden'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleAnnouncement(a.id, !a.active)}
                        className="px-2.5 py-1 rounded-lg border border-slate-700 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
                      >
                        {a.active ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteAnnouncement(a.id)}
                        aria-label="Delete announcement"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Usage Logs */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0C1428] p-5 space-y-4 overflow-hidden">
              <h2 className="font-display text-lg font-semibold text-white">Recent Usage Logs</h2>
              {data.recentLogs.length === 0 ? (
                <p className="text-sm text-slate-400 py-6">No AI requests logged yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2.5 pr-3 font-medium">Time</th>
                        <th className="py-2.5 pr-3 font-medium">Actor</th>
                        <th className="py-2.5 pr-3 font-medium">Model</th>
                        <th className="py-2.5 pr-3 font-medium">Status</th>
                        <th className="py-2.5 text-right font-medium">Latency</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 tabular-nums">
                      {data.recentLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-900/50">
                          <td className="py-2.5 pr-3 text-slate-400 whitespace-nowrap">
                            {new Date(log.createdAt).toLocaleTimeString()}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-200">{log.actorType}</td>
                          <td className="py-2.5 pr-3 font-mono text-slate-300">{log.model}</td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={
                                log.status === 'success'
                                  ? 'text-emerald-400'
                                  : log.status === 'rate_limited'
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                              }
                            >
                              {log.status}
                            </span>
                          </td>
                          <td className="py-2.5 text-right font-mono text-slate-300">
                            {log.latencyMs}ms
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export const UserManagementPage: React.FC<{
  user: UserProfile | null;
  onNavigate: (page: PageId) => void;
}> = ({ user, onNavigate }) => {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAdminUsers();
      setUsers(res.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') void load();
  }, [user]);

  if (user?.role !== 'admin') return <AdminForbidden onNavigate={onNavigate} />;

  const handleBlockToggle = async (target: AdminUserRow) => {
    setError(null);
    try {
      await api.setUserBlocked(target.id, !target.blocked);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleDelete = async (target: AdminUserRow) => {
    setError(null);
    try {
      await api.deleteUser(target.id);
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete account.');
    }
  };

  const filtered = users.filter((u) => {
    if (filter === 'active' && u.blocked) return false;
    if (filter === 'blocked' && !u.blocked) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  return (
    <div className="max-w-6xl w-full mx-auto p-4 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">User Management</h1>
          <p className="text-sm text-slate-400 tabular-nums">{users.length} registered accounts</p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
          {(['all', 'active', 'blocked'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                filter === tab ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filter by name or email..."
        className="w-full min-h-[44px] rounded-xl border border-slate-800 bg-[#0C1428] px-4 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
      />

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-44 rounded-2xl bg-slate-900/70 animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-8 text-center text-sm text-slate-400">
          No matching user accounts found.
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-[#0C1428] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-xs text-slate-400">
              <tr>
                <th className="py-3 px-4 font-medium">User</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Chats / Msgs</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-slate-900/50">
                  <td className="py-3 px-4">
                    <div className="font-medium text-white">{row.fullName}</div>
                    <div className="text-xs text-slate-400">{row.email}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-300 capitalize">{row.role}</td>
                  <td className="py-3 px-4 text-xs">
                    <span className={row.blocked ? 'text-rose-400 font-medium' : 'text-emerald-400 font-medium'}>
                      {row.blocked ? 'Blocked' : 'Active'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right text-xs text-slate-300 tabular-nums">
                    {row.conversations} / {row.messages}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {row.id === user.id ? (
                      <span className="text-xs text-slate-500">Current Admin</span>
                    ) : (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleBlockToggle(row)}
                          className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs text-slate-200 cursor-pointer"
                        >
                          {row.blocked ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Unblock</span>
                            </>
                          ) : (
                            <>
                              <Ban className="w-3.5 h-3.5 text-amber-400" />
                              <span>Block</span>
                            </>
                          )}
                        </button>
                        {row.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(row)}
                            aria-label={`Delete ${row.email}`}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-950/50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const AIConfigurationPage: React.FC<{
  user: UserProfile | null;
  onNavigate: (page: PageId) => void;
  onSettingsUpdated: () => void;
}> = ({ user, onNavigate, onSettingsUpdated }) => {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    api
      .getAdminSettings()
      .then((res) => {
        setSettings(res.settings);
        setProviders(res.providers);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load settings.'));
  }, [user]);

  if (user?.role !== 'admin') return <AdminForbidden onNavigate={onNavigate} />;
  if (!settings) {
    return (
      <div className="max-w-4xl w-full mx-auto p-8">
        <div className="h-64 rounded-2xl bg-slate-900/70 animate-pulse" />
      </div>
    );
  }

  const currentProvider = providers.find((p) => p.id === settings.activeProvider);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await api.updateAdminSettings(settings);
      setSettings(res.settings);
      onSettingsUpdated();
      setSavedMsg('AI & access configuration saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save configuration.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl w-full mx-auto p-4 sm:p-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">AI & Platform Configuration</h1>
        <p className="text-sm text-slate-400">
          Configure active AI provider, system prompt, rate limits, maintenance mode, and public access.
        </p>
      </div>

      {savedMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
          {savedMsg}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">AI Provider & Model</h2>
          <div className="grid sm:grid-cols-3 gap-3">
            {providers.map((p) => {
              const selected = settings.activeProvider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      activeProvider: p.id as AIProviderId,
                      activeModel: p.models[0]?.id || settings.activeModel,
                    })
                  }
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-blue-500 bg-blue-600/15'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                  }`}
                >
                  <div className="text-sm font-semibold text-white">{p.label}</div>
                  <div className={`mt-1 text-xs ${p.configured ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {p.configured ? 'Server Key Configured' : 'Not Configured in Env'}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <label htmlFor="cfg-model" className="block text-xs font-medium text-slate-300">
                Default Model
              </label>
              <select
                id="cfg-model"
                value={settings.activeModel}
                onChange={(e) => setSettings({ ...settings, activeModel: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-sm text-white"
              >
                {(currentProvider?.models || []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} ({m.id})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cfg-limit" className="block text-xs font-medium text-slate-300">
                Daily Request Limit Per User
              </label>
              <input
                id="cfg-limit"
                type="number"
                min={1}
                max={5000}
                value={settings.maxDailyRequestsPerUser}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    maxDailyRequestsPerUser: Number(e.target.value) || 100,
                  })
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 text-sm text-white tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cfg-sys" className="block text-xs font-medium text-slate-300">
              System Instructions
            </label>
            <textarea
              id="cfg-sys"
              rows={4}
              value={settings.systemInstruction}
              onChange={(e) => setSettings({ ...settings, systemInstruction: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 p-3.5 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">Access & Maintenance</h2>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-white">Public Guest Access</div>
              <div className="text-xs text-slate-400">Allow visitors to chat without logging in first.</div>
            </div>
            <input
              type="checkbox"
              checked={settings.publicAccess}
              onChange={(e) => setSettings({ ...settings, publicAccess: e.target.checked })}
              className="w-5 h-5 accent-blue-600 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-white">Allow New Registrations</div>
              <div className="text-xs text-slate-400">Enable public sign-up for new user accounts.</div>
            </div>
            <input
              type="checkbox"
              checked={settings.allowRegistration}
              onChange={(e) => setSettings({ ...settings, allowRegistration: e.target.checked })}
              className="w-5 h-5 accent-blue-600 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-white">Maintenance Mode</div>
              <div className="text-xs text-slate-400">Pause public & standard user chat while maintaining admin access.</div>
            </div>
            <input
              type="checkbox"
              checked={settings.maintenanceMode}
              onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
              className="w-5 h-5 accent-violet-600 cursor-pointer"
            />
          </div>

          {settings.maintenanceMode && (
            <input
              type="text"
              value={settings.maintenanceMessage}
              onChange={(e) => setSettings({ ...settings, maintenanceMessage: e.target.value })}
              placeholder="Maintenance notice shown to users"
              className="w-full min-h-[42px] rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 text-sm text-white"
            />
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Configuration'}
        </button>
      </form>
    </div>
  );
};

export const ServerStatusPage: React.FC = () => {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getHealth();
      setHealth(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach /api/health.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="max-w-4xl w-full mx-auto p-4 sm:p-8 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Server Status</h1>
          <p className="text-sm text-slate-400">Live backend diagnostics and AI provider readiness.</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="min-h-[42px] inline-flex items-center gap-2 px-4 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading || !health ? (
        <div className="h-48 rounded-2xl bg-slate-900/70 animate-pulse" />
      ) : (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-5">
              <div className="text-xs text-slate-400">Service State</div>
              <div className="mt-1 flex items-center gap-2 font-display text-xl font-bold text-white capitalize">
                <CheckCircle2
                  className={`w-5 h-5 ${health.status === 'healthy' ? 'text-emerald-400' : 'text-amber-400'}`}
                />
                <span>{health.status}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-5">
              <div className="text-xs text-slate-400">Server Uptime</div>
              <div className="mt-1 font-display text-xl font-bold text-white tabular-nums">
                {health.uptimeSeconds}s
              </div>
              <div className="mt-0.5 text-xs text-slate-500">{health.runtime}</div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-5">
              <div className="text-xs text-slate-400">Storage Layer</div>
              <div className="mt-1 font-display text-base font-bold text-white">
                {health.database.adapter}
              </div>
              <div className="mt-0.5 text-xs text-emerald-400">
                {health.database.connected ? 'Connected' : 'Disconnected'}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-400" />
              <h2 className="font-display text-lg font-semibold text-white">AI Provider Status</h2>
            </div>

            <div className="divide-y divide-slate-800/70">
              {health.ai.providers.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-medium text-white">{p.label}</span>
                    {health.ai.activeProvider === p.id && (
                      <span className="ml-2 text-xs text-blue-400">
                        Active ({health.ai.activeModel})
                      </span>
                    )}
                  </div>
                  <span className={`text-xs font-medium ${p.configured ? 'text-emerald-400' : 'text-slate-400'}`}>
                    {p.configured ? 'Configured' : 'Unconfigured'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
