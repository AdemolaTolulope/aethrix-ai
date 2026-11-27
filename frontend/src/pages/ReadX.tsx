/**
 * SYSTEM 04 — READX DOCUMENT INTELLIGENCE.
 *
 * OCR → layout reconstruction → reading order → summarisation → speech.
 * Confidence is surfaced per block, and the reading order is shown explicitly
 * because "the words were read in the wrong order" is the most common real-world
 * failure of assistive OCR.
 */
import React, { useState } from 'react';
import { api, type DocumentUnderstanding } from '@/lib/api';
import { useLabCapture } from '@/lib/useLabCapture';
import { CameraStage } from '@/components/voice/CameraStage';
import {
  Disclaimer, EmptyState, EvidenceTag, Metric, Panel, Skeleton, Spinner,
} from '@/components/ui/Primitives';
import { useAccessibility } from '@/accessibility/AccessibilityProvider';

export function ReadX() {
  const { speak, stop } = useAccessibility();
  const capture = useLabCapture<DocumentUnderstanding>(
    (image) => api.readDocument(image),
    { spokenOnSuccess: (doc) => doc.summary },
  );
  const [language, setLanguage] = useState('eng');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<{ question: string; answer: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const doc = capture.result;

  const ask = async () => {
    if (!capture.image || !question.trim()) return;
    setAsking(true);
    try {
      const response = await api.askDocument(capture.image, question.trim());
      setAnswer(response);
      speak(response.answer);
    } catch (error: any) {
      speak('I could not answer that question from the document.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-4">
      <header className="ax-panel ax-grid-bg p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="ax-label">System 04 · Document and text intelligence</p>
            <h1 className="mt-1 font-display text-2xl font-black tracking-tight">READX Document Intelligence</h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-aethrix-ice/70">
              Notices, textbooks, examination instructions, posters, road signs, product labels,
              receipts and menus. Preprocessing, OCR, layout analysis, reading-order
              reconstruction, summarisation and speech.
            </p>
          </div>
          {doc && <EvidenceTag evidence={doc.ocr.evidence} />}
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <Panel title="Document capture" subtitle="Hold steady; AETHRIX corrects contrast and scale before OCR.">
          <CameraStage onCapture={capture.onCapture} busy={capture.loading} />
          <div className="mt-3">
            <p className="ax-label mb-1.5">Language pack</p>
            <div className="flex flex-wrap gap-1.5">
              {[
                ['eng', 'English', 'supported'],
                ['yor', 'Yorùbá', 'planned'],
                ['hau', 'Hausa', 'planned'],
                ['ibo', 'Igbo', 'planned'],
                ['pcm', 'Nigerian Pidgin', 'experimental'],
              ].map(([code, label, status]) => (
                <button
                  key={code}
                  type="button"
                  disabled={status === 'planned'}
                  onClick={() => {
                    setLanguage(code);
                    speak(`${label} selected. ${status === 'planned' ? 'This pack is planned and not yet available.' : 'Available.'}`);
                  }}
                  aria-pressed={language === code}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                    status === 'planned'
                      ? 'cursor-not-allowed border-aethrix-line/50 text-aethrix-ice/30'
                      : language === code
                      ? 'border-aethrix-cyan bg-aethrix-cyan/15'
                      : 'border-aethrix-line text-aethrix-ice/70'
                  }`}
                >
                  {label}
                  {status === 'planned' && <span className="ml-1 text-[0.6rem] uppercase">planned</span>}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[0.68rem] leading-relaxed text-aethrix-ice/45">
              The language layer is modular: adding a pack means adding OCR traineddata plus a
              tokeniser, not rewriting the pipeline.
            </p>
          </div>
        </Panel>

        <Panel
          title="Extracted text and summary"
          actions={
            doc && (
              <button type="button" className="ax-btn min-h-[40px] px-3 py-1.5 text-xs" onClick={() => speak(doc.ocr.text)}>
                ▶ Read full text aloud
              </button>
            )
          }
        >
          {capture.loading && <Skeleton rows={6} />}
          {!capture.loading && !doc && (
            <EmptyState title="No document yet" body="Capture a page and READX will extract, order and summarise the text." />
          )}
          {doc && (
            <div className="space-y-3">
              {doc.ocr.uncertain && (
                <Disclaimer tone="warn">
                  Some characters were read with low confidence. Verify anything critical — a
                  misread digit in an examination date matters.
                </Disclaimer>
              )}
              <blockquote className="rounded-xl border-l-2 border-aethrix-cyan bg-aethrix-void/50 px-4 py-3 text-[0.98rem] leading-relaxed">
                {doc.summary}
              </blockquote>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Metric label="Blocks" value={doc.ocr.blocks.length} tone="cyan" />
                <Metric label="Confidence" value={doc.ocr.mean_confidence.toFixed(2)} tone={doc.ocr.mean_confidence > 0.8 ? 'mint' : 'amber'} />
                <Metric label="Reading time" value={`${doc.reading_seconds}s`} hint="at ~3.2 words/second" />
                <Metric label="OCR" value={<span className="text-xs">{doc.ocr.provider}</span>} />
              </div>
              <details className="rounded-xl border border-aethrix-line/70 bg-aethrix-void/40 px-4 py-3">
                <summary className="cursor-pointer text-sm font-semibold">Full extracted text and block structure</summary>
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-xs leading-relaxed text-aethrix-ice/80">
{doc.ocr.text}
                </pre>
                <ol className="mt-2 space-y-1 text-[0.7rem]">
                  {doc.ocr.blocks.map((block, index) => (
                    <li key={index} className="flex items-center justify-between gap-2 rounded border border-aethrix-line/50 px-2 py-1">
                      <span className="text-aethrix-ice/40">{String(index + 1).padStart(2, '0')}</span>
                      <span className="flex-1 truncate text-aethrix-ice/80">{block.text}</span>
                      <span className="font-mono text-aethrix-ice/45">{block.block_type}</span>
                      <span className="font-mono text-aethrix-ice/45">{block.confidence.toFixed(2)}</span>
                    </li>
                  ))}
                </ol>
              </details>
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Ask the document" subtitle="Grounded question answering with sentence-level citation.">
          {!doc && <EmptyState title="Capture first" body="Ask questions once a document has been read." />}
          {doc && (
            <div className="space-y-2">
              <label htmlFor="doc-question" className="ax-label">Your question</label>
              <input
                id="doc-question"
                className="ax-input"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="What time should candidates arrive?"
                onKeyDown={(event) => event.key === 'Enter' && ask()}
              />
              <div className="flex flex-wrap gap-1.5">
                {doc.questions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setQuestion(suggestion)}
                    className="rounded-lg border border-aethrix-line px-2.5 py-1 text-[0.7rem] text-aethrix-ice/70 hover:border-aethrix-cyan/60"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
              <button type="button" className="ax-btn ax-btn-primary min-h-[48px] w-full" onClick={ask} disabled={asking}>
                {asking ? <Spinner label="Searching the document" /> : 'Ask about this document'}
              </button>
              {answer && (
                <div className="rounded-xl border border-aethrix-mint/40 bg-aethrix-mint/10 px-4 py-3 text-sm">
                  <p className="ax-label mb-1">Answer</p>
                  {answer.answer}
                </div>
              )}
            </div>
          )}
        </Panel>

        <Panel title="Preprocessing pipeline" subtitle="Applied before OCR — the single largest accuracy win on phone photos.">
          <ol className="space-y-2 text-sm">
            {[
              ['Grayscale', 'Luminance channel retained; colour carries no text information.'],
              ['Autocontrast (1% clip)', 'Recovers faded print and harsh afternoon sun shadows.'],
              ['Upscale to 1600px', 'Small print and fine diacritics survive binarisation.'],
              ['Median filter 3×3', 'Suppresses sensor noise from low-cost Android cameras.'],
              ['Reading-order sort', 'Top-to-bottom, left-to-right, two-column tolerant.'],
              ['Speech synthesis', 'Spoken at the user\'s chosen rate with sentence grouping.'],
            ].map(([title, body], index) => (
              <li key={title} className="flex gap-3 rounded-lg border border-aethrix-line/60 px-3 py-2">
                <span className="font-mono text-[0.65rem] text-aethrix-cyan">{String(index + 1).padStart(2, '0')}</span>
                <span>
                  <span className="block font-semibold text-aethrix-ice/90">{title}</span>
                  <span className="block text-xs text-aethrix-ice/55">{body}</span>
                </span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </div>
  );
}
