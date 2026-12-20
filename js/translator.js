// Hybrid Translation Engine:
// 1. Instant local offline phrase/word translator (0ms latency, works anywhere)
// 2. Free live online translation via MyMemory public API (graceful fallback)
// 3. Optional AI Enhancement via Google Gemini or OpenAI (contextual tone + word map)

import { OFFLINE_PHRASES, ES_EN_DICT, EN_ES_DICT, LANGUAGES } from './data.js';

const translationCache = new Map();

function normalizeKey(text) {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function getLangName(code) {
  return LANGUAGES.find((l) => l.code === code)?.name || code.toUpperCase();
}

export function getSpeechLang(code) {
  return LANGUAGES.find((l) => l.code === code)?.speech || 'en-US';
}

/**
 * Instant offline translation using curated phrasebook + bilingual word mapper
 */
export function translateOffline(text, sourceLang, targetLang) {
  const clean = text.trim();
  if (!clean) return { translatedText: '', provider: 'offline', wordMap: {} };
  if (sourceLang === targetLang) return { translatedText: clean, provider: 'offline', wordMap: {} };

  const pair = `${sourceLang}->${targetLang}`;
  const norm = normalizeKey(clean);

  // Exact phrase match
  const exact = OFFLINE_PHRASES[pair]?.[norm];
  if (exact) {
    return {
      translatedText: exact,
      provider: 'offline',
      wordMap: buildLocalWordMap(exact, sourceLang, targetLang)
    };
  }

  // Word-by-word translation for ES <-> EN
  if (pair === 'es->en' || pair === 'en->es') {
    const dict = pair === 'es->en' ? ES_EN_DICT : EN_ES_DICT;
    const tokens = clean.match(/[\p{L}\p{N}''-]+|[^\p{L}\p{N}\s]+|\s+/gu) || [clean];
    const wordMap = {};
    let matchedCount = 0;

    const translated = tokens
      .map((tok) => {
        if (!/^[\p{L}]/u.test(tok)) return tok;
        const lower = tok.toLowerCase();
        const hit = dict[lower];
        if (hit) {
          matchedCount++;
          const out = tok[0] === tok[0].toUpperCase()
            ? hit.charAt(0).toUpperCase() + hit.slice(1)
            : hit;
          wordMap[hit.toLowerCase()] = lower;
          return out;
        }
        return tok;
      })
      .join('');

    return {
      translatedText: translated,
      provider: matchedCount > 0 ? 'offline' : 'offline-partial',
      wordMap
    };
  }

  // For other pairs when strictly offline, keep text readable with indicator
  return {
    translatedText: clean,
    provider: 'offline-fallback',
    wordMap: {}
  };
}

function buildLocalWordMap(translatedText, sourceLang, targetLang) {
  const map = {};
  const reverseDict = targetLang === 'en' && sourceLang === 'es'
    ? EN_ES_DICT
    : targetLang === 'es' && sourceLang === 'en'
      ? ES_EN_DICT
      : {};

  const words = translatedText.match(/[\p{L}''-]+/gu) || [];
  for (const w of words) {
    const key = w.toLowerCase();
    if (reverseDict[key]) {
      map[key] = reverseDict[key];
    }
  }
  return map;
}

/**
 * Free live translation using MyMemory public API with graceful fallback
 */
export async function translateFreeLive(text, sourceLang, targetLang, allowOnline = true) {
  const clean = text.trim();
  if (!clean) return { translatedText: '', provider: 'idle', wordMap: {} };
  if (sourceLang === targetLang) return { translatedText: clean, provider: 'same', wordMap: {} };

  const cacheKey = `free:${sourceLang}:${targetLang}:${clean}`;
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey);
  }

  // Always compute instant offline fallback first
  const offline = translateOffline(clean, sourceLang, targetLang);
  if (!allowOnline) {
    return offline;
  }

  // Exact curated phrase match is already high-quality and instant
  if (OFFLINE_PHRASES[`${sourceLang}->${targetLang}`]?.[normalizeKey(clean)]) {
    translationCache.set(cacheKey, offline);
    return offline;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3200);
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${encodeURIComponent(sourceLang)}|${encodeURIComponent(targetLang)}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const translatedText = data?.responseData?.translatedText;

    if (translatedText && typeof translatedText === 'string' && !translatedText.includes('MYMEMORY WARNING')) {
      const result = {
        translatedText: decodeHtmlEntities(translatedText),
        provider: 'free-online',
        wordMap: buildLocalWordMap(translatedText, sourceLang, targetLang)
      };
      translationCache.set(cacheKey, result);
      return result;
    }
  } catch {
    // Silent fallback to offline engine
  }

  return offline;
}

