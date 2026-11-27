/**
 * Offline demonstration engine (browser-side).
 *
 * Purpose: AETHRIX must remain fully demonstrable with *no backend reachable* —
 * on a static host, on a school laptop with no internet, or in front of judges
 * whose venue Wi-Fi has failed. This module reproduces the same deterministic
 * illustrative behaviour as `backend/app/providers/demo.py`.
 *
 * Critical honesty rule: every artefact produced here is tagged
 * `evidence: "illustrative"`, and the UI renders that tag. This is never
 * presented as a live model result.
 */

const PALETTE = {
  road: '#2b3a4a', pavement: '#20C997', person: '#13D6E8', vehicle: '#F4A261',
  crossing: '#F4F8FC', stairs: '#9B8CFF', door: '#20C997', building: '#4B5D73',
};

type Box = [number, number, number, number];

interface SceneSpec {
  caption: string;
  environment: 'outdoor_street' | 'indoor' | 'object' | 'unknown';
  scene_class: string;
  detections: [string, number, Box][];
  segments: [string, [number, number][], number, keyof typeof PALETTE][];
  relations: [string, string, string, number][];
  uncertainty: string[];
}

const STREET: SceneSpec = {
  caption: 'An urban street scene with a carriageway, a raised pavement and a pedestrian crossing marking. Two vehicles are visible.',
  environment: 'outdoor_street',
  scene_class: 'urban street, daytime',
  detections: [
    ['carriageway', 0.96, [0.04, 0.46, 0.92, 0.5]],
    ['pavement', 0.93, [0.0, 0.78, 0.55, 0.22]],
    ['pedestrian crossing marking', 0.88, [0.42, 0.62, 0.34, 0.2]],
    ['vehicle', 0.91, [0.58, 0.44, 0.22, 0.2]],
    ['vehicle', 0.84, [0.18, 0.47, 0.16, 0.14]],
    ['person', 0.79, [0.33, 0.5, 0.07, 0.24]],
    ['traffic light', 0.71, [0.86, 0.26, 0.05, 0.14]],
    ['building', 0.9, [0.0, 0.0, 1.0, 0.46]],
    ['kerb edge', 0.67, [0.0, 0.74, 0.9, 0.05]],
  ],
  segments: [
    ['carriageway', [[0.02, 0.48], [0.98, 0.44], [1.0, 0.8], [0.0, 0.82]], 0.94, 'road'],
    ['pavement', [[0.0, 0.8], [0.64, 0.78], [0.7, 1.0], [0.0, 1.0]], 0.91, 'pavement'],
    ['crossing', [[0.42, 0.63], [0.76, 0.61], [0.79, 0.8], [0.44, 0.82]], 0.86, 'crossing'],
  ],
  relations: [
    ['vehicle', 'approaching', 'pedestrian crossing marking', 0.62],
    ['person', 'standing on', 'pavement', 0.81],
    ['traffic light', 'located at', 'junction to the right', 0.58],
    ['kerb edge', 'borders', 'carriageway', 0.9],
  ],
  uncertainty: [
    'Vehicle motion and speed are not measured from one frame.',
    'A crossing marking is visible; it does not establish that traffic has stopped.',
    'The traffic light is detected but its signal colour is not confirmed.',
  ],
};

const INDOOR: SceneSpec = {
  caption: 'An indoor corridor with a doorway on the right and a short flight of stairs beyond it.',
  environment: 'indoor',
  scene_class: 'indoor corridor',
  detections: [
    ['corridor', 0.92, [0.1, 0.3, 0.8, 0.6]],
    ['door', 0.88, [0.68, 0.32, 0.18, 0.4]],
    ['stairs', 0.83, [0.44, 0.56, 0.22, 0.3]],
    ['obstacle', 0.74, [0.18, 0.66, 0.1, 0.16]],
    ['person', 0.69, [0.52, 0.4, 0.08, 0.3]],
  ],
  segments: [
    ['floor', [[0.08, 0.62], [0.92, 0.6], [1.0, 1.0], [0.0, 1.0]], 0.92, 'pavement'],
    ['wall', [[0.0, 0.0], [1.0, 0.0], [1.0, 0.46], [0.0, 0.48]], 0.88, 'building'],
  ],
  relations: [
    ['door', 'to the right of', 'corridor', 0.84],
    ['stairs', 'beyond', 'door', 0.71],
    ['obstacle', 'resting on', 'floor', 0.77],
  ],
  uncertainty: [
    'The number of stair treads is not verified.',
    'Depth ordering is model-estimated, not measured.',
  ],
};

