import axios from "axios";
import type {
  Verse,
  SearchResult,
  ApiVerse,
  ApiSearchResponse,
} from "@/types/verse";

const API_BASE = process.env.TANZIL_API_BASE || "https://api.quran.com/api/v4";
const TRANSLATION_ID = 20; // Saheeh International
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

// ── In-memory cache ─────────────────────────────────────────────────

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCache<T>(key: string, data: T): void {
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

// ── Helpers ─────────────────────────────────────────────────────────

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").trim();
}

function parseVerseKey(key: string): { surah: number; verse: number } {
  const [s, v] = key.split(":");
  return { surah: Number(s), verse: Number(v) };
}

function mapApiVerse(v: ApiVerse): Verse {
  const translation = v.translations?.[0]?.text ?? "";
  return {
    verseKey: v.verse_key,
    surahNumber: parseVerseKey(v.verse_key).surah,
    verseNumber: v.verse_number,
    textArabic: v.text_uthmani ?? "",
    textEnglish: stripHtml(translation),
  };
}

// ── Public API ──────────────────────────────────────────────────────

/**
 * Fetch all verses for a range of surahs (inclusive).
 * Each surah is fetched in parallel.
 */
export async function fetchVersesByRange(
  surahStart: number,
  surahEnd: number
): Promise<Verse[]> {
  const cacheKey = `range:${surahStart}-${surahEnd}`;
  const cached = getCached<Verse[]>(cacheKey);
  if (cached) return cached;

  const promises: Promise<Verse[]>[] = [];

  for (let surah = surahStart; surah <= surahEnd; surah++) {
    promises.push(fetchChapterVerses(surah));
  }

  const results = await Promise.all(promises);
  const verses = results.flat();
  setCache(cacheKey, verses);
  return verses;
}

/**
 * Search for verses matching a keyword via the Quran.com search endpoint.
 */
export async function searchVersesByKeyword(
  keyword: string
): Promise<SearchResult[]> {
  const cacheKey = `search:${keyword.toLowerCase()}`;
  const cached = getCached<SearchResult[]>(cacheKey);
  if (cached) return cached;

  const { data } = await axios.get<ApiSearchResponse>(`${API_BASE}/search`, {
    params: {
      q: keyword,
      language: "en",
      translations: TRANSLATION_ID,
    },
  });

  const results: SearchResult[] = data.search.results.map((r) => ({
    verseKey: r.verse_key,
    verseId: r.verse_id,
    textArabic: r.text,
    textEnglish: stripHtml(r.translations[0]?.text ?? ""),
    highlighted: r.highlighted,
  }));

  setCache(cacheKey, results);
  return results;
}

/**
 * Fetch a single specific verse by surah and verse number.
 */
export async function getVerse(
  surah: number,
  verse: number
): Promise<Verse | null> {
  const verseKey = `${surah}:${verse}`;
  const cacheKey = `verse:${verseKey}`;
  const cached = getCached<Verse>(cacheKey);
  if (cached) return cached;

  try {
    const { data } = await axios.get<{ verse: ApiVerse }>(
      `${API_BASE}/verses/by_key/${verseKey}`,
      {
        params: {
          translations: TRANSLATION_ID,
          language: "en",
          fields: "text_uthmani",
        },
      }
    );

    const result = mapApiVerse(data.verse);
    setCache(cacheKey, result);
    return result;
  } catch (err: unknown) {
    if (axios.isAxiosError(err) && err.response?.status === 404) {
      return null;
    }
    throw err;
  }
}

// ── Internal ────────────────────────────────────────────────────────

async function fetchChapterVerses(surah: number): Promise<Verse[]> {
  const cacheKey = `chapter:${surah}`;
  const cached = getCached<Verse[]>(cacheKey);
  if (cached) return cached;

  const allVerses: Verse[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const { data } = await axios.get<{
      verses: ApiVerse[];
      pagination: { total_pages: number };
    }>(`${API_BASE}/verses/by_chapter/${surah}`, {
      params: {
        translations: TRANSLATION_ID,
        language: "en",
        fields: "text_uthmani",
        per_page: 50,
        page,
      },
    });

    totalPages = data.pagination.total_pages;
    allVerses.push(...data.verses.map(mapApiVerse));
    page++;
  }

  setCache(cacheKey, allVerses);
  return allVerses;
}
