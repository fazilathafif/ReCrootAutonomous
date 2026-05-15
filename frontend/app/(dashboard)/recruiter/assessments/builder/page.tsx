'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, Trash2, ChevronUp, ChevronDown, CheckCircle2, BookOpen, ArrowLeft, GripVertical, Code2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type QuestionType = 'MCQ' | 'TRUE_FALSE' | 'CODING';

interface QuestionDraft {
  id: string;
  type: QuestionType;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  points: number;
  codeStarter: string;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

const QUESTION_TYPES: { value: QuestionType; label: string }[] = [
  { value: 'MCQ', label: 'Multiple Choice' },
  { value: 'TRUE_FALSE', label: 'True / False' },
  { value: 'CODING', label: 'Coding Challenge' },
];

function newQuestion(): QuestionDraft {
  return {
    id: crypto.randomUUID(),
    type: 'MCQ',
    question: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    explanation: '',
    points: 1,
    codeStarter: '',
  };
}

export default function AssessmentBuilderPage() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [linkedJob, setLinkedJob] = useState('');
  const [duration, setDuration] = useState(20);
  const [passingScore, setPassingScore] = useState(70);
  const [questions, setQuestions] = useState<QuestionDraft[]>([newQuestion()]);
  const [expandedQ, setExpandedQ] = useState<string | null>(questions[0]?.id ?? null);
  const [saved, setSaved] = useState(false);

  function addQuestion() {
    const q = newQuestion();
    setQuestions((qs) => [...qs, q]);
    setExpandedQ(q.id);
  }

  function removeQuestion(id: string) {
    setQuestions((qs) => qs.filter((q) => q.id !== id));
  }