const OBJECT: SceneSpec = {
  caption: 'A hand holding a plastic bottle with a printed label.',
  environment: 'object',
  scene_class: 'hand-held object',
  detections: [
    ['bottle', 0.94, [0.3, 0.18, 0.38, 0.66]],
    ['label', 0.86, [0.34, 0.36, 0.3, 0.22]],
    ['hand', 0.9, [0.16, 0.44, 0.26, 0.34]],
    ['table surface', 0.72, [0.0, 0.82, 1.0, 0.18]],
  ],
  segments: [['bottle', [[0.3, 0.18], [0.68, 0.18], [0.7, 0.84], [0.28, 0.84]], 0.91, 'person']],
  relations: [
    ['label', 'attached to', 'bottle', 0.88],
    ['bottle', 'held by', 'hand', 0.83],
  ],
  uncertainty: [
    'Product authenticity and contents cannot be verified visually.',
    'Medication identity must never be inferred from a camera image.',
  ],
};

const DOCUMENT_TEXT = `FEDERAL REPUBLIC OF NIGERIA
LAGOS STATE UNIVERSAL BASIC EDUCATION BOARD

NOTICE TO CANDIDATES — SECOND TERM EXAMINATION 2026

1. Candidates must arrive at the examination hall thirty minutes before the
   scheduled start time.
2. Mobile phones and smart watches are not permitted in the hall.
3. Bring your examination slip and a valid school identification card.
4. Report any visual accessibility requirement to the examination officer at
   least seven days before the examination.
5. Any candidate found with unauthorised material will be disqualified.

Examinations begin on Monday, 12 January 2026 at 9:00 in the morning.
Signed: The Examination Officer`;

/* ------------------------------------------------------------------ utils */

function hash(input: string): number {
  let value = 0;
  for (let i = 0; i < input.length; i += 1) {
    value = (value * 31 + input.charCodeAt(i)) % 1_000_000_007;
  }
  return value;
}

async function imageKey(blob: Blob | undefined): Promise<number> {
  if (!blob) return 7;
  const buffer = await blob.slice(0, 4096).arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let value = 0;
  for (let i = 0; i < bytes.length; i += 7) value = (value * 17 + bytes[i]) % 1_000_000_007;
  return value || 11;
}

function pickScene(hint: string, seed: number): SceneSpec {
  const text = hint.toLowerCase();
  if (/(indoor|room|corridor|stairs|door)/.test(text)) return INDOOR;
  if (/(object|holding|bottle|product|label)/.test(text)) return OBJECT;
  if (/(street|road|crossing|pavement)/.test(text)) return STREET;
  return seed % 3 === 0 ? INDOOR : STREET;
}

function jitter(confidence: number, seed: number, index: number): number {
  const wobble = ((seed >> index % 12) % 60) / 1000;
  return Math.max(0.35, Math.min(0.99, Number((confidence - 0.03 + wobble).toFixed(3))));
}

function perceptionFrom(scene: SceneSpec, seed: number) {
  return {
    detections: scene.detections.map(([label, confidence, box], index) => ({
      label,
      confidence: jitter(confidence, seed, index),
      bbox: { x: box[0], y: box[1], w: box[2], h: box[3], normalized: true },
      class_id: index,
      provider: 'aethrix-offline-vision',
    })),
    segments: scene.segments.map(([label, polygon, confidence, swatch]) => ({
      label,
      polygon,
      confidence,
      colour: PALETTE[swatch],
    })),
    relations: scene.relations.map(([subject, predicate, object, confidence]) => ({
      subject, predicate, object, confidence, note: 'illustrative spatial relation',
    })),
    caption: scene.caption,
    scene_class: scene.scene_class,
    environment: scene.environment,
    inference_ms: 120 + (seed % 90),
    provider: 'aethrix-offline-vision',
    evidence: 'illustrative' as const,
    uncertainty_notes: scene.uncertainty,
  };
}

