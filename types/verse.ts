/** A single Quran verse with its English translation. */
export interface Verse {
  verseKey: string;        // e.g. "2:255"
  surahNumber: number;
  verseNumber: number;
  textArabic: string;      // Uthmani script
  textEnglish: string;     // Saheeh International translation
}

/** A search result returned by the Quran.com search endpoint. */
export interface SearchResult {
  verseKey: string;
  verseId: number;
  textArabic: string;
  textEnglish: string;
  highlighted: string | null;
}

// ── Raw API response shapes (internal use) ──────────────────────────

/** Shape of a verse object from /v4/verses/by_chapter */
export interface ApiVerse {
  id: number;
  verse_number: number;
  verse_key: string;
  hizb_number: number;
  rub_el_hizb_number: number;
  ruku_number: number;
  manzil_number: number;
  sajdah_number: number | null;
  page_number: number;
  juz_number: number;
  text_uthmani?: string;
  translations?: ApiTranslation[];
}

export interface ApiTranslation {
  id: number;
  resource_id: number;
  text: string;
}

/** Shape of the search response from /v4/search */
export interface ApiSearchResponse {
  search: {
    query: string;
    total_results: number;
    current_page: number;
    total_pages: number;
    results: ApiSearchResult[];
  };
}

export interface ApiSearchResult {
  verse_key: string;
  verse_id: number;
  text: string;
  highlighted: string | null;
  translations: {
    text: string;
    resource_id: number;
    name: string;
    language_name: string;
  }[];
}