/**
 * Translate a single clicked word back to user's native language for saving to vocabulary
 */
export async function lookupWordMeaning(word, targetLang, nativeLang, allowOnline = true) {
  const clean = word.trim().toLowerCase().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  if (!clean) return '';

  if (targetLang === 'en' && nativeLang === 'es' && EN_ES_DICT[clean]) {
    return EN_ES_DICT[clean];
  }
  if (targetLang === 'es' && nativeLang === 'en' && ES_EN_DICT[clean]) {
    return ES_EN_DICT[clean];
  }

  const res = await translateFreeLive(clean, targetLang, nativeLang, allowOnline);
  if (res.translatedText && res.translatedText.toLowerCase() !== clean) {
    return res.translatedText.toLowerCase();
  }
  return `(${getLangName(nativeLang)})`;
}

/**
 * Contextual AI translation via Google Gemini or OpenAI (user-supplied API key)
 */
export async function translateWithAI({ text, sourceLang, targetLang, tone, provider, apiKey }) {
  const clean = text.trim();
  if (!clean) return null;
  if (!apiKey || provider === 'free') {
    throw new Error('Configura tu API key de Gemini u OpenAI en Ajustes para usar IA contextual.');
  }

  const cacheKey = `ai:${provider}:${sourceLang}:${targetLang}:${tone}:${clean}`;
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey);
  }

  const toneInstructions = {
    natural: 'natural, idiomatic everyday phrasing',
    casual: 'casual, friendly chat style',
    formal: 'polite, clear formal style',
    friendly: 'warm, approachable conversational style'
  };

  const prompt = [
    `Translate the following message from ${getLangName(sourceLang)} to ${getLangName(targetLang)}.`,
    `Use a ${toneInstructions[tone] || toneInstructions.natural}.`,
    `Return ONLY valid JSON with keys: "translation" (string) and "wordMap" (object mapping key lowercase words from the translation to short ${getLangName(sourceLang)} meanings).`,
    `Message: ${clean}`
  ].join('\n');

  let rawText = '';

  if (provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json'
        }
      })
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Gemini error (${res.status}): ${errBody.slice(0, 120)}`);
    }
    const data = await res.json();
    rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } else if (provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.3,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'You are Keyla, a concise bilingual keyboard translator. Return valid JSON only.' },
          { role: 'user', content: prompt }
        ]
      })
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`OpenAI error (${res.status}): ${errBody.slice(0, 120)}`);
    }
    const data = await res.json();
    rawText = data?.choices?.[0]?.message?.content || '';
  }

  let parsed = null;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const match = rawText.match(/\{[\s\S]*\}/);
    if (match) parsed = JSON.parse(match[0]);
  }

  const translatedText = parsed?.translation || rawText.trim();
  const wordMap = parsed?.wordMap && typeof parsed.wordMap === 'object' ? parsed.wordMap : {};

  const result = {
    translatedText,
    provider: provider === 'gemini' ? 'ai-gemini' : 'ai-openai',
    wordMap
  };
  translationCache.set(cacheKey, result);
  return result;
}

function decodeHtmlEntities(str) {
  const el = document.createElement('textarea');
  el.innerHTML = str;
  return el.value;
}