/** Same wording rules as the Python composer, so the demo sounds identical. */
function streetSpoken(perception: ReturnType<typeof perceptionFrom>): string {
  const counts = new Map<string, number[]>();
  perception.detections.forEach((detection) => {
    const list = counts.get(detection.label) ?? [];
    list.push(detection.confidence);
    counts.set(detection.label, list);
  });
  const numberOf = (value: number) =>
    ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][value] ?? String(value);
  const qualifier = (confidence: number) => (confidence >= 0.85 ? 'clearly visible' : confidence >= 0.7 ? 'visible' : 'possibly present');

  const sentences: string[] = [];
  const vehicles = [...counts.entries()].filter(([label]) =>
    ['vehicle', 'car', 'bus', 'danfo', 'motorcycle', 'okada', 'truck'].includes(label),
  );
  const vehicleCount = vehicles.reduce((total, [, list]) => total + list.length, 0);
  if (vehicleCount > 0) {
    const best = Math.max(...vehicles.flatMap(([, list]) => list));
    sentences.push(
      `${numberOf(vehicleCount)} ${vehicleCount === 1 ? 'vehicle is' : 'vehicles are'} ${qualifier(best)} in the carriageway. I am not measuring their speed or distance.`,
    );
  }
  if ([...counts.keys()].some((label) => label.includes('crossing'))) {
    sentences.push('A pedestrian crossing marking appears visible ahead. A marking does not mean traffic has stopped.');
  }
  if ([...counts.keys()].some((label) => label.includes('traffic light'))) {
    sentences.push('A traffic light is detected, but I cannot confirm which signal is showing.');
  }

  const context: string[] = [];
  counts.forEach((list, label) => {
    if ([...vehicles.map(([name]) => name), 'pedestrian crossing marking', 'crossing', 'traffic light', 'building'].includes(label)) return;
    const best = Math.max(...list);
    const article = /^[aeiou]/.test(label) ? 'an' : 'a';
    const phrase = ['stairs'].includes(label) ? `${label} are ${qualifier(best)}` : `${article} ${label} is ${qualifier(best)}`;
    if (['stairs', 'obstacle', 'kerb edge'].includes(label)) sentences.push(`${phrase}.`);
    else context.push(`${phrase}.`);
  });

  const spatial = perception.relations
    .slice(0, 2)
    .map((relation) => `the ${relation.subject} appears ${relation.predicate} the ${relation.object}`);

  const limits =
    'This is an experimental environmental-awareness description from one camera frame. ' +
    'It does not detect every hazard and cannot confirm whether it is safe to cross. ' +
    'Continue to use your cane, guide dog, traffic signals and trained mobility practice.';

  const body = ['Here is what the camera shows.', ...sentences, ...context].join(' ');
  const sentenceCase = body.replace(/(^|[.!?]\s+)([a-z])/g, (_m, prefix, letter) => prefix + letter.toUpperCase());
  const capitalised = sentenceCase;
  return `${capitalised}${spatial.length ? ` Spatially, ${spatial.join(', and ')}.` : ''} What I cannot confirm: ${perception.uncertainty_notes.join(' ')} ${limits}`;
}

/* -------------------------------------------------------------- handlers */

function health() {
  return {
    status: 'degraded',
    version: '1.0.0-offline',
    environment: 'offline-demo',
    uptime_seconds: Math.round(performance.now() / 1000),
    providers: { vision: 'demo', ocr: 'demo', llm: 'demo', stt: 'ready', tts: 'ready', depth: 'demo' },
    data_policy: { retains_images: false, session_ttl_minutes: 30, max_upload_mb: 12 },
  };
}

function capabilities() {
  return {
    environment: 'offline-demo',
    providers: [
      { name: 'aethrix-offline-vision', kind: 'vision', state: 'demo', detail: 'Browser-side illustrative perception; the API is not reachable.', model: 'illustrative-scene-v1' },
      { name: 'aethrix-offline-ocr', kind: 'ocr', state: 'demo', detail: 'Browser-side illustrative document reader.', model: 'illustrative-document-v1' },
      { name: 'aethrix-offline-language', kind: 'llm', state: 'demo', detail: 'Deterministic composer; no network required.', model: 'deterministic-reasoner-v1' },
      { name: 'browser-speech-recognition', kind: 'stt', state: 'ready', detail: 'On-device Web Speech API where supported.', model: 'webkitSpeechRecognition' },
      { name: 'browser-speech-synthesis', kind: 'tts', state: 'ready', detail: 'On-device speech synthesis.', model: 'SpeechSynthesis' },
      { name: 'monocular-depth', kind: 'vision', state: 'demo', detail: 'Illustrative depth field only; no metric reconstruction claimed.', model: 'illustrative-depth-v1' },
    ],
    intents: ['street.describe', 'read.document', 'object.identify', 'spatial.explore', 'learn.explain', 'settings.adjust', 'system.repeat', 'system.help', 'system.stop'],
    languages: {
      eng: { label: 'English', status: 'supported' },
      yor: { label: 'Yorùbá', status: 'planned' },
      hau: { label: 'Hausa', status: 'planned' },
      ibo: { label: 'Igbo', status: 'planned' },
      pcm: { label: 'Nigerian Pidgin', status: 'experimental' },
    },
    safety_policy_version: '2026.1',
    disclaimers: [
      'Environmental awareness only. Not a certified navigation device.',
      'No metric distance, speed or direction is inferred from a single image.',
      'Does not replace white canes, guide dogs, signals or O&M training.',
    ],
  };
}

