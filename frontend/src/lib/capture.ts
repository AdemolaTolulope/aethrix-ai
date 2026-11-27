/**
 * Camera + microphone capture utilities.
 *
 * Design rules baked in here:
 *  - Permission is requested only after an explicit, spoken, user-initiated action.
 *  - The camera indicator state is exposed to the UI so an active camera is
 *    always visible *and* announced.
 *  - Everything is torn down when the caller is done (no background capture).
 */

export interface CaptureHandle {
  stream: MediaStream;
  video: HTMLVideoElement;
  capture: () => Promise<Blob>;
  stop: () => void;
}

export class CaptureError extends Error {
  code: 'denied' | 'unavailable' | 'insecure' | 'unknown';
  constructor(message: string, code: CaptureError['code']) {
    super(message);
    this.code = code;
    this.name = 'CaptureError';
  }
}

export async function startCamera(facing: 'environment' | 'user' = 'environment'): Promise<CaptureHandle> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new CaptureError(
      'Camera access is not available in this browser. You can still use the demonstration images.',
      window.isSecureContext ? 'unavailable' : 'insecure',
    );
  }
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: facing },
        width: { ideal: 1280 },
        height: { ideal: 960 },
      },
      audio: false,
    });
  } catch (error: any) {
    const denied = error?.name === 'NotAllowedError' || error?.name === 'SecurityError';
    throw new CaptureError(
      denied
        ? 'Camera permission was not granted. Allow camera access, or use a demonstration image.'
        : 'The camera could not be started on this device. Try a demonstration image instead.',
      denied ? 'denied' : 'unknown',
    );
  }

  const video = document.createElement('video');
  video.playsInline = true;
  video.muted = true;
  video.autoplay = true;
  video.srcObject = stream;
  await video.play().catch(() => undefined);

  // Wait briefly for a real frame so captures are never black.
  await new Promise<void>((resolve) => {
    if (video.readyState >= 2) return resolve();
    const done = () => resolve();
    video.addEventListener('loadeddata', done, { once: true });
    window.setTimeout(done, 1800);
  });

  return {
    stream,
    video,
    capture: async () => {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 960;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new CaptureError('Could not read the camera frame.', 'unknown');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      return await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new CaptureError('Frame capture failed.', 'unknown'))),
          'image/jpeg',
          0.9,
        ),
      );
    },
    stop: () => stream.getTracks().forEach((track) => track.stop()),
  };
}

/* ------------------------------------------------------------------ speech */

export interface Recogniser {
  start: () => void;
  stop: () => void;
  listening: boolean;
}

export function createRecogniser(options: {
  onResult: (transcript: string, isFinal: boolean) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
  language?: string;
}): Recogniser | null {
  const Recognition =
    (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!Recognition) return null;

  const recogniser = new Recognition();
  recogniser.lang = options.language ?? 'en-NG';
  recogniser.continuous = false;
  recogniser.interimResults = true;
  recogniser.maxAlternatives = 1;

  recogniser.onresult = (event: any) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const text = result[0].transcript as string;
      if (result.isFinal) options.onResult(text.trim(), true);
      else interim += text;
    }
    if (interim) options.onResult(interim.trim(), false);
  };

  recogniser.onerror = (event: any) => {
    const map: Record<string, string> = {
      'not-allowed': 'Microphone permission was not granted. Use the large buttons instead.',
      'no-speech': 'I did not hear anything. Tap the microphone and speak again.',
      network: 'Speech recognition needs a connection on this device. Use the buttons instead.',
      'audio-capture': 'No microphone was found. Use the large buttons instead.',
    };
    options.onError?.(map[event.error] ?? 'Speech recognition stopped. You can use the buttons.');
  };

  recogniser.onend = () => options.onEnd?.();

  return {
    start: () => {
      try {
        recogniser.start();
      } catch {
        /* already started */
      }
    },
    stop: () => {
      try {
        recogniser.stop();
      } catch {
        /* ignore */
      }
    },
    get listening() {
      return false;
    },
  };
}

/** Deterministic fallback frames so judges can demo without a camera. */
export function syntheticImage(kind: 'street' | 'indoor' | 'document' | 'object'): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 720;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  if (kind === 'street') {
    grad.addColorStop(0, '#6e8ba6');
    grad.addColorStop(0.45, '#5a7391');
    grad.addColorStop(0.46, '#2b3a4a');
    grad.addColorStop(1, '#1d2a36');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f4f8fc';
    for (let i = 0; i < 7; i += 1) {
      ctx.fillRect(canvas.width * 0.42 + i * 48, canvas.height * 0.62, 26, canvas.height * 0.2);
    }
    ctx.fillStyle = '#f4a261';
    ctx.fillRect(canvas.width * 0.58, canvas.height * 0.44, canvas.width * 0.22, canvas.height * 0.2);
    ctx.fillStyle = '#13d6e8';
    ctx.fillRect(canvas.width * 0.33, canvas.height * 0.5, 46, canvas.height * 0.24);
  } else if (kind === 'indoor') {
    grad.addColorStop(0, '#2a3a4d');
    grad.addColorStop(1, '#101d2e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#20c997';
    ctx.fillRect(canvas.width * 0.68, canvas.height * 0.32, canvas.width * 0.18, canvas.height * 0.4);
    ctx.fillStyle = '#9b8cff';
    ctx.fillRect(canvas.width * 0.44, canvas.height * 0.56, canvas.width * 0.22, canvas.height * 0.3);
  } else if (kind === 'document') {
    ctx.fillStyle = '#f4f4ef';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1c1c1c';
    ctx.font = 'bold 34px Georgia';
    ctx.fillText('NOTICE TO CANDIDATES', 60, 90);
    ctx.font = '22px Georgia';
    for (let i = 0; i < 12; i += 1) {
      ctx.fillText('Examination instruction line ' + (i + 1) + '.', 60, 150 + i * 38);
    }
  } else {
    grad.addColorStop(0, '#22333f');
    grad.addColorStop(1, '#0b1622');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#13d6e8';
    ctx.fillRect(canvas.width * 0.38, canvas.height * 0.3, canvas.width * 0.24, canvas.height * 0.5);
  }
  return new Promise<Blob>((resolve) =>
    canvas.toBlob((blob) => resolve(blob!), 'image/jpeg', 0.85),
  );
}
