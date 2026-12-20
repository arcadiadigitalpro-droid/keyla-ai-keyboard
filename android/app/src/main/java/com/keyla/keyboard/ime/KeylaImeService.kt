package com.keyla.keyboard.ime

import android.content.Context
import android.graphics.Color
import android.inputmethodservice.InputMethodService
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.inputmethod.EditorInfo
import android.widget.GridLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import com.keyla.keyboard.R
import com.keyla.keyboard.data.KeylaCatalog
import com.keyla.keyboard.data.KeylaPrefs
import com.keyla.keyboard.engine.HybridTranslator
import com.keyla.keyboard.engine.VoiceEngine
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Real Android System Keyboard (InputMethodService) that runs inside WhatsApp, Instagram, Gmail, etc.
 * Features the live Keyla coral translation bar, tappable word chips (save + pronounce),
 * listening speed toggle (1x / 0.75x), Gemini AI tones + Gemini TTS voices, and 1-tap "Usar ↗".
 */
class KeylaImeService : InputMethodService() {

    private lateinit var prefs: KeylaPrefs
    private lateinit var translator: HybridTranslator
    private lateinit var voiceEngine: VoiceEngine

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var translateJob: Job? = null
    private var geminiPauseJob: Job? = null

    private var rootView: View? = null
    private lateinit var btnLangPair: TextView
    private lateinit var btnSpeak: TextView
    private lateinit var btnSpeed: TextView
    private lateinit var btnAi: TextView
    private lateinit var btnUse: TextView
    private lateinit var chipsContainer: LinearLayout
    private lateinit var statusText: TextView
    private lateinit var hintText: TextView
    private lateinit var keyboardRows: LinearLayout
    private lateinit var emojiPanel: LinearLayout
    private lateinit var emojiGrid: GridLayout

    private var isShift = true
    private var isSymbols = false
    private var currentSourceText = ""
    private var currentTranslation = ""
    private var currentWordMap: Map<String, String> = emptyMap()
    private var lastTapWord = ""
    private var lastTapTime = 0L

    private val spanishRows = listOf(
        listOf("á", "é", "í", "ó", "ú", "¿", "¡"),
        listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p"),
        listOf("a", "s", "d", "f", "g", "h", "j", "k", "l", "ñ"),
        listOf("SHIFT", "z", "x", "c", "v", "b", "n", "m", "BACK"),
        listOf("NUM", "EMOJI", "SPACE", ".", "ENTER")
    )

    private val defaultRows = listOf(
        listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p"),
        listOf("a", "s", "d", "f", "g", "h", "j", "k", "l"),
        listOf("SHIFT", "z", "x", "c", "v", "b", "n", "m", "BACK"),
        listOf("NUM", "EMOJI", "SPACE", ".", "ENTER")
    )

    private val symbolRows = listOf(
        listOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0"),
        listOf("@", "#", "$", "%", "&", "-", "+", "(", ")"),
        listOf("!", "\"", "'", ":", ";", "?", "¿", "¡", "BACK"),
        listOf("ABC", "EMOJI", "SPACE", ",", "ENTER")
    )

    private val emojis = listOf(
        "😊", "😂", "🔥", "❤️", "👍", "🙌", "✨", "☕",
        "🎉", "🙏", "😍", "🤔", "😎", "🚀", "💡", "🎧",
        "👋", "🤝", "⚡", "🎯", "😅", "🥳", "📅", "⏰",
        "💬", "✅", "🌟", "🇲🇽", "🇺🇸", "🇪🇸", "🌍", "📚"
    )

    override fun onCreate() {
        super.onCreate()
        prefs = KeylaPrefs(this)
        translator = HybridTranslator()
        voiceEngine = VoiceEngine(this)
    }

