import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Check,
  Copy,
  History,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ChatLanguageMode,
  ChatMessage,
  ConversationSummary,
  LanguageCode,
  PageId,
  PublicStatus,
  UserProfile,
} from '../types/app';
import { api } from '../lib/api';
import { getCopy } from '../lib/i18n';
import { MarkdownMessage } from '../components/MarkdownMessage';
import { VoiceOverlay } from '../components/VoiceOverlay';
import { useVoiceAssistant } from '../hooks/useVoiceAssistant';

interface MainChatProps {
  user: UserProfile | null;
  language: LanguageCode;
  publicStatus: PublicStatus | null;
  activeConversationId: string | null;
  onConversationIdChange: (id: string | null) => void;
  selectedModel: string;
  onChangeModel: (model: string) => void;
  autoSpeak: boolean;
  onNavigate: (page: PageId) => void;
}

export const MainChatPage: React.FC<MainChatProps> = ({
  user,
  language,
  publicStatus,
  activeConversationId,
  onConversationIdChange,
  selectedModel,
  onChangeModel,
  autoSpeak,
  onNavigate,
}) => {
  const t = getCopy(language);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [chatLang, setChatLang] = useState<ChatLanguageMode>('auto');
  const [isStreaming, setIsStreaming] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [voiceOverlayOpen, setVoiceOverlayOpen] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const voice = useVoiceAssistant(language);

  // Load conversation messages when activeConversationId changes
  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      return;
    }
    if (!user) return;
    let cancelled = false;
    setLoadingHistory(true);
    setError(null);
    api
      .getConversation(activeConversationId)
      .then((res) => {
        if (!cancelled) {
          setMessages(res.messages);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load conversation.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeConversationId, user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const activeProviderInfo = publicStatus?.providers.find(
    (p) => p.id === (publicStatus?.activeProvider || 'gemini')
  );
  const availableModels = activeProviderInfo?.models || [
    { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', description: '' },
    { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite', description: '' },
  ];

  const sendPrompt = async (promptText: string, options?: { regenerate?: boolean }) => {
    const trimmed = promptText.trim();
    if (!trimmed || isStreaming) return;

    setError(null);
    const isRegen = Boolean(options?.regenerate);
    const userMsgId = `user-${Date.now()}`;
    const assistantMsgId = `assistant-${Date.now() + 1}`;

    let historySnapshot: { role: 'user' | 'assistant'; content: string }[] = [];

    if (isRegen) {
      const prevMessages = messages[messages.length - 1]?.role === 'assistant'
        ? messages.slice(0, -1)
        : [...messages];
      historySnapshot = prevMessages.map((m) => ({ role: m.role, content: m.content }));
      setMessages([
        ...prevMessages,
        { id: assistantMsgId, role: 'assistant', content: '', model: selectedModel, createdAt: new Date().toISOString() },
      ]);
    } else {
      historySnapshot = messages.map((m) => ({ role: m.role, content: m.content }));
      setInput('');
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: 'user', content: trimmed, createdAt: new Date().toISOString() },
        { id: assistantMsgId, role: 'assistant', content: '', model: selectedModel, createdAt: new Date().toISOString() },
      ]);
    }

    setIsStreaming(true);
    let accumulated = '';

    try {
      await api.streamChat(
        {
          message: trimmed,
          conversationId: activeConversationId || undefined,
          language: chatLang,
          model: selectedModel,
          history: historySnapshot,
          regenerate: isRegen,
        },
        {
          onMeta: (meta) => {
            if (meta.conversationId && !activeConversationId) {
              onConversationIdChange(meta.conversationId);
            }
          },
          onChunk: (delta) => {
            accumulated += delta;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsgId ? { ...m, content: accumulated } : m))
            );
          },
          onDone: (done) => {
            if (done.conversationId && !activeConversationId) {
              onConversationIdChange(done.conversationId);
            }
            if (autoSpeak || voiceOverlayOpen) {
              voice.speakText(accumulated, assistantMsgId);
            }
          },
        }
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach NOVA AI.';
      setError(msg);
      setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId || m.content.length > 0));
    } finally {
      setIsStreaming(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendPrompt(input);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleRegenerate = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      void sendPrompt(lastUser.content, { regenerate: true });
    }
  };

  const handleDeleteCurrentChat = async () => {
    if (activeConversationId && user) {
      try {
        await api.deleteConversation(activeConversationId);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not delete conversation.');
        return;
      }
    }
    onConversationIdChange(null);
    setMessages([]);
  };

  const handleMicToggle = () => {
    if (voice.isListening) {
      voice.stopListening();
      return;
    }
    voice.startListening((finalText) => {
      setInput((prev) => (prev ? `${prev} ${finalText}` : finalText));
    });
  };

  const activeAnnouncements = publicStatus?.announcements?.filter((a) => a.active) || [];
  const lastAssistantReply = [...messages].reverse().find((m) => m.role === 'assistant')?.content || '';

  return (
    <div className="flex-1 flex flex-col h-[calc(100dvh-3.5rem)] lg:h-dvh bg-[#060B18]">
      {/* Chat Workspace Toolbar */}
      <div className="px-4 py-2.5 border-b border-slate-800/80 bg-[#080F22]/90 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <label htmlFor="model-select" className="sr-only">
            AI Model
          </label>
          <select
            id="model-select"
            value={selectedModel}
            onChange={(e) => onChangeModel(e.target.value)}
            className="min-h-[38px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-100 focus:outline-none focus:border-blue-500 cursor-pointer"
          >
            {availableModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-slate-900 border border-slate-800">
            {(['auto', 'en', 'bn'] as ChatLanguageMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setChatLang(mode)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  chatLang === mode ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {mode === 'auto' ? 'Auto' : mode === 'en' ? 'EN' : 'বাংলা'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setVoiceOverlayOpen(true)}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl border border-violet-500/40 bg-violet-600/15 hover:bg-violet-600/25 text-violet-200 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <AudioLines className="w-3.5 h-3.5" />
            <span>Voice</span>
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => void handleDeleteCurrentChat()}
              title={t.deleteChat}
              aria-label={t.deleteChat}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-800 bg-slate-900 hover:bg-rose-950/50 hover:text-rose-300 text-slate-400 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onConversationIdChange(null);
              setMessages([]);
              setError(null);
            }}
            className="hidden sm:inline-flex min-h-[38px] items-center gap-1.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.newChat}</span>
          </button>
        </div>
      </div>

      {/* Announcements or Guest Notice */}
      {activeAnnouncements.length > 0 && (
        <div className="px-4 py-2 bg-blue-950/40 border-b border-blue-500/20 text-xs text-blue-200 flex items-center justify-between gap-3">
          <span className="truncate">
            <strong className="font-semibold text-white">{activeAnnouncements[0].title}:</strong>{' '}
            {activeAnnouncements[0].content}
          </span>
        </div>
      )}

      {!user && (
        <div className="px-4 py-2 bg-slate-900/70 border-b border-slate-800/80 text-xs text-slate-300 flex items-center justify-between gap-3">
          <span className="truncate">{t.guestNotice}</span>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="text-blue-400 hover:text-blue-300 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.signIn}
          </button>
        </div>
      )}

      {/* Scrollable Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl w-full mx-auto space-y-6">
          {loadingHistory ? (
            <div className="space-y-4 py-8">
              <div className="h-14 rounded-2xl bg-slate-900/80 animate-pulse w-2/3 ml-auto" />
              <div className="h-28 rounded-2xl bg-slate-900/80 animate-pulse w-4/5" />
            </div>
          ) : messages.length === 0 ? (
            <div className="py-8 sm:py-14 space-y-8 text-center">
              <div className="w-16 h-16 mx-auto rounded-2xl overflow-hidden border border-slate-800 bg-[#0B1328]">
                <img
                  src="/src/assets/images/nova_emblem_mark_1796703344187.jpg"
                  alt="NOVA AI"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="space-y-2 max-w-lg mx-auto">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-white text-balance">
                  {t.emptyChatTitle}
                </h1>
                <p className="text-sm text-slate-400">{t.emptyChatSubtitle}</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-left max-w-2xl mx-auto">
                {t.prompts.map((promptText, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void sendPrompt(promptText)}
                    className="min-h-[56px] rounded-2xl border border-slate-800 bg-[#0C1428] hover:border-blue-500/40 hover:bg-[#111B36] p-4 text-sm text-slate-200 transition-colors text-left cursor-pointer"
                  >
                    {promptText}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, index) => {
              const isUser = msg.role === 'user';
              const isLastAssistant = !isUser && index === messages.length - 1;
              const isCurrentlySpeaking = voice.speakingMessageId === msg.id && voice.isSpeaking;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  {isUser ? (
                    <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-br-sm bg-blue-600 text-white px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="w-full rounded-2xl border border-slate-800/90 bg-[#0C1428] p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="font-display font-semibold text-blue-300">NOVA AI</span>
                        {msg.model && <span className="font-mono">{msg.model}</span>}
                      </div>

                      {msg.content ? (
                        <MarkdownMessage content={msg.content} />
                      ) : (
                        <div className="flex items-center gap-2 py-2 text-sm text-slate-400">
                          <span className="w-2 h-2 rounded-full bg-blue-400 animate-bounce" />
                          <span className="w-2 h-2 rounded-full bg-indigo-400 animate-bounce [animation-delay:150ms]" />
                          <span className="w-2 h-2 rounded-full bg-violet-400 animate-bounce [animation-delay:300ms]" />
                        </div>
                      )}

                      {msg.content && !isStreaming && (
                        <div className="pt-2 border-t border-slate-800/70 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopy(msg.id, msg.content)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedId === msg.id ? t.copied : t.copy}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              isCurrentlySpeaking
                                ? voice.stopSpeaking()
                                : voice.speakText(msg.content, msg.id)
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
                          >
                            {isCurrentlySpeaking ? (
                              <VolumeX className="w-3.5 h-3.5 text-violet-300" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                            <span>{isCurrentlySpeaking ? t.stopAudio : t.listen}</span>
                          </button>

                          {isLastAssistant && (
                            <button
                              type="button"
                              onClick={handleRegenerate}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>{t.regenerate}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Error Banner */}
      {(error || voice.voiceError) && (
        <div className="px-4 pb-2 max-w-3xl w-full mx-auto">
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-2.5 text-xs sm:text-sm text-rose-200 flex items-center justify-between gap-3">
            <span>{error || voice.voiceError}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-semibold text-rose-100 underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Thumb-Zone Bottom Message Composer */}
      <div className="border-t border-slate-800/80 bg-[#080F22]/95 backdrop-blur-md px-3 sm:px-4 py-3 pb-safe">
        <form
          onSubmit={handleSubmit}
          className="max-w-3xl w-full mx-auto flex items-end gap-2 rounded-2xl border border-slate-700/80 bg-[#0C1428] p-2 focus-within:border-blue-500 transition-colors"
        >
          <button
            type="button"
            onClick={handleMicToggle}
            aria-label={voice.isListening ? 'Stop voice input' : 'Start voice input'}
            title={voice.isListening ? t.listening : t.speakNow}
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors shrink-0 cursor-pointer ${
              voice.isListening
                ? 'bg-rose-600 text-white'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            {voice.isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={voice.isListening && voice.transcript ? voice.transcript : input}
            onChange={(e) => {
              setInput(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
            }}
            onKeyDown={handleKeyDown}
            placeholder={voice.isListening ? t.listening : t.sendPlaceholder}
            className="flex-1 bg-transparent py-2.5 px-1 text-[15px] text-white placeholder:text-slate-500 resize-none focus:outline-none max-h-36"
          />

          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            aria-label="Send message"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      <VoiceOverlay
        open={voiceOverlayOpen}
        onClose={() => setVoiceOverlayOpen(false)}
        language={language}
        speechLang={voice.speechLang}
        onChangeSpeechLang={voice.setSpeechLang}
        isListening={voice.isListening}
        isSpeaking={voice.isSpeaking}
        isStreaming={isStreaming}
        transcript={voice.transcript}
        lastReply={lastAssistantReply}
        voiceError={voice.voiceError}
        onStartListening={() =>
          voice.startListening((spoken) => {
            void sendPrompt(spoken);
          })
        }
        onStopListening={voice.stopListening}
        onStopSpeaking={voice.stopSpeaking}
      />
    </div>
  );
};

interface ChatHistoryProps {
  user: UserProfile | null;
  language: LanguageCode;
  onOpenConversation: (id: string) => void;
  onNewChat: () => void;
  onNavigate: (page: PageId) => void;
}

export const ChatHistoryPage: React.FC<ChatHistoryProps> = ({
  user,
  language,
  onOpenConversation,
  onNewChat,
  onNavigate,
}) => {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadList = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.listConversations();
      setConversations(res.conversations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load chat history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadList();
  }, [user]);

  const handleDelete = async (id: string) => {
    try {
      await api.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete conversation.');
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl w-full mx-auto p-6 sm:p-10 text-center space-y-5">
        <History className="w-10 h-10 text-blue-400 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-white">
          {language === 'bn' ? 'চ্যাট ইতিহাস সংরক্ষণ করুন' : 'Save Your Chat History'}
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          Sign in or create an account to save your conversations, search past answers, and resume chats anytime.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-slate-200 text-sm font-medium cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  const filtered = conversations.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.title.toLowerCase().includes(q) || (c.preview || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-4xl w-full mx-auto p-4 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            {language === 'bn' ? 'চ্যাট ইতিহাস' : 'Chat History'}
          </h1>
          <p className="text-sm text-slate-400 tabular-nums">
            {conversations.length} saved conversations
          </p>
        </div>

        <button
          type="button"
          onClick={onNewChat}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Chat</span>
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search conversations..."
          className="w-full min-h-[44px] rounded-xl border border-slate-800 bg-[#0C1428] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
        />
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-slate-900/70 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0C1428] p-10 text-center space-y-3">
          <MessageSquare className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm text-slate-400">
            {search ? 'No conversations match your search.' : 'No saved conversations yet.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-[#0C1428] overflow-hidden">
          {filtered.map((conv) => (
            <div
              key={conv.id}
              className="flex items-center justify-between gap-4 p-4 hover:bg-slate-900/60 transition-colors"
            >
              <button
                type="button"
                onClick={() => onOpenConversation(conv.id)}
                className="flex-1 min-w-0 text-left space-y-1 cursor-pointer"
              >
                <div className="text-sm font-semibold text-white truncate">{conv.title}</div>
                {conv.preview && (
                  <div className="text-xs text-slate-400 truncate">{conv.preview}</div>
                )}
                <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                  <span>{new Date(conv.updatedAt).toLocaleDateString()}</span>
                  <span aria-hidden="true">·</span>
                  <span>{conv.model}</span>
                  <span aria-hidden="true">·</span>
                  <span>{conv.messageCount || 0} messages</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void handleDelete(conv.id)}
                aria-label={`Delete ${conv.title}`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-300 hover:bg-rose-950/40 transition-colors shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
