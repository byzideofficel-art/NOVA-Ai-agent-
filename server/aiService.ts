import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { AIProviderId, LanguageCode } from './types.ts';

export interface ProviderStatus {
  id: AIProviderId;
  label: string;
  configured: boolean;
  models: { id: string; label: string; description: string }[];
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface GenerateReplyParams {
  provider: AIProviderId;
  model: string;
  systemInstruction: string;
  language: LanguageCode | 'auto';
  history: ChatTurn[];
  message: string;
}

export class ProviderError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 500, code = 'AI_PROVIDER_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getProviderStatuses(): ProviderStatus[] {
  return [
    {
      id: 'gemini',
      label: 'Google Gemini',
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      models: [
        {
          id: 'gemini-4-hydrogen',
          label: 'Gemini 4 Hydrogen',
          description: 'Fast, high-intelligence bilingual model for daily chat & code',
        },
        {
          id: 'gemini-3.1-flash-lite',
          label: 'Gemini 3.1 Flash Lite',
          description: 'Ultra-low-latency model for quick answers',
        },
      ],
    },
    {
      id: 'openai',
      label: 'OpenAI',
      configured: Boolean(process.env.OPENAI_API_KEY?.trim()),
      models: [
        { id: 'gpt-4o-mini', label: 'GPT-4o Mini', description: 'OpenAI compact reasoning model' },
        { id: 'gpt-4o', label: 'GPT-4o', description: 'OpenAI flagship multimodal model' },
      ],
    },
    {
      id: 'anthropic',
      label: 'Anthropic Claude',
      configured: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
      models: [
        {
          id: 'claude-3-5-sonnet-latest',
          label: 'Claude 3.5 Sonnet',
          description: 'Anthropic balanced writing & coding model',
        },
      ],
    },
  ];
}

function buildSystemInstruction(baseInstruction: string, language: LanguageCode | 'auto'): string {
  const langGuide =
    language === 'bn'
      ? 'Respond primarily in natural, clear Bengali (বাংলা), using standard Bangla script. Keep technical code terms accurate.'
      : language === 'en'
      ? 'Respond in clear, concise English unless the user asks for Bengali.'
      : 'Detect whether the user is writing in Bengali (বাংলা) or English and reply fluently in the same language. If asked to translate or explain bilingually, provide both clearly.';
  return `${baseInstruction.trim()}\n\nLanguage Directive: ${langGuide}`;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ProviderError(
      'Gemini AI provider is not configured on the server. Please set GEMINI_API_KEY in Settings > Secrets.',
      503,
      'PROVIDER_NOT_CONFIGURED'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeGeminiModel(model: string): string {
  const allowed = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);
  return allowed.has(model) ? model : 'gemini-4-hydrogen';
}

function mapProviderError(err: unknown): ProviderError {
  if (err instanceof ProviderError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') || msg.includes('401') || msg.includes('403')) {
    return new ProviderError(
      'The configured server AI API key was rejected or is invalid. Please verify it in Settings > Secrets.',
      502,
      'INVALID_API_KEY'
    );
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return new ProviderError(
      'AI provider rate quota exceeded. Please wait a moment and try again.',
      429,
      'QUOTA_EXCEEDED'
    );
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    return new ProviderError(
      'The selected AI model is unavailable or unsupported.',
      400,
      'MODEL_NOT_FOUND'
    );
  }
  return new ProviderError('Unable to reach the AI provider right now. Please try again.', 502, 'UPSTREAM_ERROR');
}

export async function* streamAIReply(params: GenerateReplyParams): AsyncGenerator<string> {
  const systemInstruction = buildSystemInstruction(params.systemInstruction, params.language);

  if (params.provider === 'gemini') {
    const ai = getGeminiClient();
    const model = normalizeGeminiModel(params.model);
    const contents = [
      ...params.history.slice(-14).map((turn) => ({
        role: turn.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: turn.content }],
      })),
      { role: 'user' as const, parts: [{ text: params.message }] },
    ];

    try {
      const stream = await ai.models.generateContentStream({
        model,
        contents,
        config: {
          systemInstruction,
          ...(model === 'gemini-4-hydrogen'
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });
      for await (const chunk of stream) {
        if (chunk.text) {
          yield chunk.text;
        }
      }
      return;
    } catch (err) {
      throw mapProviderError(err);
    }
  }

  if (params.provider === 'openai') {
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key) {
      throw new ProviderError(
        'OpenAI provider is not configured on the server. Set OPENAI_API_KEY or switch to Gemini in Admin AI Configuration.',
        503,
        'PROVIDER_NOT_CONFIGURED'
      );
    }
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: params.model || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemInstruction },
          ...params.history.slice(-14).map((m) => ({ role: m.role, content: m.content })),
          { role: 'user', content: params.message },
        ],
      }),
    });
    if (!resp.ok) {
      throw new ProviderError(`OpenAI request failed (${resp.status})`, 502, 'UPSTREAM_ERROR');
    }
    const data = (await resp.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new ProviderError('OpenAI returned an empty response.', 502, 'EMPTY_RESPONSE');
    yield text;
    return;
  }

  if (params.provider === 'anthropic') {
    const key = process.env.ANTHROPIC_API_KEY?.trim();
    if (!key) {
      throw new ProviderError(
        'Anthropic provider is not configured on the server. Set ANTHROPIC_API_KEY or switch to Gemini in Admin AI Configuration.',
        503,
        'PROVIDER_NOT_CONFIGURED'
      );
    }
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: params.model || 'claude-3-5-sonnet-latest',
        max_tokens: 2048,
        system: systemInstruction,
        messages: [
          ...params.history.slice(-14).map((m) => ({ role: m.role, content: m.content })),
          { role: 'user', content: params.message },
        ],
      }),
    });
    if (!resp.ok) {
      throw new ProviderError(`Anthropic request failed (${resp.status})`, 502, 'UPSTREAM_ERROR');
    }
    const data = (await resp.json()) as {
      content?: { type: string; text?: string }[];
    };
    const text = data.content?.find((c) => c.type === 'text')?.text;
    if (!text) throw new ProviderError('Anthropic returned an empty response.', 502, 'EMPTY_RESPONSE');
    yield text;
    return;
  }

  throw new ProviderError('Unsupported AI provider.', 400, 'UNSUPPORTED_PROVIDER');
}
