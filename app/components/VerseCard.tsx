"use client";

import { BookOpen, CheckCircle2, AlertCircle, MinusCircle } from "lucide-react";

interface VerseCardProps {
  citation: string;
  text: string;
  relevance_score: number;
  reasoning: string | null;
  rank: number;
}

export default function VerseCard({
  citation,
  text,
  relevance_score,
  reasoning,
  rank,
}: VerseCardProps) {
  // Score tiers
  const isHigh = relevance_score >= 70;
  const isMedium = relevance_score >= 40 && relevance_score < 70;

  const scoreBg = isHigh
    ? "bg-teal-500/15 text-teal-300 ring-teal-500/30"
    : isMedium
      ? "bg-yellow-500/15 text-yellow-300 ring-yellow-500/30"
      : "bg-red-500/10 text-red-300 ring-red-500/20";

  const ScoreIcon = isHigh
    ? CheckCircle2
    : isMedium
      ? AlertCircle
      : MinusCircle;

  const borderColor = isHigh
    ? "border-teal-500/25 hover:border-teal-500/40"
    : isMedium
      ? "border-yellow-500/20 hover:border-yellow-500/35"
      : "border-midnight-200/10 hover:border-midnight-200/20";

  return (
    <div
      className={`group relative rounded-xl border bg-midnight-950/60 p-5 backdrop-blur-sm transition-all duration-300 sm:p-6 ${borderColor}`}
    >
      {/* Top row: rank badge + citation + score */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* Rank number */}
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-500/10 text-xs font-bold text-teal-400">
            {rank}
          </span>

          {/* Citation pill */}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/10 px-3 py-1 text-sm font-semibold text-teal-400">
            <BookOpen className="h-3.5 w-3.5" />
            {citation}
          </span>
        </div>

        {/* Score badge */}
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${scoreBg}`}
        >
          <ScoreIcon className="h-3 w-3" />
          {relevance_score}%
        </span>
      </div>

      {/* Verse text */}
      <blockquote className="mb-4 border-l-2 border-teal-500/30 pl-4">
        <p className="font-serif text-lg leading-relaxed tracking-wide text-gray-100 sm:text-xl">
          &ldquo;{text}&rdquo;
        </p>
      </blockquote>

      {/* AI reasoning */}
      {reasoning && (
        <p className="text-sm leading-relaxed text-midnight-300">
          {reasoning}
        </p>
      )}

      {/* Source tag */}
      <div className="mt-3 flex items-center gap-1.5">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-teal-400/60" />
        <span className="text-xs text-midnight-400">From Quran</span>
      </div>
    </div>
  );
}
