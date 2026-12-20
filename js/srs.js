// Vocabulary Storage & SM-2 Spaced Repetition Flashcards + Mini-Quiz Engine

import { STARTER_VOCAB } from './data.js';

const VOCAB_KEY = 'keyla_vocab_v1';
const STATS_KEY = 'keyla_stats_v1';

const SRS_INTERVALS_MS = {
  1: 10 * 60 * 1000,         // 10 min
  2: 24 * 60 * 60 * 1000,    // 1 day
  3: 3 * 24 * 60 * 60 * 1000,// 3 days
  4: 7 * 24 * 60 * 60 * 1000,// 7 days
  5: 21 * 24 * 60 * 60 * 1000// 21 days (mastered)
};

export class VocabStore {
  constructor() {
    this.items = this.loadVocab();
    this.stats = this.loadStats();
  }

  loadVocab() {
    try {
      const raw = localStorage.getItem(VOCAB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore parse issues
    }
    return [...STARTER_VOCAB];
  }

  loadStats() {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore
    }
    return {
      streak: 1,
      lastStudyDate: new Date().toDateString(),
      totalReviews: 0,
      correctReviews: 0
    };
  }

  save() {
    localStorage.setItem(VOCAB_KEY, JSON.stringify(this.items));
    localStorage.setItem(STATS_KEY, JSON.stringify(this.stats));
  }

  hasWord(word, targetLang) {
    const norm = word.trim().toLowerCase();
    return this.items.some(
      (item) => item.word.toLowerCase() === norm && item.targetLang === targetLang
    );
  }

  addWord({ word, meaning, sourceLang, targetLang, context }) {
    const cleanWord = word.trim();
    if (!cleanWord) return null;

    const existing = this.items.find(
      (i) => i.word.toLowerCase() === cleanWord.toLowerCase() && i.targetLang === targetLang
    );
    if (existing) {
      if (meaning && existing.meaning !== meaning) existing.meaning = meaning;
      if (context) existing.context = context;
      this.save();
      return { item: existing, created: false };
    }

    const item = {
      id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      word: cleanWord,
      meaning: meaning || 'Sin significado aún',
      sourceLang,
      targetLang,
      context: context || '',
      box: 1,
      nextReview: Date.now() - 1000,
      createdAt: Date.now()
    };
    this.items.unshift(item);
    this.save();
    return { item, created: true };
  }

  removeWord(id) {
    this.items = this.items.filter((i) => i.id !== id);
    this.save();
  }

  getDueItems() {
    const now = Date.now();
    return this.items.filter((i) => (i.nextReview || 0) <= now);
  }

  getMasteredCount() {
    return this.items.filter((i) => i.box >= 4).length;
  }

  rateCard(id, rating) {
    const card = this.items.find((i) => i.id === id);
    if (!card) return;

    this.stats.totalReviews++;
    if (rating === 'again') {
      card.box = 1;
      card.nextReview = Date.now() + 60 * 1000; // 1 min
    } else if (rating === 'hard') {
      this.stats.correctReviews++;
      card.box = Math.max(1, card.box);
      card.nextReview = Date.now() + 12 * 60 * 60 * 1000; // 12h
    } else if (rating === 'good') {
      this.stats.correctReviews++;
      card.box = Math.min(5, (card.box || 1) + 1);
      card.nextReview = Date.now() + SRS_INTERVALS_MS[card.box];
    } else if (rating === 'easy') {
      this.stats.correctReviews++;
      card.box = Math.min(5, (card.box || 1) + 2);
      card.nextReview = Date.now() + SRS_INTERVALS_MS[card.box];
    }

    const today = new Date().toDateString();
    if (this.stats.lastStudyDate !== today) {
      this.stats.streak = (this.stats.streak || 0) + 1;
      this.stats.lastStudyDate = today;
    }

    this.save();
  }

  getAccuracy() {
    if (!this.stats.totalReviews) return 100;
    return Math.round((this.stats.correctReviews / this.stats.totalReviews) * 100);
  }

  exportJson() {
    return JSON.stringify({ vocab: this.items, stats: this.stats }, null, 2);
  }

  importJson(jsonText) {
    const data = JSON.parse(jsonText);
    const incoming = Array.isArray(data) ? data : data.vocab;
    if (!Array.isArray(incoming)) throw new Error('Formato JSON no válido.');
    const existingIds = new Set(this.items.map((i) => i.word.toLowerCase()));
    let added = 0;
    for (const raw of incoming) {
      if (!raw?.word) continue;
      if (existingIds.has(String(raw.word).toLowerCase())) continue;
      this.items.unshift({
        id: raw.id || `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        word: String(raw.word),
        meaning: String(raw.meaning || ''),
        sourceLang: raw.sourceLang || 'es',
        targetLang: raw.targetLang || 'en',
        context: raw.context || '',
        box: Number(raw.box) || 1,
        nextReview: Number(raw.nextReview) || Date.now(),
        createdAt: Number(raw.createdAt) || Date.now()
      });
      existingIds.add(String(raw.word).toLowerCase());
      added++;
    }
    this.save();
    return added;
  }

  reset() {
    this.items = [...STARTER_VOCAB];
    this.stats = {
      streak: 1,
      lastStudyDate: new Date().toDateString(),
      totalReviews: 0,
      correctReviews: 0
    };
    this.save();
  }
}

/**
 * Generates a multiple-choice mini-quiz question from the user's vocabulary
 */
export function buildQuizQuestion(allItems, focusItem) {
  const fallbackDistractors = [
    'reunión', 'mañana', 'archivo', 'café', 'rápido', 'horario', 'tarde', 'mensaje', 'aprender'
  ];

  const pool = allItems
    .filter((i) => i.id !== focusItem.id && i.meaning && i.meaning !== focusItem.meaning)
    .map((i) => i.meaning);

  const uniqueDistractors = [];
  for (const cand of [...pool, ...fallbackDistractors]) {
    if (cand.toLowerCase() !== focusItem.meaning.toLowerCase() && !uniqueDistractors.includes(cand)) {
      uniqueDistractors.push(cand);
    }
    if (uniqueDistractors.length === 3) break;
  }

  const options = [focusItem.meaning, ...uniqueDistractors].sort(() => Math.random() - 0.5);
  return {
    card: focusItem,
    options,
    correctAnswer: focusItem.meaning
  };
}
