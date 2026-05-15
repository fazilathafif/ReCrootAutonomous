'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, XCircle, Clock, ChevronLeft, ChevronRight, Zap, AlertTriangle, Loader2, Code2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { assessmentsApi } from '@/lib/api';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Question {
  id: string;
  order: number;
  question: string;
  options: string[];
  type?: 'MCQ' | 'TRUE_FALSE' | 'CODING';
  codeStarter?: string | null;
}

interface GradedAnswer {
  questionId: string;
  selectedIndex: number | null;
  codeAnswer?: string | null;
  isCorrect: boolean | null;
  correctIndex: number | null;
  explanation: string | null;
}

interface Result {
  score: number;
  passed: boolean;
  passingScore: number;
  totalQuestions: number;
  correctAnswers: number;
  timeTaken: number;
  gradedAnswers: GradedAnswer[];
  questions: Question[];
}

interface AssessmentData {
  id: string;
  title: string;
  duration: number;
  passingScore: number;
  questions: Question[];
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function TakeAssessmentPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [assessment, setAssessment] = useState<AssessmentData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [codeAnswers, setCodeAnswers] = useState<Record<string, string>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [started, setStarted] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const startTimeRef = useRef<number>(Date.now());

  // Load assessment on mount
  useEffect(() => {
    assessmentsApi.start(id)
      .then(({ data }) => {
        setAssessment({
          id,
          title: data.template.title,
          duration: data.template.duration,
          passingScore: data.template.passingScore,
          questions: data.questions,
        });
        setTimeLeft(data.template.duration * 60);
      })
      .catch((err: any) => {
        setLoadError(err.response?.data?.error ?? 'Failed to load assessment');
      });
  }, [id]);