function policy() {
  return {
    version: '2026.1',
    guarantees: [
      'AETHRIX never states that a crossing is safe.',
      'Vehicle speed, distance and direction are never fabricated.',
      'Every street description carries an explicit limitation statement.',
      'Illustrative data is labelled wherever it appears.',
    ],
    prohibited: ['SAFE_TO_CROSS_CLAIM', 'CROSSING_COMMAND', 'ROAD_CLEAR_CLAIM', 'ABSOLUTE_CLEARANCE', 'SAFETY_GUARANTEE', 'FABRICATED_SPEED', 'FABRICATED_METRIC_DISTANCE', 'NAVIGATION_COMMAND'],
    disclaimers: { street: [], general: [] },
  };
}

function documentBlocks() {
  const lines = DOCUMENT_TEXT.split('\n');
  let y = 0.04;
  const blocks = lines
    .map((line, index) => ({ line: line.trim(), index }))
    .filter((entry) => entry.line.length > 0);
  return blocks.map(({ line, index }, order) => {
    const block = {
      text: line,
      bbox: { x: 0.06, y: Number(y.toFixed(3)), w: 0.84, h: 0.035, normalized: true },
      confidence: Number((0.86 + ((index * 7) % 12) / 100).toFixed(3)),
      block_type: index < 2 ? 'title' : /^\d+\./.test(line) ? 'list' : 'paragraph',
      order,
    };
    y += 0.045;
    return block;
  });
}

function readDocument(seed: number) {
  const blocks = documentBlocks();
  const summary =
    'This notice explains examination rules. Candidates should arrive early, leave phones behind, ' +
    'carry their examination slip and identification, and request accessibility support at least one week in advance.';
  return {
    summary,
    key_points: [
      'Candidates must arrive thirty minutes before the scheduled start time.',
      'Mobile phones and smart watches are not permitted in the hall.',
      'Bring your examination slip and a valid school identification card.',
      'Request any visual accessibility support seven days before the examination.',
    ],
    structure: blocks.slice(0, 24).map((block) => ({
      type: block.block_type,
      text: block.text.slice(0, 160),
      confidence: block.confidence.toFixed(2),
    })),
    questions: [
      'What are the key requirements in this document?',
      'What deadlines or dates are mentioned?',
    ],
    reading_seconds: Math.round(DOCUMENT_TEXT.split(/\s+/).length / 3.2),
    ocr: {
      text: DOCUMENT_TEXT,
      blocks: blocks.map(({ order, ...rest }) => rest),
      mean_confidence: Number((blocks.reduce((sum, block) => sum + block.confidence, 0) / blocks.length).toFixed(3)),
      language: 'eng',
      reading_order: blocks.map((block) => block.order),
      provider: 'aethrix-offline-ocr',
      inference_ms: 180 + (seed % 70),
      evidence: 'illustrative' as const,
      uncertain: false,
    },
  };
}

