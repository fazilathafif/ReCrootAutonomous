'use client';

import { useState, useEffect, useRef } from 'react';
import { Sparkles, Send, Loader2, Bot, User, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Message { role: 'user' | 'assistant'; content: string; streaming?: boolean }

const WELCOME = "Hi! I'm your AI career coach. I'm here to help you with interview prep, career growth, salary negotiation, application tips, and more. What's on your mind today?";

const STARTERS = [
  'How do I prepare for a technical interview?',
  'Help me improve my elevator pitch',
  'How should I negotiate my salary offer?',
  'What skills should I develop next?',
];

export default function CareerCoachPage() {
  const [messages, setMessages] = useState<Message[]>([{ role: 'assistant', content: WELCOME }]);
  const [input, setInput] = useState('');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send(text: string) {
    if (!text.trim() || sending) return;
    const userMsg = text.trim();
    setInput('');
    setSending(true);
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);

    // Add streaming placeholder
    setMessages(prev => [...prev, { role: 'assistant', content: '', streaming: true }]);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api'}/coaching/chat`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify({ message: userMsg, sessionId }),
        }
      );

      if (!res.ok || !res.body) {
        setMessages(prev => prev.map((m, i) => i === prev.length - 1 ? { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' } : m));
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const payload = JSON.parse(line.slice(6));
            if (payload.text) {
              setMessages(prev => prev.map((m, i) =>
                i === prev.length - 1 ? { ...m, content: m.content + payload.text } : m
              ));
            }
            if (payload.done) {
              setSessionId(payload.sessionId);
              setMessages(prev => prev.map((m, i) => i === prev.length - 1 ? { ...m, streaming: false } : m));
            }
            if (payload.error) {
              setMessages(prev => prev.map((m, i) => i === prev.length - 1 ? { role: 'assistant', content: payload.error } : m));
            }
          } catch { /* ignore parse errors */ }
        }
      }
    } catch {
      setMessages(prev => prev.map((m, i) => i === prev.length - 1 ? { role: 'assistant', content: 'Connection error. Please try again.' } : m));
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  }

  function resetChat() {
    setMessages([{ role: 'assistant', content: WELCOME }]);
    setSessionId(null);
    setInput('');
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between px-1 pb-3 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-brand-600 to-primary-700 rounded-xl flex items-center justify-center shadow-sm">
            <Sparkles size={18} className="text-white" />
          </div>
          <div>
            <h1 className="font-bold text-slate-900 dark:text-white">AI Career Coach</h1>
            <p className="text-xs text-slate-400">Powered by Claude · Always available</p>
          </div>
        </div>
        <button
          onClick={resetChat}
          className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          title="New conversation"
        >
          <RefreshCw size={15} />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pb-4 pr-1">
        {messages.map((msg, i) => (
          <div key={i} className={cn('flex gap-3', msg.role === 'user' ? 'flex-row-reverse' : 'flex-row')}>
            {/* Avatar */}
            <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 self-end',
              msg.role === 'user'
                ? 'bg-primary-600'
                : 'bg-gradient-to-br from-brand-600 to-primary-700'
            )}>
              {msg.role === 'user' ? <User size={14} className="text-white" /> : <Bot size={14} className="text-white" />}
            </div>

            {/* Bubble */}
            <div className={cn('max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed',
              msg.role === 'user'
                ? 'bg-primary-600 text-white rounded-br-sm'
                : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 shadow-sm border border-slate-100 dark:border-slate-700 rounded-bl-sm'
            )}>
              {msg.content || (msg.streaming && (
                <span className="flex items-center gap-1.5 text-slate-400">
                  <Loader2 size={12} className="animate-spin" /> Thinking…
                </span>
              ))}
              {msg.streaming && msg.content && (
                <span className="inline-block w-0.5 h-4 bg-primary-500 ml-0.5 animate-pulse" />
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Conversation starters (only on first load) */}
      {messages.length === 1 && (
        <div className="flex-shrink-0 mb-3">
          <p className="text-xs text-slate-400 mb-2 px-1">Suggested topics</p>
          <div className="flex flex-wrap gap-2">
            {STARTERS.map(s => (
              <button
                key={s}
                onClick={() => send(s)}
                className="px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-full hover:border-primary-400 hover:text-primary-700 dark:hover:text-primary-300 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="flex-shrink-0">
        <div className="flex items-end gap-2 p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <textarea
            ref={inputRef}
            className="flex-1 resize-none bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none max-h-32 min-h-[1.5rem]"
            placeholder="Ask your career coach anything…"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            rows={1}
            disabled={sending}
          />
          <button
            onClick={() => send(input)}
            disabled={!input.trim() || sending}
            className={cn(
              'w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all',
              input.trim() && !sending
                ? 'bg-primary-600 hover:bg-primary-700 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-700 text-slate-400 cursor-not-allowed'
            )}
          >
            {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
          </button>
        </div>
        <p className="text-xs text-center text-slate-300 dark:text-slate-600 mt-1.5">Press Enter to send · Shift+Enter for new line</p>
      </div>
    </div>
  );
}
