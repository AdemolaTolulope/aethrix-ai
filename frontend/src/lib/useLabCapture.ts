/** Shared capture→analyse state machine used by every laboratory page. */
import { useCallback, useState } from 'react';
import { compressImage } from '@/lib/api';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

export interface LabCaptureState<T> {
  image: Blob | null;
  previewUrl: string | null;
  result: T | null;
  error: string | null;
  loading: boolean;
  onCapture: (blob: Blob, source: 'camera' | 'demo') => void;
  run: (blob: Blob) => void;
  reset: () => void;
}

export function useLabCapture<T>(
  analyse: (image: Blob) => Promise<T>,
  options?: { spokenOnSuccess?: (result: T) => string },
): LabCaptureState<T> {
  const { speak } = useAccessibility();
  const [image, setImage] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const run = useCallback(
    async (blob: Blob) => {
      setLoading(true);
      setError(null);
      try {
        const compressed = await compressImage(blob);
        const output = await analyse(compressed);
        setResult(output);
        if (options?.spokenOnSuccess) speak(options.spokenOnSuccess(output));
      } catch (err: any) {
        const message = err?.message ?? 'The analysis service did not respond.';
        setError(message);
        speak(`The analysis failed. ${message}`);
      } finally {
        setLoading(false);
      }
    },
    [analyse, options, speak],
  );

  const onCapture = useCallback(
    (blob: Blob, source: 'camera' | 'demo') => {
      setImage(blob);
      setPreviewUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return URL.createObjectURL(blob);
      });
      run(blob);
    },
    [run],
  );

  const reset = useCallback(() => {
    setImage(null);
    setResult(null);
    setError(null);
    setPreviewUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
  }, []);

  return { image, previewUrl, result, error, loading, onCapture, run, reset };
}
