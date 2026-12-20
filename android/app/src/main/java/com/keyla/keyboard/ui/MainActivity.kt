package com.keyla.keyboard.ui

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.inputmethod.InputMethodManager
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.keyla.keyboard.R
import com.keyla.keyboard.data.KeylaCatalog
import com.keyla.keyboard.data.KeylaPrefs
import com.keyla.keyboard.engine.HybridTranslator
import com.keyla.keyboard.engine.VoiceEngine
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private lateinit var prefs: KeylaPrefs
    private lateinit var translator: HybridTranslator
    private lateinit var voiceEngine: VoiceEngine
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    private lateinit var vocabContainer: LinearLayout
    private lateinit var txtVocabHeader: TextView
    private lateinit var txtOfflineStatus: TextView
    private lateinit var txtVoiceStatus: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        prefs = KeylaPrefs(this)
        translator = HybridTranslator()
        voiceEngine = VoiceEngine(this)

        vocabContainer = findViewById(R.id.vocab_list_container)
        txtVocabHeader = findViewById(R.id.txt_vocab_header)
        txtOfflineStatus = findViewById(R.id.txt_offline_status)
        txtVoiceStatus = findViewById(R.id.txt_voice_status)

        setupKeyboardOnboarding()
        setupGeminiVoiceControls()
        setupLanguageSpinners()

        findViewById<Button>(R.id.btn_refresh_vocab).setOnClickListener { renderVocabList() }
        renderVocabList()
    }

    override fun onResume() {
        super.onResume()
        renderVocabList()
    }

    override fun onDestroy() {
        scope.cancel()
        translator.close()
        voiceEngine.shutdown()
        super.onDestroy()
    }

    private fun setupKeyboardOnboarding() {
        findViewById<Button>(R.id.btn_enable_ime).setOnClickListener {
            startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS))
        }

        findViewById<Button>(R.id.btn_select_ime).setOnClickListener {
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            imm?.showInputMethodPicker()
        }

        findViewById<Button>(R.id.btn_download_offline).setOnClickListener {
            txtOfflineStatus.text = "Descargando paquete offline (${prefs.sourceLang.uppercase()} ↔ ${prefs.targetLang.uppercase()})..."
            scope.launch {
                val okForward = translator.ensureOfflineModelDownloaded(prefs.sourceLang, prefs.targetLang)
                val okReverse = translator.ensureOfflineModelDownloaded(prefs.targetLang, prefs.sourceLang)
                txtOfflineStatus.text = if (okForward && okReverse) {
                    "✅ Paquete offline descargado y listo sin internet"
                } else {
                    "⚠️ Necesitas internet la primera vez para descargar el paquete"
                }
            }
        }
    }

    private fun setupGeminiVoiceControls() {
        val editKey = findViewById<EditText>(R.id.edit_gemini_key)
        editKey.setText(prefs.geminiApiKey)

        findViewById<Button>(R.id.btn_save_gemini_key).setOnClickListener {
            prefs.geminiApiKey = editKey.text.toString().trim()
            val msg = if (prefs.hasGeminiKey()) {
                "✅ API key de Gemini guardada (voces IA y tonos activos)"
            } else {
                "Clave eliminada (usando modo gratuito offline)"
            }
            txtVoiceStatus.text = msg
            Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
        }

        // Voice Engine Spinner
        val engines = listOf(
            "gemini" to "🎙️ Voces Naturales Gemini IA (recomendado)",
            "android" to "🔊 Voz Nativa de Android (100% offline)"
        )
        val spEngine = findViewById<Spinner>(R.id.spinner_voice_engine)
        spEngine.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, engines.map { it.second })
        spEngine.setSelection(engines.indexOfFirst { it.first == prefs.voiceEngine }.coerceAtLeast(0))
        spEngine.onItemSelectedListener = simpleListener { pos ->
            prefs.voiceEngine = engines[pos].first
        }

        // Gemini Voice Spinner
        val spVoice = findViewById<Spinner>(R.id.spinner_gemini_voice)
        spVoice.adapter = ArrayAdapter(
            this,
            android.R.layout.simple_spinner_dropdown_item,
            KeylaCatalog.geminiVoices.map { it.label }
        )
        spVoice.setSelection(
            KeylaCatalog.geminiVoices.indexOfFirst { it.id == prefs.geminiVoiceName }.coerceAtLeast(0)
        )
        spVoice.onItemSelectedListener = simpleListener { pos ->
            prefs.geminiVoiceName = KeylaCatalog.geminiVoices[pos].id
        }

        // Accent Spinner
        val spAccent = findViewById<Spinner>(R.id.spinner_accent)
        spAccent.adapter = ArrayAdapter(
            this,
            android.R.layout.simple_spinner_dropdown_item,
            KeylaCatalog.accents.map { it.label }
        )
        spAccent.setSelection(
            KeylaCatalog.accents.indexOfFirst { it.id == prefs.geminiAccent }.coerceAtLeast(0)
        )
        spAccent.onItemSelectedListener = simpleListener { pos ->
            prefs.geminiAccent = KeylaCatalog.accents[pos].id
        }

        // Tone Spinner
        val spTone = findViewById<Spinner>(R.id.spinner_tone)
        spTone.adapter = ArrayAdapter(
            this,
            android.R.layout.simple_spinner_dropdown_item,
            KeylaCatalog.tones.map { it.second }
        )
        spTone.setSelection(
            KeylaCatalog.tones.indexOfFirst { it.first == prefs.tone }.coerceAtLeast(0)
        )
        spTone.onItemSelectedListener = simpleListener { pos ->
            prefs.tone = KeylaCatalog.tones[pos].first
        }

        // Checkboxes
        val chkSlow = findViewById<CheckBox>(R.id.check_slow_listening)
        chkSlow.isChecked = prefs.slowListening
        chkSlow.setOnCheckedChangeListener { _, checked -> prefs.slowListening = checked }

        val chkAutoGemini = findViewById<CheckBox>(R.id.check_auto_gemini)
        chkAutoGemini.isChecked = prefs.autoGeminiOnPause
        chkAutoGemini.setOnCheckedChangeListener { _, checked -> prefs.autoGeminiOnPause = checked }

        val chkHaptics = findViewById<CheckBox>(R.id.check_haptics)
        chkHaptics.isChecked = prefs.hapticFeedback
        chkHaptics.setOnCheckedChangeListener { _, checked -> prefs.hapticFeedback = checked }

        // Test Voice Button
        findViewById<Button>(R.id.btn_test_voice).setOnClickListener {
            val sample = "When are you traveling to Mexico? I am practicing English listening with Keyla."
            txtVoiceStatus.text = "Reproduciendo muestra..."
            scope.launch {
                voiceEngine.speak(sample, "en", prefs) { status ->
                    txtVoiceStatus.text = status
                }
            }
        }
    }

    private fun setupLanguageSpinners() {
        val labels = KeylaCatalog.languages.map { "${it.flag} ${it.name}" }
        val spSource = findViewById<Spinner>(R.id.spinner_source_lang)
        val spTarget = findViewById<Spinner>(R.id.spinner_target_lang)

        spSource.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, labels)
        spTarget.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, labels)

        spSource.setSelection(KeylaCatalog.languages.indexOfFirst { it.code == prefs.sourceLang }.coerceAtLeast(0))
        spTarget.setSelection(KeylaCatalog.languages.indexOfFirst { it.code == prefs.targetLang }.coerceAtLeast(1))

        spSource.onItemSelectedListener = simpleListener { pos ->
            prefs.sourceLang = KeylaCatalog.languages[pos].code
        }
        spTarget.onItemSelectedListener = simpleListener { pos ->
            prefs.targetLang = KeylaCatalog.languages[pos].code
        }
    }

    private fun renderVocabList() {
        val items = prefs.getVocab()
        txtVocabHeader.text = "4. Tu Vocabulario (${items.size})"
        vocabContainer.removeAllViews()

        if (items.isEmpty()) {
            val empty = TextView(this).apply {
                text = "Aún no has guardado palabras. Toca cualquier palabra traducida en tu teclado Keyla."
                setTextColor(ContextCompat.getColor(this@MainActivity, R.color.keyla_ink_muted))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            }
            vocabContainer.addView(empty)
            return
        }

        for (item in items) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = ContextCompat.getDrawable(this@MainActivity, R.drawable.bg_chip_word)
                setPadding(dp(12), dp(10), dp(12), dp(10))
                val lp = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
                lp.bottomMargin = dp(8)
                layoutParams = lp
            }

            val topRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }

            val textCol = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }

            textCol.addView(TextView(this).apply {
                text = item.word
                setTextColor(ContextCompat.getColor(this@MainActivity, R.color.keyla_ink))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
                setTypeface(typeface, android.graphics.Typeface.BOLD)
            })
            textCol.addView(TextView(this).apply {
                text = "${item.meaning} · Nivel ${item.box}/5"
                setTextColor(ContextCompat.getColor(this@MainActivity, R.color.keyla_coral_ink))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            })

            val speakBtn = TextView(this).apply {
                text = "🔊"
                gravity = Gravity.CENTER
                setPadding(dp(10), dp(6), dp(10), dp(6))
                background = ContextCompat.getDrawable(this@MainActivity, R.drawable.bg_bar_box)
                setOnClickListener {
                    scope.launch { voiceEngine.speak(item.word, item.targetLang, prefs) }
                }
            }

            val checkBtn = TextView(this).apply {
                text = "✓"
                gravity = Gravity.CENTER
                setPadding(dp(10), dp(6), dp(10), dp(6))
                background = ContextCompat.getDrawable(this@MainActivity, R.drawable.bg_bar_box)
                val lp = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT)
                lp.marginStart = dp(6)
                layoutParams = lp
                setOnClickListener {
                    prefs.rateWord(item.id, good = true)
                    renderVocabList()
                    Toast.makeText(this@MainActivity, "✓ ¡Repaso registrado!", Toast.LENGTH_SHORT).show()
                }
            }

            val delBtn = TextView(this).apply {
                text = "🗑"
                gravity = Gravity.CENTER
                setPadding(dp(9), dp(6), dp(9), dp(6))
                val lp = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT)
                lp.marginStart = dp(4)
                layoutParams = lp
                setOnClickListener {
                    prefs.removeWord(item.id)
                    renderVocabList()
                }
            }

            topRow.addView(textCol)
            topRow.addView(speakBtn)
            topRow.addView(checkBtn)
            topRow.addView(delBtn)
            row.addView(topRow)

            if (item.context.isNotBlank()) {
                row.addView(TextView(this).apply {
                    text = "\"${item.context}\""
                    setTextColor(ContextCompat.getColor(this@MainActivity, R.color.keyla_ink_secondary))
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setPadding(0, dp(4), 0, 0)
                })
            }

            vocabContainer.addView(row)
        }
    }

    private fun simpleListener(onSelect: (Int) -> Unit) = object : AdapterView.OnItemSelectedListener {
        override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
            onSelect(position)
        }
        override fun onNothingSelected(parent: AdapterView<*>?) {}
    }

    private fun dp(v: Int): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()
}
