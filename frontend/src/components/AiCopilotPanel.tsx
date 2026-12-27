import { useState } from 'react';
import { Bot, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { aiAPI } from '../utils/api';
import type { AiCopilotResponse } from '../types';

const SUGGESTED_PROMPTS = [
  'How can I reduce concentration risk?',
  'Am I maximizing Section 80C tax savings?',
  'Which holding has the highest CAGR?',
];

export default function AiCopilotPanel() {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AiCopilotResponse | null>(null);

  const ask = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const { data } = await aiAPI.askCopilot(trimmed);
      setResponse(data);
    } catch {
      setResponse({
        summary: 'Unable to reach AI Copilot right now. Please try again.',
        recommendations: [],
        mode: 'error',
        estimatedPromptTokens: 0,
        guardrailTriggered: false,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-slate-50 p-5 shadow-sm dark:border-indigo-900/60 dark:from-indigo-950/30 dark:via-slate-900 dark:to-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              AI Portfolio Copilot
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              PII-guarded, token-optimized insights over your live holdings
            </p>
          </div>
        </div>
        {response && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <ShieldCheck className="h-3 w-3" />
            {response.mode}
          </span>
        )}
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => {
              setQuestion(prompt);
              void ask(prompt);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-800 dark:text-indigo-300 dark:hover:bg-slate-700"
          >
            <Sparkles className="h-3 w-3" />
            {prompt}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about concentration risk, CAGR, or Section 80C tax..."
          className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {loading ? 'Thinking...' : 'Ask'}
        </button>
      </form>

      {response && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-950/60">
          <p className="leading-relaxed text-slate-800 dark:text-slate-200">{response.summary}</p>
          {response.recommendations.length > 0 && (
            <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
              {response.recommendations.map((rec, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
