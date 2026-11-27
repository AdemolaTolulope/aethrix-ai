/** Typed API client for the AETHRIX backend. */

export const API_BASE =
  (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ??
  ''; // empty → same-origin `/api/v1/...` (Vite dev proxy / serverless rewrite)

const PREFIX = `${API_BASE}/api/v1`;

export type ProviderState = 'ready' | 'demo' | 'unavailable';
export type Evidence = 'measured' | 'estimated' | 'illustrative' | 'unavailable';

export interface BBox { x: number; y: number; w: number; h: number; normalized: boolean }
export interface Detection {
  label: string; label_nigeria?: string | null; confidence: number;
  bbox: BBox; class_id?: number | null; provider: string;
}
export interface SegmentMask { label: string; polygon: number[][]; confidence: number; colour: string }
export interface SceneRelation { subject: string; predicate: string; object: string; confidence: number; note?: string | null }
export interface PerceptionResult {
  detections: Detection[]; segments: SegmentMask[]; relations: SceneRelation[];
  caption?: string | null; scene_class?: string | null;
  environment: 'outdoor_street' | 'indoor' | 'document' | 'object' | 'unknown';
  inference_ms: number; provider: string; evidence: Evidence; uncertainty_notes: string[];
}
export interface StreetAssessment {
  spoken: string; priority_items: string[]; uncertainty: string[];
  crossing_marking_visible: boolean; traffic_light_visible: boolean;
  safety_audit: Record<string, unknown>; perception: PerceptionResult;
}
export interface OcrBlock {
  text: string; bbox: BBox | null; confidence: number;
  block_type: 'title' | 'paragraph' | 'list' | 'table' | 'sign' | 'label';
}
export interface OcrResult {
  text: string; blocks: OcrBlock[]; mean_confidence: number; language: string;
  reading_order: number[]; provider: string; inference_ms: number;
  evidence: Evidence; uncertain: boolean;
}
export interface DocumentUnderstanding {
  summary: string; key_points: string[]; structure: { type: string; text: string; confidence: string }[];
  questions: string[]; reading_seconds: number; ocr: OcrResult;
}
export interface ObjectUnderstanding {
  spoken: string; label: string; attributes: string[]; label_text?: string | null;
  follow_ups: string[]; caveats: string[]; perception?: PerceptionResult | null;
}
export interface RoutingDecision {
  intent: string; confidence: number; pipeline: string[]; provider: string;
  rationale: string; requires_camera: boolean;
}
export interface AssistantTurn {
  transcript: string; reply: string; intent: string; routing: RoutingDecision;
  perception?: PerceptionResult | null; latency_ms: number; safety_audit: Record<string, unknown>;
}
export interface CapabilityProvider {
  name: string; kind: string; state: ProviderState; detail: string;
  model?: string | null; latency_hint_ms?: number | null;
}
export interface Capabilities {
  providers: CapabilityProvider[]; intents: string[];
  environment?: string;
  languages: Record<string, { label: string; status: string; note?: string }>;
  safety_policy_version: string; disclaimers: string[];
}
export interface SpatialScene {
  coordinate_system: string; evidence: Evidence; depth_source: string;
  metric_reconstruction: boolean; metric_reconstruction_note: string;
  environment: string;
  objects: {
    id: string; label: string; confidence: number;
    position: { lateral: number; depth: number; elevation: number };
    size: { width: number; height: number };
    lateral_description: string; depth_description: string;
    evidence: Evidence; illustrative_height_m: number;
  }[];
  layers: { id: string; name: string; count: number; objects: string[] }[];
  scene_graph: { nodes: { id: string; label: string; confidence: number }[]; edges: any[] };
  uncertainty: string[];
}
export interface EvaluationReport {
  split: string; evidence: Evidence;
  dataset: { name: string; images: number; provenance: string; licence: string };
  detection: Record<string, number>;
  ocr: { mean_cer: number | null; mean_wer: number | null; rows: { id: string; cer: number; wer: number }[] };
  speech: { mean_wer: number | null; rows: { id: string; wer: number }[] };
  system: Record<string, number | string | null>;
  disclaimer: string;
}

/** Set once a live API call fails, so the session stops paying network cost. */
let offlineMode = false;

export function isOfflineMode(): boolean {
  return offlineMode;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (offlineMode) {
    const { offlineResponse } = await import('./offline');
    const local = await offlineResponse(path, init);
    if (local !== null) return local as T;
    throw new ApiError('Offline demonstration mode: this endpoint is not available.', 503);
  }

  let response: Response;
  try {
    response = await fetch(`${PREFIX}${path}`, init);
  } catch {
    // Network failure (static deployment or no connectivity) → switch to the
    // in-browser engine and tell the caller through the returned provider state.
    offlineMode = true;
    const { offlineResponse } = await import('./offline');
    const local = await offlineResponse(path, init);
    if (local !== null) return local as T;
    throw new ApiError('No API reachable and no local handler for this request.', 0);
  }

  if (!response.ok) {
    // A static host (GitHub Pages) answers 404/405/501 for /api routes, and a
    // cold proxy answers 502/503/504. Those mean "no API", not "bad request",
    // so we fall back to the in-browser engine instead of failing the user.
    const noApi = [0, 404, 405, 501, 502, 503, 504].includes(response.status);
    if (noApi) {
      offlineMode = true;
      const { offlineResponse } = await import('./offline');
      const local = await offlineResponse(path, init);
      if (local !== null) return local as T;
    }
    let detail = `${response.status} ${response.statusText}`;
    try {
      const body = await response.json();
      if (body?.detail) detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
    } catch { /* keep status text */ }
    throw new ApiError(detail, response.status);
  }
  return (await response.json()) as T;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

const form = (file: Blob, extra?: Record<string, string | boolean>) => {
  const data = new FormData();
  data.append('file', file, (file as File).name ?? 'capture.jpg');
  Object.entries(extra ?? {}).forEach(([k, v]) => data.append(k, String(v)));
  return data;
};

export const api = {
  health: () => request<{
    status: string; version: string; environment: string; uptime_seconds: number;
    providers: Record<string, ProviderState>;
    data_policy: { retains_images: boolean; session_ttl_minutes: number; max_upload_mb: number };
  }>('/system/health'),

  capabilities: () => request<Capabilities>('/system/capabilities'),

  policy: () => request<{
    version: string; guarantees: string[]; prohibited: string[];
    disclaimers: { street: string[]; general: string[] };
  }>('/system/policy'),

  streetAssess: (image: Blob, hint = 'street') =>
    request<StreetAssessment>('/street/assess', { method: 'POST', body: form(image, { hint }) }),

  perceive: (image: Blob, hint?: string) =>
    request<PerceptionResult>('/vision/perceive', { method: 'POST', body: form(image, { hint: hint ?? '' }) }),

  world: () => request<any>('/street/world'),

  reconstruct: (image: Blob, hint?: string) =>
    request<SpatialScene>('/spatial/reconstruct', { method: 'POST', body: form(image, { hint: hint ?? '' }) }),

  readDocument: (image: Blob) =>
    request<DocumentUnderstanding>('/read/document', { method: 'POST', body: form(image, { summarise: true }) }),

  askDocument: (image: Blob, question: string) => {
    const data = form(image);
    data.append('question', question);
    return request<{ question: string; answer: string; evidence: Evidence }>('/read/question', {
      method: 'POST', body: data,
    });
  },

  identifyObject: (image: Blob, question?: string) =>
    request<ObjectUnderstanding>('/object/identify', {
      method: 'POST', body: form(image, question ? { question } : undefined),
    }),

  turn: (transcript: string, image?: Blob, sessionId?: string) => {
    const data = new FormData();
    data.append('transcript', transcript);
    if (image) data.append('file', image, 'capture.jpg');
    if (sessionId) data.append('session_id', sessionId);
    return request<AssistantTurn>('/assistant/turn', { method: 'POST', body: data });
  },

  classify: (q: string) => request<RoutingDecision>(`/assistant/classify?q=${encodeURIComponent(q)}`),

  explain: (image: Blob, level = 'secondary') =>
    request<{
      level: string; spoken: string; key_terms: string[];
      comprehension_check: { question: string; answer_hint: string }[];
      evidence: Evidence; word_count: number; estimated_study_minutes: number;
    }>('/learn/explain', { method: 'POST', body: form(image, { level }) }),

  learnProfile: (name: string) =>
    request<{
      name: string;
      speech_rate: number;
      verbosity: 'concise' | 'balanced' | 'detailed';
      contrast: 'standard' | 'high';
      haptics: boolean;
      auto_speak: boolean;
      font_scale: number;
      reduce_motion: boolean;
    }>(`/learn/profile/${encodeURIComponent(name)}`),

  evaluation: () => request<EvaluationReport>('/evaluation/suite'),

  deleteSession: (sessionId: string) =>
    request<{ deleted: boolean; detail: string }>(`/system/session/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    }),
};

/** Downscale a captured frame before upload — critical on metered Nigerian data. */
export async function compressImage(blob: Blob, maxEdge = 1024, quality = 0.82): Promise<Blob> {
  if (typeof createImageBitmap !== 'function') return blob;
  try {
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && blob.size < 350_000) return blob;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return blob;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve) =>
      canvas.toBlob((out) => resolve(out ?? blob), 'image/jpeg', quality),
    );
  } catch {
    return blob;
  }
}
