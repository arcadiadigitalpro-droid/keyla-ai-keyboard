package com.keyla.keyboard.data

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

class KeylaPrefs(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("keyla_android_prefs", Context.MODE_PRIVATE)

    var sourceLang: String
        get() = prefs.getString("source_lang", "es") ?: "es"
        set(value) = prefs.edit().putString("source_lang", value).apply()

    var targetLang: String
        get() = prefs.getString("target_lang", "en") ?: "en"
        set(value) = prefs.edit().putString("target_lang", value).apply()

    var geminiApiKey: String
        get() = prefs.getString("gemini_api_key", "") ?: ""
        set(value) = prefs.edit().putString("gemini_api_key", value.trim()).apply()

    var tone: String
        get() = prefs.getString("tone", "natural") ?: "natural"
        set(value) = prefs.edit().putString("tone", value).apply()

    var autoGeminiOnPause: Boolean
        get() = prefs.getBoolean("auto_gemini_pause", true)
        set(value) = prefs.edit().putBoolean("auto_gemini_pause", value).apply()

    // Voice preferences: "gemini" or "android"
    var voiceEngine: String
        get() = prefs.getString("voice_engine", "gemini") ?: "gemini"
        set(value) = prefs.edit().putString("voice_engine", value).apply()

    var geminiVoiceName: String
        get() = prefs.getString("gemini_voice_name", "Kore") ?: "Kore"
        set(value) = prefs.edit().putString("gemini_voice_name", value).apply()

    var geminiAccent: String
        get() = prefs.getString("gemini_accent", "us") ?: "us"
        set(value) = prefs.edit().putString("gemini_accent", value).apply()

    var androidVoiceName: String
        get() = prefs.getString("android_voice_name", "") ?: ""
        set(value) = prefs.edit().putString("android_voice_name", value).apply()

    var slowListening: Boolean
        get() = prefs.getBoolean("slow_listening", false)
        set(value) = prefs.edit().putBoolean("slow_listening", value).apply()

    var hapticFeedback: Boolean
        get() = prefs.getBoolean("haptic_feedback", true)
        set(value) = prefs.edit().putBoolean("haptic_feedback", value).apply()

    fun hasGeminiKey(): Boolean = geminiApiKey.isNotBlank()

    fun swapLanguages() {
        val oldSource = sourceLang
        sourceLang = targetLang
        targetLang = oldSource
    }

    // ==================== VOCABULARY STORAGE ====================
    fun getVocab(): MutableList<VocabWord> {
        val raw = prefs.getString("vocab_json", null)
        if (raw.isNullOrBlank()) {
            return mutableListOf(
                VocabWord(
                    id = "s1",
                    word = "schedule",
                    meaning = "horario / agenda",
                    sourceLang = "es",
                    targetLang = "en",
                    context = "Could you share the updated schedule?"
                ),
                VocabWord(
                    id = "s2",
                    word = "traveling",
                    meaning = "viajando",
                    sourceLang = "es",
                    targetLang = "en",
                    context = "When are you traveling to Mexico?"
                ),
                VocabWord(
                    id = "s3",
                    word = "afternoon",
                    meaning = "tarde",
                    sourceLang = "es",
                    targetLang = "en",
                    context = "Are we still on for coffee this afternoon?"
                )
            )
        }
        val list = mutableListOf<VocabWord>()
        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                list.add(
                    VocabWord(
                        id = o.optString("id", "w-$i"),
                        word = o.optString("word", ""),
                        meaning = o.optString("meaning", ""),
                        sourceLang = o.optString("sourceLang", "es"),
                        targetLang = o.optString("targetLang", "en"),
                        context = o.optString("context", ""),
                        box = o.optInt("box", 1),
                        nextReview = o.optLong("nextReview", System.currentTimeMillis()),
                        createdAt = o.optLong("createdAt", System.currentTimeMillis())
                    )
                )
            }
        } catch (_: Exception) {
        }
        return list
    }

    fun saveVocab(items: List<VocabWord>) {
        val arr = JSONArray()
        for (item in items) {
            val o = JSONObject()
            o.put("id", item.id)
            o.put("word", item.word)
            o.put("meaning", item.meaning)
            o.put("sourceLang", item.sourceLang)
            o.put("targetLang", item.targetLang)
            o.put("context", item.context)
            o.put("box", item.box)
            o.put("nextReview", item.nextReview)
            o.put("createdAt", item.createdAt)
            arr.put(o)
        }
        prefs.edit().putString("vocab_json", arr.toString()).apply()
    }

    fun hasWord(word: String, targetLang: String): Boolean {
        val clean = word.trim().lowercase()
        return getVocab().any { it.word.lowercase() == clean && it.targetLang == targetLang }
    }

    fun addOrUpdateWord(word: String, meaning: String, sourceLang: String, targetLang: String, context: String): Boolean {
        val clean = word.trim()
        if (clean.isEmpty()) return false
        val list = getVocab()
        val existingIdx = list.indexOfFirst { it.word.equals(clean, ignoreCase = true) && it.targetLang == targetLang }
        if (existingIdx >= 0) {
            val prev = list[existingIdx]
            list[existingIdx] = prev.copy(
                meaning = if (meaning.isNotBlank()) meaning else prev.meaning,
                context = if (context.isNotBlank()) context else prev.context
            )
            saveVocab(list)
            return false
        }
        list.add(
            0,
            VocabWord(
                id = "w-${System.currentTimeMillis()}",
                word = clean,
                meaning = meaning.ifBlank { "palabra guardada" },
                sourceLang = sourceLang,
                targetLang = targetLang,
                context = context
            )
        )
        saveVocab(list)
        return true
    }

    fun removeWord(id: String) {
        val list = getVocab().filterNot { it.id == id }
        saveVocab(list)
    }

    fun rateWord(id: String, good: Boolean) {
        val list = getVocab()
        val idx = list.indexOfFirst { it.id == id }
        if (idx < 0) return
        val card = list[idx]
        val nextBox = if (good) (card.box + 1).coerceAtMost(5) else 1
        val delayMs = when (nextBox) {
            1 -> 60_000L
            2 -> 24L * 3600_000L
            3 -> 3L * 24L * 3600_000L
            4 -> 7L * 24L * 3600_000L
            else -> 21L * 24L * 3600_000L
        }
        list[idx] = card.copy(box = nextBox, nextReview = System.currentTimeMillis() + delayMs)
        saveVocab(list)
    }
}
