/**
 * AETHRIX accessibility runtime.
 *
 * One provider owns every user-facing preference (speech rate, verbosity,
 * contrast, font scale, haptics, motion) and exposes a single imperative
 * announcer used by every page. Screen-reader users get a live region; sighted
 * low-vision users get the same text in the on-screen transcript.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

export type Verbosity = 'concise' | 'balanced' | 'detailed';
export type Contrast = 'standard' | 'high';
export type Mode = 'simple' | 'lab';

export interface AccessibilitySettings {
  speechRate: number;      // 0.6 – 1.8
  pitch: number;           // 0.8 – 1.2
  volume: number;          // 0 – 1
  verbosity: Verbosity;
  contrast: Contrast;
  fontScale: number;       // 1 – 1.6
  haptics: boolean;
  reduceMotion: boolean;
  autoSpeak: boolean;
  voiceURI: string | null;
  mode: Mode;
  language: string;        // BCP-47 for speech synthesis
}

const DEFAULTS: AccessibilitySettings = {
  speechRate: 1,
  pitch: 1,
  volume: 1,
  verbosity: 'balanced',
  contrast: 'standard',
  fontScale: 1,
  haptics: true,
  reduceMotion: false,
  autoSpeak: true,
  voiceURI: null,
  mode: 'simple',
  language: 'en-NG',
};

const STORAGE_KEY = 'aethrix.accessibility.v1';

interface AnnouncerApi {
  speak: (text: string, opts?: { interrupt?: boolean; label?: string }) => void;
  stop: () => void;
  repeat: () => void;
  isSpeaking: boolean;
  lastSpoken: string;
  transcript: { role: 'system' | 'user'; text: string; at: number }[];
  pushTranscript: (role: 'system' | 'user', text: string) => void;
  clearTranscript: () => void;
  vibrate: (pattern?: number | number[]) => void;
  voices: SpeechSynthesisVoice[];
}

interface AccessibilityApi extends AnnouncerApi {
  settings: AccessibilitySettings;
  update: (patch: Partial<AccessibilitySettings>) => void;
  reset: () => void;
  ttsSupported: boolean;
  sttSupported: boolean;
}

const AccessibilityContext = createContext<AccessibilityApi | null>(null);

function loadSettings(): AccessibilitySettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<AccessibilitySettings>;
    return { ...DEFAULTS, ...parsed };
  } catch {
    return DEFAULTS;
  }
}

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AccessibilitySettings>(loadSettings);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lastSpoken, setLastSpoken] = useState('');
  const [transcript, setTranscript] = useState<AnnouncerApi['transcript']>([]);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const sttSupported =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  /* ---------------------------------------------------------------- voices */
  useEffect(() => {
    if (!ttsSupported) return;
    const synth = window.speechSynthesis;
    const read = () => {
      const list = synth.getVoices();
      if (list.length) setVoices(list);
    };
    read();
    synth.addEventListener?.('voiceschanged', read);
    const timer = window.setTimeout(read, 600);
    return () => {
      synth.removeEventListener?.('voiceschanged', read);
      window.clearTimeout(timer);
    };
  }, [ttsSupported]);

  const preferredVoice = useMemo(() => {
    if (!voices.length) return null;
    if (settings.voiceURI) {
      const chosen = voices.find((v) => v.voiceURI === settings.voiceURI);
      if (chosen) return chosen;
    }
    // Prefer a Nigerian / African English voice, then any English, then default.
    return (
      voices.find((v) => /en[-_]NG/i.test(v.lang)) ??
      voices.find((v) => /en[-_]ZA|en[-_]KE|en[-_]GH/i.test(v.lang)) ??
      voices.find((v) => /^en/i.test(v.lang)) ??
      voices[0]
    );
  }, [voices, settings.voiceURI]);

  /* ------------------------------------------------------------- announcing */
  const stop = useCallback(() => {
    if (!ttsSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [ttsSupported]);

  const speak = useCallback(
    (text: string, opts?: { interrupt?: boolean; label?: string }) => {
      const clean = text.replace(/\s+/g, ' ').trim();
      if (!clean) return;
      setLastSpoken(clean);
      setTranscript((prev) => [
        ...prev.slice(-40),
        { role: 'system', text: clean, at: Date.now() },
      ]);
      if (!ttsSupported || !settings.autoSpeak) return;
      const synth = window.speechSynthesis;
      if (opts?.interrupt !== false) synth.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = settings.speechRate;
      utterance.pitch = settings.pitch;
      utterance.volume = settings.volume;
      utterance.lang = settings.language;
      if (preferredVoice) utterance.voice = preferredVoice;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      utteranceRef.current = utterance;
      synth.speak(utterance);
    },
    [settings.autoSpeak, settings.language, settings.pitch, settings.speechRate, settings.volume, preferredVoice, ttsSupported],
  );

  const repeat = useCallback(() => {
    if (lastSpoken) speak(lastSpoken);
  }, [lastSpoken, speak]);

  const vibrate = useCallback(
    (pattern: number | number[] = 40) => {
      if (!settings.haptics) return;
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(pattern);
        } catch {
          /* vibration is a progressive enhancement */
        }
      }
    },
    [settings.haptics],
  );

  const pushTranscript = useCallback((role: 'system' | 'user', text: string) => {
    setTranscript((prev) => [...prev.slice(-40), { role, text, at: Date.now() }]);
  }, []);

  const clearTranscript = useCallback(() => setTranscript([]), []);

  /* ------------------------------------------------------------ side effects */
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('aethrix-large', settings.fontScale > 1.05);
    root.classList.toggle('aethrix-contrast', settings.contrast === 'high');
    root.classList.toggle('aethrix-reduce-motion', settings.reduceMotion);
    root.style.setProperty('--ax-font-scale', String(settings.fontScale));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }, [settings]);

  // Chrome sometimes leaves speech queued after navigation — clean up.
  useEffect(() => () => stop(), [stop]);

  const value: AccessibilityApi = {
    settings,
    update: (patch) => setSettings((prev) => ({ ...prev, ...patch })),
    reset: () => setSettings(DEFAULTS),
    speak,
    stop,
    repeat,
    isSpeaking,
    lastSpoken,
    transcript,
    pushTranscript,
    clearTranscript,
    vibrate,
    voices,
    ttsSupported,
    sttSupported,
  };

  return <AccessibilityContext.Provider value={value}>{children}</AccessibilityContext.Provider>;
}

export function useAccessibility(): AccessibilityApi {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error('useAccessibility must be used inside AccessibilityProvider');
  return ctx;
}