  // Timer
  useEffect(() => {
    if (!started || result) return;
    const interval = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(interval);
          handleSubmit(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [started, result]);

  function selectAnswer(questionId: string, index: number) {
    setAnswers((prev) => ({ ...prev, [questionId]: index }));
  }

  function setCode(questionId: string, code: string) {
    setCodeAnswers((prev) => ({ ...prev, [questionId]: code }));
  }

  const handleSubmit = useCallback(
    async (autoSubmit = false) => {
      if (!assessment) return;
      setSubmitting(true);
      setShowConfirm(false);

      const allAnswers = assessment.questions.map((q) => {
        if (q.type === 'CODING') {
          return { questionId: q.id, codeAnswer: codeAnswers[q.id] ?? '' };
        }
        return { questionId: q.id, selectedIndex: answers[q.id] ?? 0 };
      });

      try {
        const { data } = await assessmentsApi.submit(id, { answers: allAnswers });
        setResult({
          score: data.score,
          passed: data.passed,
          passingScore: data.passingScore,
          totalQuestions: data.totalQuestions,
          correctAnswers: data.correctAnswers,
          timeTaken: data.timeTaken ?? Math.round((Date.now() - startTimeRef.current) / 1000),
          gradedAnswers: data.gradedAnswers,
          questions: data.questions,
        });
      } catch (err: any) {
        console.error('Submit failed', err);
      } finally {
        setSubmitting(false);
      }
    },
    [answers, codeAnswers, assessment, id]
  );

  // ── Loading ────────────────────────────────────────────────────────────────
  if (!assessment && !loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex items-center gap-3 text-slate-500">
          <Loader2 size={20} className="animate-spin" />
          <span className="text-sm">Loading assessment…</span>
        </div>
      </div>
    );
  }

  // ── Error ──────────────────────────────────────────────────────────────────
  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="card p-10 max-w-sm w-full text-center space-y-4">
          <XCircle size={40} className="text-red-400 mx-auto" />
          <div>
            <h2 className="font-bold text-slate-900 dark:text-white">Cannot Load Assessment</h2>
            <p className="text-sm text-slate-500 mt-1">{loadError}</p>
          </div>
          <button onClick={() => router.push('/candidate/assessments')} className="btn-secondary w-full justify-center">
            Back to Assessments
          </button>
        </div>
      </div>
    );
  }

  const { questions } = assessment!;
  const answeredCount = questions.filter((q) =>
    q.type === 'CODING' ? (codeAnswers[q.id] ?? '').trim() !== '' : answers[q.id] !== undefined
  ).length;
  const q = questions[current];
  const isTimeLow = timeLeft < 120 && started && !result;

  // ── Pre-start screen ───────────────────────────────────────────────────────
  if (!started) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
        <div className="card p-10 max-w-lg w-full text-center space-y-6 animate-slide-up">
          <div className="w-16 h-16 bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl flex items-center justify-center mx-auto shadow-lg">
            <Zap size={28} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{assessment!.title}</h1>
            <p className="text-slate-500 mt-2 text-sm">Complete this assessment to move forward in your application.</p>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            {[
              { label: 'Questions', value: questions.length },
              { label: 'Time Limit', value: `${assessment!.duration}m` },
              { label: 'Passing Score', value: `${assessment!.passingScore}%` },
            ].map((s) => (
              <div key={s.label} className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3">
                <div className="text-xl font-bold text-slate-900 dark:text-white">{s.value}</div>
                <div className="text-xs text-slate-500 mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 text-left">
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1 flex items-center gap-1">
              <AlertTriangle size={12} /> Before you begin
            </p>
            <ul className="text-xs text-amber-700 dark:text-amber-400 space-y-1 list-disc pl-4">
              <li>The timer starts when you click Start</li>
              <li>Navigate freely between questions</li>
              <li>The exam auto-submits when time runs out</li>
            </ul>
          </div>
          <button
            onClick={() => { setStarted(true); startTimeRef.current = Date.now(); }}
            className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-base transition-colors"
          >
            Start Assessment
          </button>
        </div>
      </div>
    );
  }

  // ── Results screen ─────────────────────────────────────────────────────────
  if (result) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-10 px-4">
        <div className="max-w-2xl mx-auto space-y-6 animate-slide-up">
          <div className={cn('card p-8 text-center', result.passed ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20' : 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20')}>
            <div className="text-5xl mb-3">{result.passed ? '🎉' : '📚'}</div>
            <h2 className={cn('text-2xl font-bold', result.passed ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300')}>
              {result.passed ? 'You Passed!' : 'Keep Practicing'}
            </h2>
            <p className="text-slate-500 text-sm mt-1">{assessment!.title}</p>
            <div className="mt-6 flex items-center justify-center gap-8">
              <div>
                <div className={cn('text-5xl font-black', result.passed ? 'text-emerald-600' : 'text-red-500')}>{result.score}%</div>
                <div className="text-xs text-slate-500 mt-1">Your Score</div>
              </div>
              <div className="w-px h-14 bg-slate-200 dark:bg-slate-700" />
              <div className="text-center">
                <div className="text-2xl font-bold text-slate-700 dark:text-slate-200">{result.correctAnswers}/{result.totalQuestions}</div>
                <div className="text-xs text-slate-500 mt-1">Correct</div>
              </div>
              <div className="w-px h-14 bg-slate-200 dark:bg-slate-700" />
              <div className="text-center">
                <div className="text-2xl font-bold text-slate-700 dark:text-slate-200">{Math.floor(result.timeTaken / 60)}m {result.timeTaken % 60}s</div>
                <div className="text-xs text-slate-500 mt-1">Time Taken</div>
              </div>
            </div>
            <div className="mt-4 text-xs text-slate-400">Passing score: {result.passingScore}%</div>
          </div>

          <div className="card p-6">
            <h3 className="font-semibold text-slate-900 dark:text-white mb-4">Question Review</h3>
            <div className="space-y-4">
              {result.gradedAnswers.map((ga, i) => {
                const qData = result.questions.find((q) => q.id === ga.questionId)!;
                const isCoding = qData?.type === 'CODING';
                return (
                  <div key={ga.questionId} className={cn('p-4 rounded-xl border',
                    isCoding ? 'border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-900/10'
                    : ga.isCorrect ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/10'
                    : 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/10')}>
                    <div className="flex items-start gap-3">
                      {isCoding ? (
                        <Code2 size={16} className="text-brand-500 flex-shrink-0 mt-0.5" />
                      ) : ga.isCorrect ? (
                        <CheckCircle2 size={16} className="text-emerald-500 flex-shrink-0 mt-0.5" />
                      ) : (
                        <XCircle size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
                          Q{i + 1}. {qData?.question}
                        </p>
                        {isCoding ? (
                          <div className="space-y-1 text-xs">
                            <p className="text-primary-600 dark:text-primary-400 font-medium">Coding response — pending manual review</p>
                            {ga.codeAnswer && (
                              <pre className="mt-2 p-2 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs text-slate-700 dark:text-slate-300 overflow-auto max-h-40 whitespace-pre-wrap">{ga.codeAnswer}</pre>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1 text-xs">
                            {!ga.isCorrect && ga.selectedIndex !== null && qData?.options && (
                              <p className="text-red-600 dark:text-red-400">
                                Your answer: <span className="font-semibold">{OPTION_LABELS[ga.selectedIndex]}. {qData.options[ga.selectedIndex]}</span>
                              </p>
                            )}
                            {ga.correctIndex !== null && qData?.options && (
                              <p className="text-emerald-600 dark:text-emerald-400">
                                Correct answer: <span className="font-semibold">{OPTION_LABELS[ga.correctIndex]}. {qData.options[ga.correctIndex]}</span>
                              </p>
                            )}
                            {ga.explanation && (
                              <p className="text-slate-500 italic mt-1">{ga.explanation}</p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button onClick={() => router.push('/candidate/assessments')} className="w-full py-2.5 btn-secondary justify-center">
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // ── Exam screen ────────────────────────────────────────────────────────────
  const qType = q.type ?? 'MCQ';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      {/* Top bar */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 bg-gradient-to-br from-primary-500 to-primary-600 rounded-lg flex items-center justify-center">
            <Zap size={13} className="text-white" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">{assessment!.title}</p>
            <p className="text-xs text-slate-400">Question {current + 1} of {questions.length}</p>
          </div>
        </div>

        <div className={cn('flex items-center gap-2 px-4 py-2 rounded-xl font-mono font-bold text-sm', isTimeLow ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 animate-pulse' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300')}>
          <Clock size={14} />
          {formatTime(timeLeft)}
        </div>
      </header>

      {/* Progress dots */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 px-6 py-2">
        <div className="flex gap-1.5 max-w-2xl mx-auto">
          {questions.map((qItem, i) => {
            const isAnswered = qItem.type === 'CODING'
              ? (codeAnswers[qItem.id] ?? '').trim() !== ''
              : answers[qItem.id] !== undefined;
            return (
              <button
                key={qItem.id}
                onClick={() => setCurrent(i)}
                className={cn(
                  'flex-1 h-1.5 rounded-full transition-all',
                  i === current ? 'bg-primary-500' : isAnswered ? 'bg-primary-200 dark:bg-primary-800' : 'bg-slate-200 dark:bg-slate-700'
                )}
              />
            );
          })}
        </div>
        <p className="text-center text-xs text-slate-400 mt-1.5">{answeredCount} of {questions.length} answered</p>
      </div>

      {/* Question */}
      <main className="flex-1 flex items-start justify-center px-4 py-10">
        <div className="w-full max-w-2xl animate-fade-in" key={q.id}>
          <div className="card p-8">
            <div className="flex items-center gap-2 mb-5">
              <span className="w-7 h-7 bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0">
                {current + 1}
              </span>
              <span className="text-xs text-slate-400 font-medium">
                {qType === 'MCQ' ? 'Multiple Choice — select one answer'
                  : qType === 'TRUE_FALSE' ? 'True or False'
                  : 'Coding Challenge — write your solution'}
              </span>
            </div>

            <h2 className="text-lg font-semibold text-slate-900 dark:text-white leading-relaxed mb-7">
              {q.question}
            </h2>

            {/* MCQ options */}
            {qType === 'MCQ' && (
              <div className="space-y-3">
                {q.options.map((opt, idx) => {
                  const selected = answers[q.id] === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => selectAnswer(q.id, idx)}
                      className={cn(
                        'w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all',
                        selected
                          ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/30 dark:border-primary-500'
                          : 'border-slate-200 dark:border-slate-700 hover:border-primary-200 dark:hover:border-primary-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      )}
                    >
                      <span className={cn(
                        'w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold flex-shrink-0 transition-colors',
                        selected ? 'bg-primary-500 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                      )}>
                        {OPTION_LABELS[idx]}
                      </span>
                      <span className={cn('text-sm font-medium', selected ? 'text-primary-900 dark:text-primary-100' : 'text-slate-700 dark:text-slate-200')}>
                        {opt}
                      </span>
                      {selected && <CheckCircle2 size={16} className="text-primary-500 ml-auto flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* True/False options */}
            {qType === 'TRUE_FALSE' && (
              <div className="grid grid-cols-2 gap-4">
                {['True', 'False'].map((label, idx) => {
                  const selected = answers[q.id] === idx;
                  return (
                    <button
                      key={label}
                      onClick={() => selectAnswer(q.id, idx)}
                      className={cn(
                        'py-6 rounded-2xl border-2 font-bold text-lg transition-all',
                        selected
                          ? idx === 0
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                            : 'border-red-500 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Coding challenge */}
            {qType === 'CODING' && (
              <div className="space-y-3">
                {q.codeStarter && (
                  <div className="rounded-xl bg-slate-100 dark:bg-slate-800 p-4">
                    <p className="text-xs font-semibold text-slate-500 mb-2 flex items-center gap-1.5">
                      <Code2 size={12} /> Starter Code
                    </p>
                    <pre className="text-xs text-slate-700 dark:text-slate-300 font-mono whitespace-pre-wrap">{q.codeStarter}</pre>
                  </div>
                )}
                <textarea
                  className="w-full h-56 input resize-none font-mono text-sm"
                  placeholder="Write your solution here…"
                  value={codeAnswers[q.id] ?? ''}
                  onChange={(e) => setCode(q.id, e.target.value)}
                />
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Bottom nav */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between sticky bottom-0">
        <button
          onClick={() => setCurrent((c) => Math.max(0, c - 1))}
          disabled={current === 0}
          className="btn-secondary disabled:opacity-40"
        >
          <ChevronLeft size={16} /> Previous
        </button>

        <div className="flex items-center gap-3">
          {answeredCount === questions.length && (
            <button
              onClick={() => setShowConfirm(true)}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-sm transition-colors"
            >
              Submit All
            </button>
          )}
          {answeredCount < questions.length && (
            <span className="text-xs text-slate-400">{questions.length - answeredCount} question{questions.length - answeredCount > 1 ? 's' : ''} remaining</span>
          )}
        </div>

        <button
          onClick={() => setCurrent((c) => Math.min(questions.length - 1, c + 1))}
          disabled={current === questions.length - 1}
          className="btn-secondary disabled:opacity-40"
        >
          Next <ChevronRight size={16} />
        </button>
      </footer>

      {/* Confirm submit modal */}
      {showConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="card p-8 max-w-sm w-full text-center space-y-4 animate-slide-up">
            <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/40 rounded-2xl flex items-center justify-center mx-auto">
              <CheckCircle2 size={22} className="text-emerald-600" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">Submit Assessment?</h3>
              <p className="text-slate-500 text-sm mt-1">You have answered all {questions.length} questions. This action cannot be undone.</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowConfirm(false)} className="btn-secondary flex-1 justify-center">
                Review
              </button>
              <button
                onClick={() => handleSubmit(false)}
                disabled={submitting}
                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-sm transition-colors disabled:opacity-60"
              >
                {submitting ? 'Grading…' : 'Confirm Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
