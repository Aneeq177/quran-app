"use client";

import { useState, useRef } from "react";
import { Search, Loader2, AlertTriangle, BookOpenCheck } from "lucide-react";
import VerseCard from "./VerseCard";

// ── Types ───────────────────────────────────────────────────────────

interface VerseResult {
  surah: number;
  verse: number;
  text: string;
  citation: string;
  relevance_score: number;
  reasoning: string | null;
}

interface SearchResponse {
  question: string;
  verses: VerseResult[];
  fallback: boolean;
  fallbackMessage: string | null;
}

// ── Component ───────────────────────────────────────────────────────

export default function SearchInterface() {
  const [question, setQuestion] = useState("");
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || isLoading) return;

    setIsLoading(true);
    setError(null);
    setResponse(null);

    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });

      if (res.status === 429) {
        setError("You're sending requests too quickly. Please wait a moment.");
        return;
      }

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Search request failed.");
      }

      const data: SearchResponse = await res.json();
      setResponse(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit on Enter (without Shift)
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const hasResults = response && response.verses.length > 0;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-10 px-4 py-12 sm:py-20">
      {/* ── Hero ─────────────────────────────────────────────────── */}
      <div className="text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-teal-500/10 px-4 py-1.5 text-sm font-medium text-teal-400">
          <BookOpenCheck className="h-4 w-4" />
          AI-Powered Quranic Search
        </div>
        <h2 className="mb-3 text-3xl font-bold tracking-tight text-gray-100 sm:text-4xl">
          What would you like to
          <br />
          <span className="text-teal-400">learn from the Quran?</span>
        </h2>
        <p className="mx-auto max-w-md text-base text-midnight-300 sm:text-lg">
          Ask any question and discover relevant verses with AI-ranked
          relevance scores.
        </p>
      </div>

      {/* ── Search form ──────────────────────────────────────────── */}
      <form onSubmit={handleSubmit} className="w-full">
        <div className="relative rounded-xl border border-midnight-200/15 bg-midnight-950/60 p-1.5 backdrop-blur-sm transition-colors focus-within:border-teal-500/40">
          <textarea
            ref={textareaRef}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="e.g. What does the Quran say about patience in hardship?"
            rows={3}
            maxLength={500}
            disabled={isLoading}
            className="w-full resize-none rounded-lg bg-transparent px-4 py-3 font-sans text-base text-gray-100 placeholder-midnight-400 outline-none disabled:opacity-50"
          />

          <div className="flex items-center justify-between px-2 pb-1">
            {/* Character count */}
            <span className="text-xs text-midnight-500">
              {question.length}/500
            </span>

            {/* Submit button */}
            <button
              type="submit"
              disabled={isLoading || !question.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-teal-900/30 transition-all hover:bg-teal-500 hover:shadow-teal-900/40 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  Search
                </>
              )}
            </button>
          </div>
        </div>

        <p className="mt-2 text-center text-xs text-midnight-500">
          Press <kbd className="rounded border border-midnight-700 px-1.5 py-0.5 font-mono text-midnight-400">Enter</kbd> to
          search, <kbd className="rounded border border-midnight-700 px-1.5 py-0.5 font-mono text-midnight-400">Shift + Enter</kbd> for
          new line
        </p>
      </form>

      {/* ── Loading skeleton ─────────────────────────────────────── */}
      {isLoading && (
        <div className="flex w-full flex-col gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-midnight-200/10 bg-midnight-950/60 p-6"
            >
              <div className="mb-4 flex items-center gap-3">
                <div className="h-7 w-7 rounded-full bg-midnight-800 skeleton" />
                <div className="h-6 w-20 rounded-full bg-midnight-800 skeleton" />
              </div>
              <div className="space-y-2">
                <div className="h-4 w-full rounded bg-midnight-800 skeleton" />
                <div className="h-4 w-4/5 rounded bg-midnight-800 skeleton" />
                <div className="h-4 w-3/5 rounded bg-midnight-800 skeleton" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Error ────────────────────────────────────────────────── */}
      {error && (
        <div className="flex w-full items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
          <p className="text-sm text-red-300">{error}</p>
        </div>
      )}

      {/* ── Fallback message ─────────────────────────────────────── */}
      {response?.fallback && response.fallbackMessage && (
        <div className="flex w-full items-start gap-3 rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-yellow-400" />
          <p className="text-sm leading-relaxed text-yellow-200">
            {response.fallbackMessage}
          </p>
        </div>
      )}

      {/* ── Results ──────────────────────────────────────────────── */}
      {hasResults && !isLoading && (
        <div className="w-full">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-midnight-400">
              {response.verses.length} verse{response.verses.length !== 1 ? "s" : ""} found
            </h3>
            <span className="text-xs text-midnight-500">
              Ranked by relevance
            </span>
          </div>

          <div className="stagger-children flex flex-col gap-4">
            {response.verses.map((verse, index) => (
              <VerseCard
                key={verse.citation}
                citation={verse.citation}
                text={verse.text}
                relevance_score={verse.relevance_score}
                reasoning={verse.reasoning}
                rank={index + 1}
              />
            ))}
          </div>
        </div>
      )}

      {/* ── Empty state (after search, 0 results, not fallback) ── */}
      {response && response.verses.length === 0 && !response.fallback && !isLoading && (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <Search className="h-10 w-10 text-midnight-600" />
          <p className="text-midnight-400">
            No verses matched your query. Try different keywords.
          </p>
        </div>
      )}
    </div>
  );
}
