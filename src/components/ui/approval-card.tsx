"use client";

import { useState } from "react";

export type AIQuestion = {
  id: string;
  question: string;
  kind: "choice" | "text";
  options: string[];
};

export type ApprovalAnswers = Record<string, string>;

interface ApprovalCardProps {
  questions: AIQuestion[];
  onSubmit?: (answers: ApprovalAnswers) => void;
  onDismiss?: () => void;
}

export default function ApprovalCard({ questions, onSubmit, onDismiss }: ApprovalCardProps) {
  const [qi, setQi] = useState(0);
  const [answers, setAnswers] = useState<ApprovalAnswers>({});
  const [sent, setSent] = useState(false);
  const question = questions[qi];
  if (!question) return null;

  const current = answers[question.id] ?? "";
  const last = qi === questions.length - 1;
  const hasAnswer = current.trim().length > 0;

  const choose = (value: string) => {
    setAnswers((a) => ({ ...a, [question.id]: value }));
    if (question.kind === "choice") {
      window.setTimeout(() => {
        if (last) {
          setSent(true);
          onSubmit?.({ ...answers, [question.id]: value });
        } else {
          setQi((n) => n + 1);
        }
      }, 260);
    }
  };

  const submit = () => {
    if (!hasAnswer) return;
    setSent(true);
    onSubmit?.(answers);
  };

  return (
    <div className="flex min-h-[196px] w-full max-w-80 flex-col items-stretch">
      <div className="w-full self-start overflow-hidden rounded-card bg-surface shadow-card">
        {sent ? (
          <div className="flex min-h-[196px] flex-col items-center justify-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-full bg-green text-white">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
            </span>
            <span className="text-[13px] font-medium text-ink">Cevaplar Mini'ye gönderildi</span>
          </div>
        ) : (
          <div className="primitive-card-pad">
            <div className="flex items-start justify-between gap-3">
              <span className="text-[13px] font-medium leading-5 text-ink">{question.question}</span>
              {onDismiss && (
                <button type="button" aria-label="Soruyu kapat" onClick={onDismiss} className="primitive-icon-button shrink-0 text-ink-3 transition-colors hover:bg-hover hover:text-ink">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
                </button>
              )}
            </div>

            {question.kind === "choice" && question.options.length > 0 ? (
              <div className="mt-3 flex flex-col gap-0.5">
                {question.options.map((option) => {
                  const on = current === option;
                  return (
                    <button key={option} type="button" aria-pressed={on} onClick={() => choose(option)}
                      className="-mx-1.5 flex items-center gap-2 rounded-control px-1.5 py-1.5 text-left transition-colors hover:bg-hover">
                      <span className={"flex size-4 shrink-0 items-center justify-center rounded-full " + (on ? "bg-ink" : "shadow-[inset_0_0_0_1.5px_var(--line-strong)]")}>
                        <span className={"size-1.5 rounded-full bg-canvas transition-transform " + (on ? "scale-100" : "scale-0")} />
                      </span>
                      <span className={"text-[13px] " + (on ? "text-ink" : "text-ink-2")}>{option}</span>
                    </button>
                  );
                })}
                <input value={current} onChange={(e) => setAnswers((a) => ({ ...a, [question.id]: e.target.value }))}
                  placeholder="Başka bir cevap yaz…" className="mt-1 min-w-0 rounded-control bg-field px-2.5 py-2 text-[13px] text-ink outline-none placeholder:text-ink-3" />
              </div>
            ) : (
              <textarea autoFocus value={current} onChange={(e) => setAnswers((a) => ({ ...a, [question.id]: e.target.value }))}
                placeholder="Cevabını yaz…" rows={3} className="mt-3 w-full resize-none rounded-control bg-field px-2.5 py-2 text-[13px] text-ink outline-none placeholder:text-ink-3" />
            )}
          </div>
        )}

        <div className="primitive-card-footer flex items-center justify-between">
          <span className="text-[11px] text-ink-3">AI sorusu · {qi + 1}/{questions.length}</span>
          {!sent && (
            <button type="button" disabled={!hasAnswer}
              onClick={last ? submit : () => setQi((n) => n + 1)}
              className="flex size-7 items-center justify-center rounded-[8px] transition-transform enabled:active:scale-[0.96] disabled:opacity-40"
              style={{ background: hasAnswer ? "var(--ink)" : "var(--field)", color: hasAnswer ? "var(--surface)" : "var(--ink-3)" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
