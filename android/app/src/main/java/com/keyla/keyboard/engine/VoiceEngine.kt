package com.keyla.keyboard.engine

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.media.PlaybackParams
import android.speech.tts.TextToSpeech
import android.speech.tts.Voice
import android.util.Base64
import com.keyla.keyboard.data.KeylaCatalog
import com.keyla.keyboard.data.KeylaPrefs
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

/**
 * Dual Voice Engine for Listening Practice:
 * 1. Gemini Natural AI Voices (TTS) with selectable voices (Kore, Puck, Aoede, Charon, Fenrir, Zephyr, Leda, Orus) + accent/style instructions + 24kHz PCM playback.
 * 2. Android Native TextToSpeech (offline, $0, instant) with explicit native English voice selection.
 */
class VoiceEngine(context: Context) {
    private val appContext = context.applicationContext
    private var androidTts: TextToSpeech? = null
    private var ttsReady = false
    private var activeTrack: AudioTrack? = null
    private val pcmCache = ConcurrentHashMap<String, ByteArray>()

    init {
        androidTts = TextToSpeech(appContext) { status ->
            ttsReady = (status == TextToSpeech.SUCCESS)
        }
    }

    fun getAvailableAndroidEnglishVoices(): List<Voice> {
        if (!ttsReady) return emptyList()
        return try {
            androidTts?.voices
                ?.filter { it.locale.language.equals("en", ignoreCase = true) && !it.isNetworkConnectionRequired }
                ?.sortedBy { it.name }
                ?: emptyList()
        } catch (_: Exception) {
            emptyList()
        }
    }

    suspend fun speak(
        text: String,
        langCode: String,
        prefs: KeylaPrefs,
        onStatus: ((String) -> Unit)? = null
    ) {
        val clean = text.trim()
        if (clean.isEmpty()) return

        val slow = prefs.slowListening
        val useGeminiVoice = prefs.voiceEngine == "gemini" && prefs.hasGeminiKey()

        if (useGeminiVoice) {
            onStatus?.invoke("🎙️ Gemini (${prefs.geminiVoiceName})...")
            val ok = trySpeakWithGemini(
                text = clean,
                langCode = langCode,
                voiceName = prefs.geminiVoiceName,
                accentId = prefs.geminiAccent,
                slow = slow,
                apiKey = prefs.geminiApiKey
            )
            if (ok) {
                onStatus?.invoke("🎧 ${prefs.geminiVoiceName}")
                return
            }
            // Seamless fallback to Android native voice if offline or quota limit hit
            onStatus?.invoke("🔊 Voz Android (respaldo)")
        }

        speakWithAndroidTts(clean, langCode, prefs.androidVoiceName, slow)
    }

