import React from 'react';
import { Mic, MicOff, Volume2, VolumeX, X } from 'lucide-react';
import type { LanguageCode } from '../types/app';

interface VoiceOverlayProps {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  speechLang: 'en-US' | 'bn-BD';
  onChangeSpeechLang: (lang: 'en-US' | 'bn-BD') => void;
  isListening: boolean;
  isSpeaking: boolean;
  isStreaming: boolean;
  transcript: string;
  lastReply: string;
  voiceError: string | null;
  onStartListening: () => void;
  onStopListening: () => void;
  onStopSpeaking: () => void;
}

export const VoiceOverlay: React.FC<VoiceOverlayProps> = ({
  open,
  onClose,
  speechLang,
  onChangeSpeechLang,
  isListening,
  isSpeaking,
  isStreaming,
  transcript,
  lastReply,
  voiceError,
  onStartListening,
  onStopListening,
  onStopSpeaking,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="NOVA Voice Assistant"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#060B18]/95 backdrop-blur-xl p-6"
    >
      <div className="flex items-center justify-between max-w-xl w-full mx-auto">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
          <button
            type="button"
            onClick={() => onChangeSpeechLang('en-US')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              speechLang === 'en-US'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onChangeSpeechLang('bn-BD')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              speechLang === 'bn-BD'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            বাংলা
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onStopListening();
            onStopSpeaking();
            onClose();
          }}
          aria-label="Close voice conversation"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center max-w-xl w-full mx-auto text-center space-y-6 py-8">
        <div
          className={`w-36 h-36 rounded-full flex items-center justify-center border transition-transform duration-200 ${
            isListening
              ? 'border-blue-400 bg-blue-600/20 scale-105 shadow-[0_0_50px_rgba(59,130,246,0.35)]'
              : isSpeaking
              ? 'border-violet-400 bg-violet-600/20 scale-105 shadow-[0_0_50px_rgba(139,92,246,0.35)]'
              : 'border-slate-700 bg-slate-900/90'
          }`}
        >
          {isSpeaking ? (
            <Volume2 className="w-12 h-12 text-violet-300" />
          ) : (
            <Mic className={`w-12 h-12 ${isListening ? 'text-blue-300' : 'text-slate-300'}`} />
          )}
        </div>

        <div className="space-y-2 max-w-md">
          <h2 className="font-display text-xl font-semibold text-white">
            {isListening
              ? speechLang === 'bn-BD'
                ? 'শুনছি... কথা বলুন'
                : 'Listening...'
              : isStreaming
              ? speechLang === 'bn-BD'
                ? 'NOVA AI চিন্তা করছে...'
                : 'NOVA AI is responding...'
              : isSpeaking
              ? speechLang === 'bn-BD'
                ? 'উত্তর শোনানো হচ্ছে'
                : 'Speaking response'
              : speechLang === 'bn-BD'
              ? 'কথা বলতে মাইক ট্যাপ করুন'
              : 'Tap microphone to speak'}
          </h2>

          {transcript && (
            <p className="text-sm text-blue-200 bg-slate-900/80 border border-slate-800 rounded-xl px-4 py-2.5">
              “{transcript}”
            </p>
          )}

          {!transcript && lastReply && (
            <p className="text-sm text-slate-300 line-clamp-4 leading-relaxed">
              {lastReply}
            </p>
          )}

          {voiceError && (
            <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-xl px-3.5 py-2">
              {voiceError}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-center gap-4 max-w-xl w-full mx-auto pb-safe">
        {isSpeaking && (
          <button
            type="button"
            onClick={onStopSpeaking}
            className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-xl border border-slate-700 bg-slate-900 text-slate-200 text-sm font-medium cursor-pointer"
          >
            <VolumeX className="w-4 h-4" />
            <span>Stop Audio</span>
          </button>
        )}

        <button
          type="button"
          onClick={isListening ? onStopListening : onStartListening}
          disabled={isStreaming}
          className={`inline-flex items-center gap-2.5 min-h-[52px] px-7 rounded-2xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
            isListening
              ? 'bg-rose-600 hover:bg-rose-500 text-white'
              : 'bg-blue-600 hover:bg-blue-500 text-white'
          }`}
        >
          {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          <span>{isListening ? 'Stop Listening' : 'Speak'}</span>
        </button>
      </div>
    </div>
  );
};
