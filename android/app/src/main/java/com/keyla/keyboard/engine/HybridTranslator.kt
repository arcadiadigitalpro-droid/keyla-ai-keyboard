package com.keyla.keyboard.engine

import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.Translator
import com.google.mlkit.nl.translate.TranslatorOptions
import com.keyla.keyboard.data.KeylaCatalog
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.ConcurrentHashMap
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

data class TranslationResult(
    val translatedText: String,
    val providerLabel: String,
    val wordMap: Map<String, String> = emptyMap()
)

class HybridTranslator {
    private val translators = ConcurrentHashMap<String, Translator>()
    private val readyPairs = ConcurrentHashMap<String, Boolean>()
    private val cache = ConcurrentHashMap<String, TranslationResult>()

    private fun getMlKitTranslator(sourceCode: String, targetCode: String): Translator {
        val key = "$sourceCode->$targetCode"
        return translators.getOrPut(key) {
            val src = KeylaCatalog.findLang(sourceCode).mlKitCode
            val tgt = KeylaCatalog.findLang(targetCode).mlKitCode
            val options = TranslatorOptions.Builder()
                .setSourceLanguage(src)
                .setTargetLanguage(tgt)
                .build()
            Translation.getClient(options)
        }
    }

    suspend fun ensureOfflineModelDownloaded(sourceCode: String, targetCode: String): Boolean {
        val key = "$sourceCode->$targetCode"
        if (readyPairs[key] == true) return true
        val client = getMlKitTranslator(sourceCode, targetCode)
        return try {
            val conditions = DownloadConditions.Builder().build()
            suspendCancellableCoroutine { cont ->
                client.downloadModelIfNeeded(conditions)
                    .addOnSuccessListener {
                        readyPairs[key] = true
                        if (cont.isActive) cont.resume(true)
                    }
                    .addOnFailureListener {
                        if (cont.isActive) cont.resume(false)
                    }
            }
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Fast free translation: prefers on-device ML Kit (offline, unlimited, $0),
     * with automatic fallback to MyMemory free API while ML Kit language pack downloads.
     */
    suspend fun translateFast(text: String, sourceCode: String, targetCode: String): TranslationResult {
        val clean = text.trim()
        if (clean.isEmpty()) return TranslationResult("", "Listo")
        if (sourceCode == targetCode) return TranslationResult(clean, "Mismo idioma")

        val cacheKey = "fast:$sourceCode:$targetCode:$clean"
        cache[cacheKey]?.let { return it }

        // 1. Try ML Kit on-device translator first
        val modelReady = ensureOfflineModelDownloaded(sourceCode, targetCode)
        if (modelReady) {
            try {
                val client = getMlKitTranslator(sourceCode, targetCode)
                val out = suspendCancellableCoroutine<String> { cont ->
                    client.translate(clean)
                        .addOnSuccessListener { translated ->
                            if (cont.isActive) cont.resume(translated)
                        }
                        .addOnFailureListener { err ->
                            if (cont.isActive) cont.resumeWithException(err)
                        }
                }
                if (out.isNotBlank()) {
                    val result = TranslationResult(out, "⚡ Offline gratis")
                    cache[cacheKey] = result
                    return result
                }
            } catch (_: Exception) {
                // Fall through to MyMemory
            }
        }

        // 2. Fallback to MyMemory free public API
        return withContext(Dispatchers.IO) {
            try {
                val q = URLEncoder.encode(clean, "UTF-8")
                val pair = URLEncoder.encode("$sourceCode|$targetCode", "UTF-8")
                val conn = (URL("https://api.mymemory.translated.net/get?q=$q&langpair=$pair").openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 3500
                    readTimeout = 3500
                }
                val body = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
                conn.disconnect()
                val json = JSONObject(body)
                val translated = json.optJSONObject("responseData")?.optString("translatedText", "") ?: ""
                if (translated.isNotBlank() && !translated.contains("MYMEMORY WARNING")) {
                    val result = TranslationResult(translated, "⚡ Gratis en vivo")
                    cache[cacheKey] = result
                    result
                } else {
                    TranslationResult(clean, "Descargando idioma...")
                }
            } catch (_: Exception) {
                TranslationResult(clean, "Sin conexión")
            }
        }
    }

    /**
     * Contextual AI translation via Google Gemini (gemini-2.5-flash) with tone control & wordMap
     */
    suspend fun translateWithGemini(
        text: String,
        sourceCode: String,
        targetCode: String,
        tone: String,
        apiKey: String
    ): TranslationResult = withContext(Dispatchers.IO) {
        val clean = text.trim()
        require(apiKey.isNotBlank()) { "Configura tu API key de Gemini en la app Keyla." }

        val cacheKey = "gemini:$sourceCode:$targetCode:$tone:$clean"
        cache[cacheKey]?.let { return@withContext it }

        val srcName = KeylaCatalog.findLang(sourceCode).name
        val tgtName = KeylaCatalog.findLang(targetCode).name
        val toneDesc = when (tone) {
            "casual" -> "casual, friendly WhatsApp chat style"
            "formal" -> "polite, clear formal style"
            "friendly" -> "warm, approachable everyday style"
            else -> "natural, idiomatic everyday phrasing"
        }

        val prompt = """
            Translate the following message from $srcName to $tgtName using a $toneDesc.
            Return ONLY valid JSON with keys:
            - "translation": the translated sentence string
            - "wordMap": an object mapping key lowercase words from the translation to short $srcName meanings.
            Message: $clean
        """.trimIndent()

        val payload = JSONObject().apply {
            put("contents", JSONArray().put(
                JSONObject().put("parts", JSONArray().put(JSONObject().put("text", prompt)))
            ))
            put("generationConfig", JSONObject().apply {
                put("temperature", 0.3)
                put("responseMimeType", "application/json")
            })
        }

        val endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
        val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            setRequestProperty("Content-Type", "application/json")
            setRequestProperty("x-goog-api-key", apiKey)
            doOutput = true
            connectTimeout = 8000
            readTimeout = 10000
        }

        OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
        val status = conn.responseCode
        val stream = if (status in 200..299) conn.inputStream else conn.errorStream
        val responseBody = BufferedReader(InputStreamReader(stream)).use { it.readText() }
        conn.disconnect()

        if (status !in 200..299) {
            throw RuntimeException("Gemini HTTP $status")
        }

        val root = JSONObject(responseBody)
        val rawText = root
            .optJSONArray("candidates")
            ?.optJSONObject(0)
            ?.optJSONObject("content")
            ?.optJSONArray("parts")
            ?.optJSONObject(0)
            ?.optString("text", "")
            ?.trim()
            .orEmpty()

        val parsed = try {
            JSONObject(rawText)
        } catch (_: Exception) {
            val start = rawText.indexOf('{')
            val end = rawText.lastIndexOf('}')
            if (start >= 0 && end > start) JSONObject(rawText.substring(start, end + 1)) else null
        }

        val translated = parsed?.optString("translation", "").orEmpty().ifBlank { rawText }
        val map = mutableMapOf<String, String>()
        parsed?.optJSONObject("wordMap")?.let { wm ->
            val keys = wm.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                map[k.lowercase()] = wm.optString(k, "")
            }
        }

        val result = TranslationResult(
            translatedText = translated,
            providerLabel = "✨ Gemini · $tone",
            wordMap = map
        )
        cache[cacheKey] = result
        result
    }

    fun close() {
        translators.values.forEach {
            try {
                it.close()
            } catch (_: Exception) {
            }
        }
        translators.clear()
    }
}