    private suspend fun trySpeakWithGemini(
        text: String,
        langCode: String,
        voiceName: String,
        accentId: String,
        slow: Boolean,
        apiKey: String
    ): Boolean = withContext(Dispatchers.IO) {
        val cacheKey = "$langCode|$voiceName|$accentId|$slow|$text"
        pcmCache[cacheKey]?.let { cached ->
            playPcm24k(cached, if (slow) 0.88f else 1.0f)
            return@withContext true
        }

        val langName = KeylaCatalog.findLang(langCode).name
        val accentInstruction = if (langCode == "en") {
            KeylaCatalog.accents.firstOrNull { it.id == accentId }?.promptInstruction ?: "natural American English"
        } else {
            "natural $langName"
        }
        val paceHint = if (slow) "slowly and very clearly for listening practice" else "at a natural clear conversational pace"
        val promptText = "Read the following text aloud in $accentInstruction, $paceHint. Say only the text itself:\n$text"

        val payload = JSONObject().apply {
            put("contents", JSONArray().put(
                JSONObject().put("parts", JSONArray().put(JSONObject().put("text", promptText)))
            ))
            put("generationConfig", JSONObject().apply {
                put("responseModalities", JSONArray().put("AUDIO"))
                put("speechConfig", JSONObject().apply {
                    put("voiceConfig", JSONObject().apply {
                        put("prebuiltVoiceConfig", JSONObject().apply {
                            put("voiceName", voiceName)
                        })
                    })
                })
            })
        }

        val candidateModels = listOf("gemini-2.5-flash-preview-tts", "gemini-3.1-flash-tts-preview")
        for (model in candidateModels) {
            try {
                val url = URL("https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("x-goog-api-key", apiKey)
                    doOutput = true
                    connectTimeout = 9000
                    readTimeout = 15000
                }
                OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
                val code = conn.responseCode
                val body = BufferedReader(InputStreamReader(if (code in 200..299) conn.inputStream else conn.errorStream)).use { it.readText() }
                conn.disconnect()

                if (code !in 200..299) continue

                val root = JSONObject(body)
                val parts = root.optJSONArray("candidates")
                    ?.optJSONObject(0)
                    ?.optJSONObject("content")
                    ?.optJSONArray("parts")
                if (parts != null) {
                    for (i in 0 until parts.length()) {
                        val inline = parts.optJSONObject(i)?.optJSONObject("inlineData")
                        val b64 = inline?.optString("data", "").orEmpty()
                        if (b64.isNotBlank()) {
                            val pcm = Base64.decode(b64, Base64.DEFAULT)
                            if (pcm.isNotEmpty()) {
                                if (pcmCache.size > 40) pcmCache.clear()
                                pcmCache[cacheKey] = pcm
                                playPcm24k(pcm, if (slow) 0.88f else 1.0f)
                                return@withContext true
                            }
                        }
                    }
                }
            } catch (_: Exception) {
                // Try next model or fallback
            }
        }
        false
    }

    private fun playPcm24k(pcmBytes: ByteArray, speed: Float) {
        stopPlayback()
        val sampleRate = 24000
        val minBuf = AudioTrack.getMinBufferSize(
            sampleRate,
            AudioFormat.CHANNEL_OUT_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        ).coerceAtLeast(pcmBytes.size)

        val track = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setBufferSizeInBytes(minBuf)
            .setTransferMode(AudioTrack.MODE_STATIC)
            .build()

        activeTrack = track
        track.write(pcmBytes, 0, pcmBytes.size)
        try {
            track.playbackParams = PlaybackParams().setSpeed(speed)
        } catch (_: Exception) {
        }
        track.play()
    }

    fun speakWithAndroidTts(text: String, langCode: String, preferredVoiceName: String, slow: Boolean) {
        stopPlayback()
        val tts = androidTts ?: return
        if (!ttsReady) return

        val langOption = KeylaCatalog.findLang(langCode)
        val locale = Locale.forLanguageTag(langOption.localeTag)
        tts.language = locale

        try {
            val voices = tts.voices
            if (!voices.isNullOrEmpty()) {
                val chosen = voices.firstOrNull { preferredVoiceName.isNotBlank() && it.name == preferredVoiceName && it.locale.language == locale.language }
                    ?: voices.firstOrNull { it.locale.language == locale.language && it.locale.country.equals(locale.country, ignoreCase = true) && !it.isNetworkConnectionRequired }
                    ?: voices.firstOrNull { it.locale.language == locale.language }
                if (chosen != null) tts.voice = chosen
            }
        } catch (_: Exception) {
        }

        tts.setSpeechRate(if (slow) 0.72f else 0.96f)
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "keyla-${System.currentTimeMillis()}")
    }

    fun stopPlayback() {
        try {
            activeTrack?.stop()
            activeTrack?.release()
        } catch (_: Exception) {
        }
        activeTrack = null
        try {
            androidTts?.stop()
        } catch (_: Exception) {
        }
    }

    fun shutdown() {
        stopPlayback()
        try {
            androidTts?.shutdown()
        } catch (_: Exception) {
        }
    }
}
