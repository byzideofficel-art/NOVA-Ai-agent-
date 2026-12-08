import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageCode } from '../types/app';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionResultEvent {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [subIndex: number]: { transcript: string };
    };
  };
}

function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function containsBengali(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

export function useVoiceAssistant(defaultLanguage: LanguageCode) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [transcript, setTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speechLang, setSpeechLang] = useState<'en-US' | 'bn-BD'>(
    defaultLanguage === 'bn' ? 'bn-BD' : 'en-US'
  );

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const sttSupported = Boolean(getSpeechRecognitionConstructor());
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    setSpeechLang(defaultLanguage === 'bn' ? 'bn-BD' : 'en-US');
  }, [defaultLanguage]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors when already ended
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(
    (onFinalTranscript: (text: string) => void, langOverride?: 'en-US' | 'bn-BD') => {
      const Ctor = getSpeechRecognitionConstructor();
      if (!Ctor) {
        setVoiceError('Voice input is not supported in this browser. Try Chrome on Android or Desktop.');
        return;
      }

      setVoiceError(null);
      setTranscript('');
      stopListening();

      const rec = new Ctor();
      rec.lang = langOverride || speechLang;
      rec.interimResults = true;
      rec.continuous = false;

      let latestFinal = '';
      rec.onresult = (event) => {
        let interim = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const item = event.results[i];
          const text = item[0]?.transcript || '';
          if (item.isFinal) {
            latestFinal += (latestFinal ? ' ' : '') + text.trim();
          } else {
            interim += text;
          }
        }
        const combined = (latestFinal + ' ' + interim).trim();
        setTranscript(combined);
      };

      rec.onerror = (ev) => {
        if (ev.error && ev.error !== 'aborted') {
          setVoiceError(
            ev.error === 'not-allowed'
              ? 'Microphone access was denied. Please allow microphone permission in your browser.'
              : `Voice recognition error: ${ev.error}`
          );
        }
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        if (latestFinal.trim()) {
          onFinalTranscript(latestFinal.trim());
        }
      };

      recognitionRef.current = rec;
      setIsListening(true);
      try {
        rec.start();
      } catch {
        setIsListening(false);
        setVoiceError('Could not start microphone capture.');
      }
    },
    [speechLang, stopListening]
  );

  const stopSpeaking = useCallback(() => {
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpeakingMessageId(null);
  }, [ttsSupported]);

  const speakText = useCallback(
    (text: string, messageId?: string) => {
      if (!ttsSupported) {
        setVoiceError('Text-to-speech is unavailable in this browser.');
        return;
      }
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/```[\s\S]*?```/g, ' code block ').replace(/[#*_`>]/g, '');
      const utterance = new SpeechSynthesisUtterance(cleaned);
      const isBn = containsBengali(cleaned);
      utterance.lang = isBn ? 'bn-BD' : 'en-US';
      const voices = window.speechSynthesis.getVoices();
      const matched = voices.find((v) =>
        isBn ? v.lang.toLowerCase().startsWith('bn') : v.lang.toLowerCase().startsWith('en')
      );
      if (matched) utterance.voice = matched;
      utterance.rate = 1.0;

      utterance.onstart = () => {
        setIsSpeaking(true);
        setSpeakingMessageId(messageId || null);
      };
      utterance.onend = () => {
        setIsSpeaking(false);
        setSpeakingMessageId(null);
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        setSpeakingMessageId(null);
      };

      window.speechSynthesis.speak(utterance);
    },
    [ttsSupported]
  );

  useEffect(() => {
    return () => {
      stopListening();
      if (ttsSupported) window.speechSynthesis.cancel();
    };
  }, [stopListening, ttsSupported]);

  return {
    sttSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    speakingMessageId,
    transcript,
    voiceError,
    speechLang,
    setSpeechLang,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  };
}