    override fun onCreateInputView(): View {
        val view = layoutInflater.inflate(R.layout.ime_keyla_keyboard, null)
        rootView = view

        btnLangPair = view.findViewById(R.id.btn_ime_lang_pair)
        btnSpeak = view.findViewById(R.id.btn_ime_speak)
        btnSpeed = view.findViewById(R.id.btn_ime_speed)
        btnAi = view.findViewById(R.id.btn_ime_ai)
        btnUse = view.findViewById(R.id.btn_ime_use)
        chipsContainer = view.findViewById(R.id.ime_chips_container)
        statusText = view.findViewById(R.id.ime_status_text)
        hintText = view.findViewById(R.id.ime_hint_text)
        keyboardRows = view.findViewById(R.id.ime_keyboard_rows)
        emojiPanel = view.findViewById(R.id.ime_emoji_panel)
        emojiGrid = view.findViewById(R.id.ime_emoji_grid)

        view.findViewById<TextView>(R.id.btn_ime_close_emoji).setOnClickListener {
            emojiPanel.visibility = View.GONE
            keyboardRows.visibility = View.VISIBLE
        }

        btnLangPair.setOnClickListener {
            haptic()
            prefs.swapLanguages()
            updateBarLabels()
            renderKeyboardRows()
            scheduleTranslation()
        }

        btnSpeak.setOnClickListener {
            haptic()
            val textToSpeak = currentTranslation.ifBlank { readCurrentInputText() }
            if (textToSpeak.isBlank()) {
                Toast.makeText(this, "Escribe una frase para escucharla", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            val langToSpeak = if (currentTranslation.isNotBlank()) prefs.targetLang else prefs.sourceLang
            scope.launch {
                voiceEngine.speak(textToSpeak, langToSpeak, prefs) { status ->
                    statusText.text = status
                }
            }
        }

        btnSpeed.setOnClickListener {
            haptic()
            prefs.slowListening = !prefs.slowListening
            updateBarLabels()
            statusText.text = if (prefs.slowListening) "🐢 Listening lento" else "🎧 Velocidad normal"
        }

        btnAi.setOnClickListener {
            haptic()
            runGeminiEnhancement(showToastOnMissingKey = true)
        }

        btnUse.setOnClickListener {
            haptic()
            applyTranslationToApp()
        }

        populateEmojis()
        updateBarLabels()
        renderKeyboardRows()
        renderTranslationChips()
        return view
    }

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        updateBarLabels()
        renderKeyboardRows()
        syncFromEditorAndTranslate()
    }

    override fun onUpdateSelection(
        oldSelStart: Int,
        oldSelEnd: Int,
        newSelStart: Int,
        newSelEnd: Int,
        candidatesStart: Int,
        candidatesEnd: Int
    ) {
        super.onUpdateSelection(oldSelStart, oldSelEnd, newSelStart, newSelEnd, candidatesStart, candidatesEnd)
        syncFromEditorAndTranslate()
    }

    override fun onDestroy() {
        scope.cancel()
        translator.close()
        voiceEngine.shutdown()
        super.onDestroy()
    }

    private fun updateBarLabels() {
        val src = KeylaCatalog.findLang(prefs.sourceLang)
        val tgt = KeylaCatalog.findLang(prefs.targetLang)
        btnLangPair.text = "${src.flag} ${src.code.uppercase()} ⇄ ${tgt.code.uppercase()} ${tgt.flag}"
        btnSpeed.text = if (prefs.slowListening) "0.75x" else "1x"
        btnSpeed.setTextColor(
            ContextCompat.getColor(
                this,
                if (prefs.slowListening) R.color.keyla_coral_ink else R.color.keyla_ink
            )
        )
    }

    private fun readCurrentInputText(): String {
        val ic = currentInputConnection ?: return ""
        val before = ic.getTextBeforeCursor(250, 0)?.toString().orEmpty()
        val after = ic.getTextAfterCursor(100, 0)?.toString().orEmpty()
        return (before + after).trim()
    }

    private fun syncFromEditorAndTranslate() {
        val text = readCurrentInputText()
        if (text == currentSourceText) return
        currentSourceText = text
        isShift = text.isEmpty() || text.endsWith(". ") || text.endsWith("? ") || text.endsWith("! ")
        scheduleTranslation()
    }

    private fun scheduleTranslation() {
        translateJob?.cancel()
        geminiPauseJob?.cancel()

        val text = readCurrentInputText()
        currentSourceText = text
        if (text.isBlank()) {
            currentTranslation = ""
            currentWordMap = emptyMap()
            statusText.text = "Listo"
            renderTranslationChips()
            return
        }

        statusText.text = "Traduciendo..."
        translateJob = scope.launch {
            delay(220)
            val latest = readCurrentInputText()
            if (latest.isBlank()) return@launch
            val res = translator.translateFast(latest, prefs.sourceLang, prefs.targetLang)
            if (readCurrentInputText() != latest) return@launch
            currentTranslation = res.translatedText
            currentWordMap = res.wordMap
            statusText.text = res.providerLabel
            renderTranslationChips()
        }

        if (prefs.hasGeminiKey() && prefs.autoGeminiOnPause && text.length >= 4) {
            geminiPauseJob = scope.launch {
                delay(1200)
                if (readCurrentInputText() == text) {
                    runGeminiEnhancement(showToastOnMissingKey = false)
                }
            }
        }
    }

    private fun runGeminiEnhancement(showToastOnMissingKey: Boolean) {
        val text = readCurrentInputText()
        if (text.isBlank()) {
            if (showToastOnMissingKey) Toast.makeText(this, "Escribe una frase primero", Toast.LENGTH_SHORT).show()
            return
        }
        if (!prefs.hasGeminiKey()) {
            if (showToastOnMissingKey) {
                Toast.makeText(this, "Abre la app Keyla y pega tu API key gratuita de Gemini", Toast.LENGTH_LONG).show()
            }
            return
        }
        statusText.text = "✨ Gemini..."
        scope.launch {
            try {
                val res = translator.translateWithGemini(
                    text = text,
                    sourceCode = prefs.sourceLang,
                    targetCode = prefs.targetLang,
                    tone = prefs.tone,
                    apiKey = prefs.geminiApiKey
                )
                if (readCurrentInputText() == text && res.translatedText.isNotBlank()) {
                    currentTranslation = res.translatedText
                    currentWordMap = res.wordMap
                    statusText.text = res.providerLabel
                    renderTranslationChips()
                }
            } catch (e: Exception) {
                statusText.text = "Offline gratis"
                if (showToastOnMissingKey) {
                    Toast.makeText(this@KeylaImeService, "Gemini: ${e.message}", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    private fun applyTranslationToApp() {
        val ic = currentInputConnection ?: return
        val translated = currentTranslation.trim()
        if (translated.isEmpty()) {
            Toast.makeText(this, "Aún no hay traducción lista", Toast.LENGTH_SHORT).show()
            return
        }
        val beforeLen = ic.getTextBeforeCursor(500, 0)?.length ?: 0
        val afterLen = ic.getTextAfterCursor(500, 0)?.length ?: 0
        ic.beginBatchEdit()
        ic.deleteSurroundingText(beforeLen, afterLen)
        ic.commitText(translated, 1)
        ic.endBatchEdit()

        currentSourceText = translated
        statusText.text = "✓ Insertado en el chat"
    }

    private fun renderTranslationChips() {
        chipsContainer.removeAllViews()
        if (currentTranslation.isBlank()) {
            val ph = TextView(this).apply {
                text = "Escribe en WhatsApp o cualquier app y tradúcelo en vivo aquí..."
                setTextColor(ContextCompat.getColor(this@KeylaImeService, R.color.keyla_ink_muted))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            }
            chipsContainer.addView(ph)
            return
        }

        val tokens = Regex("[\\p{L}\\p{N}'’-]+|[^\\p{L}\\p{N}\\s]+").findAll(currentTranslation).map { it.value }.toList()
        for (tok in tokens) {
            val isWord = tok.any { it.isLetter() }
            if (!isWord) {
                val punct = TextView(this).apply {
                    text = tok
                    setTextColor(ContextCompat.getColor(this@KeylaImeService, R.color.keyla_ink_secondary))
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
                    setPadding(0, 0, dp(4), 0)
                }
                chipsContainer.addView(punct)
                continue
            }

            val saved = prefs.hasWord(tok, prefs.targetLang)
            val chip = TextView(this).apply {
                text = if (saved) "$tok ★" else tok
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
                setPadding(dp(8), dp(4), dp(8), dp(4))
                background = ContextCompat.getDrawable(
                    this@KeylaImeService,
                    if (saved) R.drawable.bg_chip_word_saved else R.drawable.bg_chip_word
                )
                setTextColor(
                    if (saved) Color.WHITE
                    else ContextCompat.getColor(this@KeylaImeService, R.color.keyla_ink)
                )
                val lp = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
                lp.marginEnd = dp(5)
                layoutParams = lp
                setOnClickListener { handleWordChipTap(tok) }
            }
            chipsContainer.addView(chip)
        }
    }

    private fun handleWordChipTap(word: String) {
        haptic()
        val now = System.currentTimeMillis()
        val isDoubleTap = word.equals(lastTapWord, ignoreCase = true) && (now - lastTapTime < 420L)
        lastTapWord = word
        lastTapTime = now

        if (isDoubleTap) {
            scope.launch {
                voiceEngine.speak(word, prefs.targetLang, prefs) { s -> statusText.text = s }
            }
            return
        }

        scope.launch {
            var meaning = currentWordMap[word.lowercase()].orEmpty()
            if (meaning.isBlank()) {
                val lookup = translator.translateFast(word, prefs.targetLang, prefs.sourceLang)
                meaning = lookup.translatedText
            }
            val added = prefs.addOrUpdateWord(
                word = word,
                meaning = meaning,
                sourceLang = prefs.sourceLang,
                targetLang = prefs.targetLang,
                context = currentTranslation
            )
            renderTranslationChips()
            hintText.text = if (added) "★ \"$word\" → $meaning (guardada)" else "\"$word\" ya guardada · doble toque pronuncia"
        }
    }

    private fun populateEmojis() {
        emojiGrid.removeAllViews()
        for (emoji in emojis) {
            val tv = TextView(this).apply {
                text = emoji
                gravity = Gravity.CENTER
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
                setPadding(dp(4), dp(6), dp(4), dp(6))
                val lp = GridLayout.LayoutParams().apply {
                    width = 0
                    height = GridLayout.LayoutParams.WRAP_CONTENT
                    columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                }
                layoutParams = lp
                setOnClickListener {
                    haptic()
                    currentInputConnection?.commitText(emoji, 1)
                    scheduleTranslation()
                }
            }
            emojiGrid.addView(tv)
        }
    }

    private fun renderKeyboardRows() {
        keyboardRows.removeAllViews()
        val layout = when {
            isSymbols -> symbolRows
            prefs.sourceLang == "es" -> spanishRows
            else -> defaultRows
        }

        layout.forEachIndexed { rowIdx, row ->
            val isAccentRow = !isSymbols && prefs.sourceLang == "es" && rowIdx == 0
            val rowView = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER
                val lp = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
                lp.bottomMargin = dp(5)
                layoutParams = lp
            }

            for (key in row) {
                val btn = TextView(this).apply {
                    gravity = Gravity.CENTER
                    val weight = when (key) {
                        "SPACE" -> 4.3f
                        "ENTER" -> 1.7f
                        "SHIFT", "BACK", "NUM", "ABC", "EMOJI" -> 1.35f
                        else -> 1f
                    }
                    val heightDp = if (isAccentRow) 30 else 44
                    val lp = LinearLayout.LayoutParams(0, dp(heightDp), weight)
                    lp.marginStart = dp(2)
                    lp.marginEnd = dp(2)
                    layoutParams = lp

                    when (key) {
                        "SHIFT" -> {
                            text = if (isShift) "⬆" else "⇧"
                            background = ContextCompat.getDrawable(this@KeylaImeService, if (isShift) R.drawable.bg_key_coral else R.drawable.bg_key_special)
                            setTextColor(if (isShift) Color.WHITE else ContextCompat.getColor(this@KeylaImeService, R.color.keyla_ink))
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                        }
                        "BACK" -> {
                            text = "⌫"
                            background = ContextCompat.getDrawable(this@KeylaImeService, R.drawable.bg_key_special)
                            setTextColor(ContextCompat.getColor(this@KeylaImeService, R.color.keyla_ink))
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                        }
                        "NUM" -> {
                            text = "?123"
                            background = ContextCompat.getDrawable(this@KeylaImeService, R.drawable.bg_key_special)
                            setTextColor(ContextCompat.getColor(this@KeylaImeService, R.color.keyla_ink))
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                        }
                        "ABC" -> {
                            text = "ABC"
                            background = ContextCompat.getDrawable(this@KeylaImeService, R.drawable.bg_key_special)
                            setTextColor(ContextCompat.getColor(this@KeylaImeService, R.color.keyla_ink))
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                        }
                        "EMOJI" -> {
                            text = "😊"
                            background = ContextCompat.getDrawable(this@KeylaImeService, R.drawable.bg_key_special)
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                        }
                        "SPACE" -> {
                            text = "Keyla · ${KeylaCatalog.findLang(prefs.sourceLang).name}"
                            background = ContextCompat.getDrawable(this@KeylaImeService, R.drawable.bg_key_normal)
                            setTextColor(ContextCompat.getColor(this@KeylaImeService, R.color.keyla_ink_muted))
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                        }
                        "ENTER" -> {
                            text = "↵"
                            background = ContextCompat.getDrawable(this@KeylaImeService, R.drawable.bg_key_coral)
                            setTextColor(Color.WHITE)
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
                        }
                        else -> {
                            text = if (!isSymbols && isShift) key.uppercase() else key
                            background = ContextCompat.getDrawable(this@KeylaImeService, R.drawable.bg_key_normal)
                            setTextColor(ContextCompat.getColor(this@KeylaImeService, R.color.keyla_ink))
                            setTextSize(TypedValue.COMPLEX_UNIT_SP, if (isAccentRow) 14f else 17f)
                        }
                    }

                    setOnClickListener { handleKeyTap(key) }
                    if (key == "BACK") {
                        setOnLongClickListener {
                            haptic()
                            currentInputConnection?.deleteSurroundingText(20, 0)
                            scheduleTranslation()
                            true
                        }
                    }
                }
                rowView.addView(btn)
            }
            keyboardRows.addView(rowView)
        }
    }

    private fun handleKeyTap(key: String) {
        haptic()
        val ic = currentInputConnection ?: return

        when (key) {
            "SHIFT" -> {
                isShift = !isShift
                renderKeyboardRows()
            }
            "NUM" -> {
                isSymbols = true
                renderKeyboardRows()
            }
            "ABC" -> {
                isSymbols = false
                renderKeyboardRows()
            }
            "EMOJI" -> {
                keyboardRows.visibility = View.GONE
                emojiPanel.visibility = View.VISIBLE
            }
            "BACK" -> {
                val selected = ic.getSelectedText(0)
                if (selected.isNullOrEmpty()) {
                    ic.deleteSurroundingText(1, 0)
                } else {
                    ic.commitText("", 1)
                }
                scheduleTranslation()
            }
            "SPACE" -> {
                ic.commitText(" ", 1)
                scheduleTranslation()
            }
            "ENTER" -> {
                val actionId = currentInputEditorInfo?.imeOptions?.and(EditorInfo.IME_MASK_ACTION) ?: EditorInfo.IME_ACTION_NONE
                if (actionId != EditorInfo.IME_ACTION_NONE && actionId != EditorInfo.IME_ACTION_UNSPECIFIED) {
                    ic.performEditorAction(actionId)
                } else {
                    ic.commitText("\n", 1)
                }
                scheduleTranslation()
            }
            else -> {
                val out = if (!isSymbols && isShift) key.uppercase() else key
                ic.commitText(out, 1)
                if (!isSymbols && isShift) {
                    isShift = false
                    renderKeyboardRows()
                }
                scheduleTranslation()
            }
        }
    }

    private fun haptic() {
        if (!prefs.hapticFeedback) return
        try {
            @Suppress("DEPRECATION")
            val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createOneShot(12, VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                vibrator.vibrate(12)
            }
        } catch (_: Exception) {
        }
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics).toInt()
}
