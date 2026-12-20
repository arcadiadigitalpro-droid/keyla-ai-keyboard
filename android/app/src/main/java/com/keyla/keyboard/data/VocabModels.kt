package com.keyla.keyboard.data

import com.google.mlkit.nl.translate.TranslateLanguage

data class LanguageOption(
    val code: String,
    val mlKitCode: String,
    val name: String,
    val flag: String,
    val localeTag: String
)

data class GeminiVoiceOption(
    val id: String,
    val label: String,
    val style: String
)

data class AccentOption(
    val id: String,
    val label: String,
    val promptInstruction: String
)

data class VocabWord(
    val id: String,
    val word: String,
    val meaning: String,
    val sourceLang: String,
    val targetLang: String,
    val context: String,
    val box: Int = 1,
    val nextReview: Long = System.currentTimeMillis() - 1000L,
    val createdAt: Long = System.currentTimeMillis()
)

object KeylaCatalog {
    val languages = listOf(
        LanguageOption("es", TranslateLanguage.SPANISH, "Español", "🇪🇸", "es-ES"),
        LanguageOption("en", TranslateLanguage.ENGLISH, "English", "🇺🇸", "en-US"),
        LanguageOption("fr", TranslateLanguage.FRENCH, "Français", "🇫🇷", "fr-FR"),
        LanguageOption("pt", TranslateLanguage.PORTUGUESE, "Português", "🇧🇷", "pt-BR"),
        LanguageOption("de", TranslateLanguage.GERMAN, "Deutsch", "🇩🇪", "de-DE"),
        LanguageOption("it", TranslateLanguage.ITALIAN, "Italiano", "🇮🇹", "it-IT"),
        LanguageOption("ja", TranslateLanguage.JAPANESE, "日本語", "🇯🇵", "ja-JP"),
        LanguageOption("tr", TranslateLanguage.TURKISH, "Türkçe", "🇹🇷", "tr-TR")
    )

    val geminiVoices = listOf(
        GeminiVoiceOption("Kore", "Kore (Mujer · Clara y firme)", "Femenina clara"),
        GeminiVoiceOption("Aoede", "Aoede (Mujer · Cálida y suave)", "Femenina cálida"),
        GeminiVoiceOption("Zephyr", "Zephyr (Mujer · Brillante y natural)", "Femenina natural"),
        GeminiVoiceOption("Leda", "Leda (Mujer · Juvenil)", "Femenina juvenil"),
        GeminiVoiceOption("Puck", "Puck (Hombre · Amigable y alegre)", "Masculina amigable"),
        GeminiVoiceOption("Charon", "Charon (Hombre · Informativo)", "Masculina clara"),
        GeminiVoiceOption("Fenrir", "Fenrir (Hombre · Expresivo)", "Masculina enérgica"),
        GeminiVoiceOption("Orus", "Orus (Hombre · Profundo y sereno)", "Masculina serena")
    )

    val accents = listOf(
        AccentOption("us", "🇺🇸 Inglés Americano (Natural)", "natural American English"),
        AccentOption("uk", "🇬🇧 Inglés Británico", "clear British English"),
        AccentOption("teacher", "🎓 Profesor de Inglés (Muy claro)", "very clear, articulate American English for a language learner"),
        AccentOption("casual", "💬 Conversación casual", "relaxed everyday conversational American English")
    )

    val tones = listOf(
        "natural" to "Natural",
        "casual" to "Casual",
        "formal" to "Formal",
        "friendly" to "Cercano"
    )

    fun findLang(code: String): LanguageOption =
        languages.firstOrNull { it.code == code } ?: languages.first()
}