  function updateQuestion(id: string, field: keyof QuestionDraft, value: any) {
    setQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, [field]: value } : q)));
  }

  function updateOption(qId: string, idx: number, value: string) {
    setQuestions((qs) =>
      qs.map((q) => {
        if (q.id !== qId) return q;
        const opts = [...q.options] as [string, string, string, string];
        opts[idx] = value;
        return { ...q, options: opts };
      })
    );
  }

  function moveQuestion(id: string, dir: 'up' | 'down') {
    setQuestions((qs) => {
      const idx = qs.findIndex((q) => q.id === id);
      if (dir === 'up' && idx === 0) return qs;
      if (dir === 'down' && idx === qs.length - 1) return qs;
      const next = [...qs];
      const swap = dir === 'up' ? idx - 1 : idx + 1;
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
  }

  function handleSave(publish: boolean) {
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const isValid = title.trim() && duration > 0 && questions.every((q) => {
    if (!q.question.trim()) return false;
    if (q.type === 'MCQ') return q.options.every((o) => o.trim());
    if (q.type === 'TRUE_FALSE') return true;
    if (q.type === 'CODING') return true;
    return false;
  });

  return (
    <div className="space-y-6 animate-slide-up max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/recruiter/assessments" className="text-slate-400 hover:text-slate-600 transition-colors">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{title || 'New Assessment'}</h1>
          <p className="text-sm text-slate-500">{questions.length} question{questions.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {saved && (
            <span className="flex items-center gap-1 text-xs text-emerald-600 animate-fade-in">
              <CheckCircle2 size={13} /> Saved
            </span>
          )}
          <button onClick={() => handleSave(false)} className="btn-secondary">Save Draft</button>
          <button onClick={() => handleSave(true)} disabled={!isValid} className="btn-primary disabled:opacity-50">
            Publish
          </button>
        </div>
      </div>

      {/* Settings card */}
      <div className="card p-6 space-y-4">
        <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <BookOpen size={15} className="text-primary-500" /> Assessment Settings
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Title <span className="text-red-400">*</span></label>
            <input className="input" placeholder="e.g. JavaScript Fundamentals" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Description</label>
            <textarea className="input h-20 resize-none" placeholder="What this assessment tests…" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Linked Job</label>
            <select className="input" value={linkedJob} onChange={(e) => setLinkedJob(e.target.value)}>
              <option value="">None (standalone)</option>
              <option value="job_1">Senior Full-Stack Engineer</option>
              <option value="job_2">Product Designer</option>
              <option value="job_3">DevOps Engineer</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Duration (min)</label>
              <input type="number" min={5} max={180} className="input" value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Passing Score (%)</label>
              <input type="number" min={0} max={100} className="input" value={passingScore} onChange={(e) => setPassingScore(Number(e.target.value))} />
            </div>
          </div>
        </div>
      </div>

      {/* Questions */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900 dark:text-white">Questions <span className="text-slate-400 font-normal text-sm">({questions.length})</span></h2>
          <button onClick={addQuestion} className="btn-secondary text-xs">
            <Plus size={13} /> Add Question
          </button>
        </div>

        {questions.map((q, qi) => {
          const isOpen = expandedQ === q.id;
          return (
            <div key={q.id} className={cn('card overflow-hidden transition-shadow', isOpen ? 'shadow-md' : '')}>
              {/* Question header */}
              <button
                className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                onClick={() => setExpandedQ(isOpen ? null : q.id)}
              >
                <GripVertical size={14} className="text-slate-300 flex-shrink-0" />
                <span className="w-6 h-6 bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 rounded-md flex items-center justify-center text-xs font-bold flex-shrink-0">
                  {qi + 1}
                </span>
                <span className="flex-1 text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                  {q.question || <span className="text-slate-400 italic">Untitled question</span>}
                </span>
                <span className="text-xs text-slate-400 flex-shrink-0 mr-2">
                  {q.type === 'MCQ' ? 'MCQ' : q.type === 'TRUE_FALSE' ? 'T/F' : <span className="flex items-center gap-1"><Code2 size={11} /> Code</span>}
                </span>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={(e) => { e.stopPropagation(); moveQuestion(q.id, 'up'); }} className="p-1 text-slate-400 hover:text-slate-600 transition-colors" title="Move up">
                    <ChevronUp size={14} />
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); moveQuestion(q.id, 'down'); }} className="p-1 text-slate-400 hover:text-slate-600 transition-colors" title="Move down">
                    <ChevronDown size={14} />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); removeQuestion(q.id); }}
                    className="p-1 text-slate-400 hover:text-red-500 transition-colors ml-1"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </button>

              {/* Question editor */}
              {isOpen && (
                <div className="px-5 pb-5 space-y-4 border-t border-slate-100 dark:border-slate-700 pt-4">
                  {/* Type selector */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Question Type</label>
                    <div className="flex gap-2">
                      {QUESTION_TYPES.map((t) => (
                        <button
                          key={t.value}
                          type="button"
                          onClick={() => updateQuestion(q.id, 'type', t.value)}
                          className={cn(
                            'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                            q.type === t.value
                              ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-slate-300'
                          )}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Question text <span className="text-red-400">*</span></label>
                    <textarea
                      className="input resize-none h-20"
                      placeholder="Enter your question…"
                      value={q.question}
                      onChange={(e) => updateQuestion(q.id, 'question', e.target.value)}
                    />
                  </div>

                  {/* MCQ options */}
                  {q.type === 'MCQ' && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Answer options — click the radio to mark the correct answer</label>
                      <div className="space-y-2">
                        {q.options.map((opt, oi) => (
                          <div key={oi} className={cn('flex items-center gap-3 p-3 rounded-xl border transition-colors', q.correctIndex === oi ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/20' : 'border-slate-200 dark:border-slate-700')}>
                            <button
                              type="button"
                              onClick={() => updateQuestion(q.id, 'correctIndex', oi)}
                              className={cn('w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors', q.correctIndex === oi ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300 hover:border-emerald-400')}
                            >
                              {q.correctIndex === oi && <span className="w-2 h-2 bg-white rounded-full" />}
                            </button>
                            <span className="text-xs font-bold text-slate-400 w-4">{OPTION_LABELS[oi]}</span>
                            <input
                              className="flex-1 bg-transparent text-sm text-slate-700 dark:text-slate-200 outline-none placeholder:text-slate-300"
                              placeholder={`Option ${OPTION_LABELS[oi]}…`}
                              value={opt}
                              onChange={(e) => updateOption(q.id, oi, e.target.value)}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* True/False options */}
                  {q.type === 'TRUE_FALSE' && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Correct answer</label>
                      <div className="flex gap-3">
                        {['True', 'False'].map((label, idx) => (
                          <button
                            key={label}
                            type="button"
                            onClick={() => updateQuestion(q.id, 'correctIndex', idx)}
                            className={cn(
                              'flex-1 py-3 rounded-xl border-2 font-semibold text-sm transition-colors',
                              q.correctIndex === idx
                                ? idx === 0
                                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                                  : 'border-red-500 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-slate-300'
                            )}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Coding challenge */}
                  {q.type === 'CODING' && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                          <Code2 size={13} /> Starter Code (optional)
                        </label>
                        <textarea
                          className="input resize-none h-32 font-mono text-sm"
                          placeholder="// Starter code shown to candidates…"
                          value={q.codeStarter}
                          onChange={(e) => updateQuestion(q.id, 'codeStarter', e.target.value)}
                        />
                      </div>
                      <p className="text-xs text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-lg px-3 py-2">
                        Coding questions are manually reviewed and do not count toward the automated score.
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-3">
                    {q.type !== 'CODING' && (
                      <div className="col-span-2">
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Explanation (shown after submit)</label>
                        <input
                          className="input"
                          placeholder="Why this answer is correct…"
                          value={q.explanation}
                          onChange={(e) => updateQuestion(q.id, 'explanation', e.target.value)}
                        />
                      </div>
                    )}
                    <div className={cn(q.type === 'CODING' ? 'col-span-1' : '')}>
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Points</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        className="input"
                        value={q.points}
                        onChange={(e) => updateQuestion(q.id, 'points', Number(e.target.value))}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        <button onClick={addQuestion} className="w-full py-3 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-400 hover:border-primary-300 hover:text-primary-500 dark:hover:border-primary-700 dark:hover:text-primary-400 transition-colors flex items-center justify-center gap-2">
          <Plus size={15} /> Add another question
        </button>
      </div>
    </div>
  );
}