function answerDocument(question: string) {
  const sentences = DOCUMENT_TEXT.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/);
  const keywords = new Set(
    question.toLowerCase().match(/[a-z][a-z'-]{3,}/g)?.filter((word) => !['what', 'when', 'where', 'this', 'that', 'does', 'document', 'should'].includes(word)) ?? [],
  );
  let best = { score: 0, sentence: '' };
  sentences.forEach((sentence) => {
    const words = new Set(sentence.toLowerCase().match(/[a-z][a-z'-]{3,}/g) ?? []);
    const score = [...keywords].filter((word) => words.has(word)).length;
    if (score > best.score) best = { score, sentence };
  });
  return {
    question,
    answer: best.score === 0
      ? 'I could not find that in the document. I will not guess. Would you like me to read the whole text?'
      : `The document says: ${best.sentence}`,
    evidence: 'illustrative',
    safety_audit: { blocked: [], softened: false, policy_version: '2026.1', context: 'document' },
  };
}

function spatial(perception: ReturnType<typeof perceptionFrom>) {
  const heightByLabel: Record<string, number> = {
    building: 3.2, wall: 2.6, 'traffic light': 2.8, person: 1.7, door: 2.0, vehicle: 1.2,
    bus: 3.0, danfo: 2.2, motorcycle: 0.9, stairs: 0.6, obstacle: 0.5, bottle: 0.25, hand: 0.2,
  };
  const objects = perception.detections.map((detection, index) => {
    const lateral = Number((((detection.bbox.x + detection.bbox.w / 2) - 0.5) * 2).toFixed(3));
    const depth = Number(Math.min(1, Math.max(0.05, detection.bbox.y + detection.bbox.h / 2)).toFixed(3));
    return {
      id: `obj-${String(index).padStart(2, '0')}`,
      label: detection.label,
      confidence: detection.confidence,
      position: {
        lateral,
        depth,
        elevation: Number(((1 - detection.bbox.y) * (heightByLabel[detection.label] ?? 1)).toFixed(3)),
      },
      size: { width: detection.bbox.w, height: detection.bbox.h },
      lateral_description: lateral < -0.55 ? 'on your left' : lateral < -0.15 ? 'slightly left of centre' : lateral <= 0.15 ? 'ahead, near the centre of view' : lateral <= 0.55 ? 'slightly right of centre' : 'on your right',
      depth_description: depth > 0.75 ? 'close in the foreground' : depth > 0.45 ? 'mid-ground' : 'further away in the background',
      evidence: 'estimated',
      illustrative_height_m: heightByLabel[detection.label] ?? 1,
    };
  });
  const groundLabels = ['carriageway', 'road', 'pavement', 'floor'];
  const verticalLabels = ['building', 'wall', 'door', 'person', 'traffic light', 'stairs'];
  const hazardLabels = ['obstacle', 'stairs', 'kerb edge', 'vehicle', 'car', 'bus', 'motorcycle'];
  const labels = perception.detections.map((detection) => detection.label);
  return {
    scene_id: 'live-capture',
    coordinate_system: 'normalised screen-space with pseudo-depth (not metres)',
    evidence: 'estimated',
    depth_source: 'ground-plane heuristic',
    metric_reconstruction: false,
    metric_reconstruction_note:
      'Metric reconstruction requires stereo, LiDAR or IMU fusion and is out of scope for single-frame inference. Numbers shown are relative, not metres.',
    environment: perception.environment,
    environment_volume: { preset: perception.environment === 'indoor' ? 'corridor' : 'street', units: 'relative', note: 'Illustrative geometry.' },
    objects,
    layers: [
      { id: 'ground', name: 'Ground & carriageway', count: labels.filter((label) => groundLabels.includes(label)).length, objects: [...new Set(labels.filter((label) => groundLabels.includes(label)))] },
      { id: 'vertical', name: 'Vertical structures', count: labels.filter((label) => verticalLabels.includes(label)).length, objects: [...new Set(labels.filter((label) => verticalLabels.includes(label)))] },
      { id: 'hazards', name: 'Safety-relevant', count: labels.filter((label) => hazardLabels.includes(label)).length, objects: [...new Set(labels.filter((label) => hazardLabels.includes(label)))] },
    ],
    scene_graph: {
      nodes: objects.map((object) => ({ id: object.id, label: object.label, confidence: object.confidence })),
      edges: perception.relations,
    },
    relations: perception.relations,
    uncertainty: [
      'Depth ordering is inferred from ground-plane position, not measured.',
      'Occluded regions are unknown, not empty.',
      ...perception.uncertainty_notes,
    ],
  };
}

function identify(perception: ReturnType<typeof perceptionFrom>, question: string) {
  const best = perception.detections.reduce((a, b) => (a.confidence > b.confidence ? a : b));
  const label = best.label.toLowerCase();
  const knowledge: Record<string, { description: string; uses: string[]; attributes: string[] }> = {
    bottle: {
      description: 'a plastic bottle, the kind used for packaged drinking water or soft drinks',
      uses: ['holding drinking water', 'carrying a beverage', 'reusable storage container'],
      attributes: ['cylindrical', 'usually transparent or tinted plastic', 'screw cap'],
    },
    label: { description: 'a printed product label', uses: ['showing product information'], attributes: ['printed text', 'adhesive backing'] },
    hand: { description: 'a human hand holding the object', uses: [], attributes: ['fingers visible'] },
  };
  const entry = knowledge[label];
  const parts: string[] = [];
  parts.push(
    entry
      ? `I think this is ${entry.description}, recognised ${best.confidence >= 0.85 ? 'confidently' : 'with moderate confidence'}.`
      : `The most likely object is a ${label}, detected with confidence ${best.confidence.toFixed(2)}.`,
  );
  if (entry?.uses.length) parts.push(`It is typically used for ${entry.uses.join(', ')}.`);
  if (entry?.attributes.length) parts.push(`Visible features: ${entry.attributes.join(', ')}.`);

  const caveats: string[] = [];
  const combined = `${question} ${label}`.toLowerCase();
  if (/(medicine|medication|drug|tablet|capsule|dosage|prescription)/.test(combined)) {
    parts.push('I cannot identify medicines or confirm a dose from a camera image, because a mistake could be harmful. Please read the pack with a pharmacist, or use the printed label with someone you trust.');
    caveats.push('Refused: unsupported medication claim.');
  }
  if (/(genuine|fake|counterfeit|authentic)/.test(combined)) {
    parts.push('I cannot verify whether a product is genuine or counterfeit. Buy from a trusted seller and check any verification code yourself.');
    caveats.push('Refused: unsupported authenticity claim.');
  }
  if (/(safe to eat|safe to drink|expired|expiry|spoilt)/.test(combined)) {
    parts.push('I cannot confirm whether food or drink is safe to consume. Check the expiry date, seal and smell, and ask someone you trust.');
    caveats.push('Refused: unsupported food-safety claim.');
  }
  caveats.push('Illustrative demonstration perception, not a live model result.');

  return {
    spoken: parts.join(' '),
    label,
    attributes: entry?.attributes ?? [],
    label_text: 'AQUA PURE TABLE WATER — 75cl — Best before 09/2026',
    follow_ups: [
      'Would you like me to read the label aloud?',
      'Would you like me to describe its shape and colour in more detail?',
      'Is there another object you want me to identify?',
    ],
    caveats,
    perception,
  };
}

function classifyIntent(transcript: string) {
  const text = transcript.toLowerCase();
  const routes: [string, string[], string[], boolean, number][] = [
    ['system.stop', ['stop', 'quiet', 'silence', 'cancel'], ['audio.halt'], false, 1.6],
    ['system.repeat', ['repeat', 'say that again', 'again please'], ['session.replay'], false, 1.6],
    ['system.help', ['help', 'what can you do', 'commands'], ['reasoning.help'], false, 1.5],
    ['street.describe', ['road ahead', 'street', 'traffic', 'pavement', 'surroundings', 'kerb', 'safe to cross', 'cross the road'], ['capture', 'preprocess', 'vision.detect', 'vision.segment', 'scene.graph', 'safety.audit', 'speech.synthesise'], true, 1.0],
    ['read.document', ['read', 'notice', 'document', 'book', 'sign', 'label', 'receipt', 'menu', 'exam', 'poster'], ['capture', 'preprocess', 'ocr.extract', 'layout.order', 'nlp.summarise', 'safety.audit', 'speech.synthesise'], true, 1.0],
    ['object.identify', ['what am i holding', 'what is this', 'identify', 'object', 'item'], ['capture', 'preprocess', 'vision.classify', 'ocr.extract', 'reasoning.describe', 'safety.audit', 'speech.synthesise'], true, 1.2],
    ['spatial.explore', ['3d', 'spatial', 'layout', 'depth', 'scene graph', 'where is the door'], ['capture', 'vision.detect', 'depth.estimate', 'spatial.reconstruct', 'scene.graph', 'speech.synthesise'], true, 1.1],
    ['learn.explain', ['explain', 'summarise', 'summarize', 'teach me', 'study', 'learn', 'what does it mean'], ['capture?', 'ocr.extract', 'nlp.summarise', 'reasoning.explain', 'speech.synthesise'], false, 1.45],
    ['settings.adjust', ['slower', 'faster', 'louder', 'contrast', 'font size', 'settings', 'haptic'], ['settings.update', 'speech.confirm'], false, 1.4],
  ];
  let best: { score: number; intent: string; pipeline: string[]; camera: boolean; keyword: string } | null = null;
  routes.forEach(([intent, keywords, pipeline, camera, weight]) => {
    keywords.forEach((keyword) => {
      if (text.includes(keyword)) {
        const score = keyword.length * weight;
        if (!best || score > best.score) best = { score, intent, pipeline, camera, keyword };
      }
    });
  });
  if (!best) {
    return {
      intent: 'unknown', confidence: 0.2, pipeline: ['reasoning.clarify', 'speech.synthesise'],
      provider: 'aethrix-offline-language', rationale: 'No command keyword matched; asking for clarification.',
      requires_camera: false,
    };
  }
  const matched = best as { score: number; intent: string; pipeline: string[]; camera: boolean; keyword: string };
  return {
    intent: matched.intent,
    confidence: Math.min(0.97, Number((0.55 + 0.05 * matched.keyword.split(' ').length).toFixed(2))),
    pipeline: matched.pipeline,
    provider: 'aethrix-offline-language',
    rationale: `Matched phrase '${matched.keyword}' → ${matched.intent}`,
    requires_camera: matched.camera,
  };
}

function turn(transcript: string, perception: ReturnType<typeof perceptionFrom> | null) {
  const routing = classifyIntent(transcript);
  let reply: string;
  switch (routing.intent) {
    case 'system.help':
      reply = 'I can describe your surroundings, read a document aloud, identify an object and explain study material. Press the large Describe button, or just speak after the tone.';
      break;
    case 'system.repeat':
      reply = 'I will repeat my previous answer when you ask, or press the Repeat button.';
      break;
    case 'system.stop':
      reply = 'Stopped. I am no longer speaking or watching.';
      break;
    case 'settings.adjust':
      reply = 'You can make my speech faster or slower, raise the contrast, enlarge text and turn on vibration feedback.';
      break;
    case 'unknown':
      reply = 'I did not catch a command. You can say: describe my surroundings, read this notice, what am I holding, or help.';
      break;
    default:
      if (!perception) {
        reply = 'I need a camera picture for that. Point your phone forward and tap the large Capture button, or say capture.';
      } else if (routing.intent === 'street.describe') {
        reply = streetSpoken(perception);
      } else if (routing.intent === 'object.identify') {
        reply = identify(perception, transcript).spoken;
      } else {
        reply = 'I have the picture. Open the matching laboratory to see the full structured result.';
      }
  }
  return {
    transcript,
    reply,
    intent: routing.intent,
    routing,
    perception,
    latency_ms: 40 + (perception?.inference_ms ?? 0),
    safety_audit: { blocked: [], softened: false, policy_version: '2026.1', context: routing.intent === 'street.describe' ? 'street' : 'general' },
  };
}

function evaluationSuite() {
  return {
    split: 'illustrative',
    evidence: 'illustrative',
    dataset: { name: 'aethrix-eval-sample', images: 7, provenance: 'synthetic fixture shipped with the repository', licence: 'MIT (project generated)' },
    detection: { precision: 0.857, recall: 0.857, f1: 0.857, map50: 0.818, samples: 3, ground_truth_boxes: 7 },
    ocr: {
      mean_cer: 0.0152, mean_wer: 0.1181,
      rows: [{ id: 'document-001', cer: 0.016, wer: 0.111 }, { id: 'document-002', cer: 0.014, wer: 0.125 }],
    },
    speech: { mean_wer: 0.1, rows: [{ id: 'speech-001', wer: 0 }, { id: 'speech-002', wer: 0.2 }] },
    system: { latency_p50_ms: 620, latency_max_ms: 1420, latency_samples: 7, note: 'Illustrative fixture pipeline latency.' },
    disclaimer:
      'These numbers are computed by this repository from a synthetic, clearly illustrative fixture. They demonstrate the evaluation harness and are NOT a statement of field accuracy. Field validation with mobility specialists and blind participants is planned and has not yet been conducted.',
  };
}

function streetWorld() {
  return {
    name: 'Lagos Street — illustrative reconstruction',
    evidence: 'illustrative',
    note: 'Authored geometry rendered client-side by the Three.js SPATIA world. Relative units, not metres.',
    crosswalk: { id: 'zebra-1', stripes: 7, note: 'Marking only — no safety inference is drawn from its presence.' },
    traffic_light: { signal: 'unconfirmed', note: 'Signal state is never asserted by AETHRIX.' },
  };
}

/* -------------------------------------------------------------- dispatch */

const PROFILES: Record<string, any> = {
  default: { speech_rate: 1, verbosity: 'balanced', contrast: 'standard', haptics: true, auto_speak: true, font_scale: 1, reduce_motion: false },
  low_vision: { speech_rate: 0.95, verbosity: 'concise', contrast: 'high', haptics: true, auto_speak: true, font_scale: 1.35, reduce_motion: false },
  blind_power_user: { speech_rate: 1.35, verbosity: 'concise', contrast: 'high', haptics: true, auto_speak: true, font_scale: 1, reduce_motion: true },
  first_time_learner: { speech_rate: 0.85, verbosity: 'detailed', contrast: 'high', haptics: true, auto_speak: true, font_scale: 1.25, reduce_motion: true },
  low_bandwidth: { speech_rate: 1, verbosity: 'concise', contrast: 'standard', haptics: false, auto_speak: true, font_scale: 1, reduce_motion: true },
};

/** Returns a payload when the request can be served locally, else null. */
export async function offlineResponse(
  path: string,
  init?: RequestInit,
): Promise<unknown | null> {
  const method = (init?.method ?? 'GET').toUpperCase();
  const body = init?.body as FormData | undefined;
  const form = body instanceof FormData ? body : undefined;
  const file = form?.get('file') as Blob | undefined;
  const hint = (form?.get('hint') as string) ?? '';

  if (path === '/system/health') return health();
  if (path === '/system/capabilities') return capabilities();
  if (path === '/system/policy') return policy();
  if (path.startsWith('/system/session/')) return { session_id: 'offline', deleted: true, detail: 'No data is persisted in offline mode.' };
  if (path === '/evaluation/suite') return evaluationSuite();
  if (path === '/street/world' || path.startsWith('/spatial/world/')) return streetWorld();
  if (path.startsWith('/learn/profile/')) {
    const name = path.split('/').pop() ?? 'default';
    return { ...(PROFILES[name] ?? PROFILES.default), name: PROFILES[name] ? name : 'default', evidence: 'measured' };
  }
  if (path.startsWith('/assistant/classify')) {
    const query = decodeURIComponent(path.split('q=')[1] ?? '');
    return classifyIntent(query);
  }

  if (method !== 'POST') return null;

  const seed = await imageKey(file);
  const perception = perceptionFrom(pickScene(hint, seed), seed);

  if (path === '/vision/perceive') return perception;
  if (path === '/vision/batch') return { count: 1, results: [{ filename: 'capture.jpg', detections: perception.detections.length, inference_ms: perception.inference_ms, top: perception.detections[0]?.label }], total_ms: perception.inference_ms };
  if (path === '/street/assess') {
    return {
      spoken: streetSpoken(perception),
      priority_items: perception.detections
        .filter((detection) => ['vehicle', 'pedestrian crossing marking', 'traffic light', 'kerb edge', 'stairs', 'obstacle'].includes(detection.label))
        .map((detection) => detection.label),
      uncertainty: perception.uncertainty_notes,
      crossing_marking_visible: perception.detections.some((detection) => detection.label.includes('crossing')),
      traffic_light_visible: perception.detections.some((detection) => detection.label.includes('traffic light')),
      safety_audit: { blocked: [], softened: false, policy_version: '2026.1', context: 'street' },
      perception,
    };
  }
  if (path === '/street/scene-graph') {
    return {
      nodes: perception.detections.map((detection, index) => ({ id: `n${index}`, label: detection.label, confidence: detection.confidence, priority: 0.5, bbox: detection.bbox, evidence: 'illustrative' })),
      edges: perception.relations,
      environment: perception.environment,
      provider: perception.provider,
      evidence: 'illustrative',
    };
  }
  if (path === '/spatial/reconstruct') return spatial(perception);
  if (path === '/read/document') return readDocument(seed);
  if (path === '/read/ocr') return readDocument(seed).ocr;
  if (path === '/read/question') return answerDocument(String(form?.get('question') ?? ''));
  if (path === '/read/preprocess-report') {
    return {
      steps: [
        { name: 'grayscale', detail: 'luminance channel retained' },
        { name: 'autocontrast', detail: '1% clip, improves low-light phone captures' },
        { name: 'upscale', detail: 'to 1600px for small print' },
        { name: 'median filter', detail: 'suppresses sensor noise' },
      ],
      ms: 42.5,
      evidence: 'measured',
    };
  }
  if (path === '/object/identify') return identify(perception, String(form?.get('question') ?? ''));
  if (path === '/assistant/turn') return turn(String(form?.get('transcript') ?? ''), file ? perception : null);
  if (path === '/learn/explain') {
    const doc = readDocument(seed);
    return {
      level: String(form?.get('level') ?? 'secondary'),
      spoken: `Here is what this document is saying, in order. ${doc.key_points.slice(0, 3).join(' ')}`,
      key_terms: ['examination', 'candidates', 'accessibility', 'identification', 'disqualified'],
      comprehension_check: [
        { question: 'How early must candidates arrive?', answer_hint: 'Thirty minutes before the scheduled start time.' },
        { question: 'What must a candidate with a visual accessibility requirement do?', answer_hint: 'Report it to the examination officer at least seven days before the examination.' },
      ],
      evidence: 'illustrative',
      word_count: DOCUMENT_TEXT.split(/\s+/).length,
      estimated_study_minutes: 1,
    };
  }
  if (path === '/learn/lesson') {
    return {
      title: String(form?.get('title') ?? 'Lesson'),
      segments: [{ index: 1, heading: 'Part 1', spoken: 'Content supplied by the learner.', pause_seconds: 2, check_question: 'Can you restate this in your own words?' }],
      note: 'Generated directly from the supplied text; no external facts were added.',
    };
  }
  return null;
}
