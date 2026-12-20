// Keyla Web App — Main Application Orchestrator

import { LANGUAGES, CONTEXT_PRESETS, QUICK_PHRASES } from './data.js';
import {
  translateOffline,
  translateFreeLive,
  translateWithAI,
  lookupWordMeaning,
  getSpeechLang,
  getLangName
} from './translator.js';
import { KeylaKeyboard } from './keyboard.js';
import { VocabStore, buildQuizQuestion } from './srs.js';

const SETTINGS_KEY = 'keyla_settings_v1';

const DEFAULT_SETTINGS = {
  sourceLang: 'es',
  targetLang: 'en',
  tone: 'natural',
  aiProvider: 'free', // 'free' | 'gemini' | 'openai'
  apiKey: '',
  autoAiOnPause: true,
  onlineFree: true,
  sound: true,
  haptics: true,
  showKeyboard: true,
  darkMode: false,
  speechRate: 0.95
};

class KeylaApp {
  constructor() {
    this.settings = this.loadSettings();
    this.vocab = new VocabStore();
    this.voices = [];

    this.activeTab = 'keyboard';
    this.activeContext = 'whatsapp';
    this.messages = [...CONTEXT_PRESETS.whatsapp.messages];

    this.currentTranslation = '';
    this.currentWordMap = {};
    this.currentProvider = 'idle';
    this.translateDebounce = null;
    this.aiPauseTimer = null;
    this.lastTapInfo = { word: '', time: 0 };

    this.vocabFilter = 'all';
    this.vocabQuery = '';
    this.reviewMode = 'flashcards';
    this.reviewReveal = false;
    this.reviewIndex = 0;
    this.quizState = null;

    this.cacheDom();
    this.initVoices();
    this.applyTheme();
    this.populateLanguageSelects();
    this.initKeyboard();
    this.bindEvents();
    this.syncSettingsUI();
    this.renderAll();
    this.registerServiceWorker();
  }

  initVoices() {
    if (!('speechSynthesis' in window)) return;
    const load = () => {
      this.voices = window.speechSynthesis.getVoices() || [];
    };
    load();
    if ('onvoiceschanged' in window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = load;
    }
  }

  loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // Ignore
    }
    return { ...DEFAULT_SETTINGS };
  }

  saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    this.syncSettingsUI();
  }

  cacheDom() {
    this.dom = {
      navButtons: document.querySelectorAll('[data-tab]'),
      panels: {
        keyboard: document.getElementById('panel-keyboard'),
        vocab: document.getElementById('panel-vocab'),
        review: document.getElementById('panel-review'),
        settings: document.getElementById('panel-settings')
      },
      badgeVocabDesktop: document.getElementById('badge-vocab-desktop'),
      badgeDueDesktop: document.getElementById('badge-due-desktop'),
      badgeVocabMobile: document.getElementById('badge-vocab-mobile'),
      badgeDueMobile: document.getElementById('badge-due-mobile'),
      engineChip: document.getElementById('btn-engine-status'),
      engineDot: document.getElementById('engine-dot'),
      engineLabel: document.getElementById('engine-label'),
      themeToggle: document.getElementById('btn-theme-toggle'),
      themeIcon: document.getElementById('theme-icon'),

      // Chat & Input
      contextPills: document.querySelectorAll('[data-context]'),
      chatFeed: document.getElementById('chat-feed'),
      messageInput: document.getElementById('message-input'),
      btnClearInput: document.getElementById('btn-clear-input'),
      btnSendOriginal: document.getElementById('btn-send-original'),
      btnClearChat: document.getElementById('btn-clear-chat'),
      btnPasteTranslate: document.getElementById('btn-paste-translate'),

      // Keyla Bar
      selectSource: document.getElementById('select-source-lang'),
      selectTarget: document.getElementById('select-target-lang'),
      btnSwapLangs: document.getElementById('btn-swap-langs'),
      selectTone: document.getElementById('select-tone'),
      btnSpeakTranslation: document.getElementById('btn-speak-translation'),
      btnSpeechRate: document.getElementById('btn-speech-rate'),
      btnCopyTranslation: document.getElementById('btn-copy-translation'),
      btnAiEnhance: document.getElementById('btn-ai-enhance'),
      btnUseTranslation: document.getElementById('btn-use-translation'),
      translationChips: document.getElementById('translation-chips'),
      metaSource: document.getElementById('meta-source'),
      quickPhrases: document.getElementById('quick-phrases'),

      // Keyboard
      keyboardWrap: document.getElementById('keyla-keyboard'),
      keyboardRows: document.getElementById('keyboard-rows'),
      emojiDrawer: document.getElementById('emoji-drawer'),
      emojiGrid: document.getElementById('emoji-grid'),
      emojiSearch: document.getElementById('emoji-search'),
      btnCloseEmoji: document.getElementById('btn-close-emoji'),

      // Companion Aside
      asideWordsCount: document.getElementById('aside-words-count'),
      asideStreakDays: document.getElementById('aside-streak-days'),
      asideDueText: document.getElementById('aside-due-text'),
      btnAsideStartReview: document.getElementById('btn-aside-start-review'),
      quickPasteInput: document.getElementById('quick-paste-input'),
      btnQuickPasteTranslate: document.getElementById('btn-quick-paste-translate'),
      btnQuickPasteListen: document.getElementById('btn-quick-paste-listen'),
      quickPasteResult: document.getElementById('quick-paste-result'),
      recentWordsList: document.getElementById('recent-words-list'),
      btnSeeAllVocab: document.getElementById('btn-see-all-vocab'),

      // Vocab Tab
      vocabSearch: document.getElementById('vocab-search'),
      vocabFilterBtns: document.querySelectorAll('#vocab-filters [data-filter]'),
      vocabGrid: document.getElementById('vocab-grid'),
      btnOpenAddWord: document.getElementById('btn-open-add-word'),

      // Review Tab
      reviewModeBtns: document.querySelectorAll('[data-review-mode]'),
      statDue: document.getElementById('stat-due'),
      statMastered: document.getElementById('stat-mastered'),
      statStreak: document.getElementById('stat-streak'),
      statAccuracy: document.getElementById('stat-accuracy'),
      stageFlashcards: document.getElementById('stage-flashcards'),
      stageQuiz: document.getElementById('stage-quiz'),

      // Settings Tab
      settingsAiStatus: document.getElementById('settings-ai-status'),
      settingAiProvider: document.getElementById('setting-ai-provider'),
      fieldApiKey: document.getElementById('field-api-key'),
      settingApiKey: document.getElementById('setting-api-key'),
      btnTestAi: document.getElementById('btn-test-ai'),
      fieldAutoAi: document.getElementById('field-auto-ai'),
      settingAutoAi: document.getElementById('setting-auto-ai'),
      settingOnlineFree: document.getElementById('setting-online-free'),
      settingSound: document.getElementById('setting-sound'),
      settingHaptics: document.getElementById('setting-haptics'),
      settingShowKeyboard: document.getElementById('setting-show-keyboard'),
      settingDarkMode: document.getElementById('setting-dark-mode'),
      btnExportVocab: document.getElementById('btn-export-vocab'),
      inputImportVocab: document.getElementById('input-import-vocab'),
      btnResetData: document.getElementById('btn-reset-data'),

      // Modals
      modalAddWord: document.getElementById('modal-add-word'),
      formAddWord: document.getElementById('form-add-word'),
      newWordTarget: document.getElementById('new-word-target'),
      newWordNative: document.getElementById('new-word-native'),
      newWordContext: document.getElementById('new-word-context'),
      btnCloseWordModal: document.getElementById('btn-close-word-modal'),
      btnCancelWordModal: document.getElementById('btn-cancel-word-modal'),

      modalPaste: document.getElementById('modal-paste'),
      modalPasteInput: document.getElementById('modal-paste-input'),
      modalPasteResult: document.getElementById('modal-paste-result'),
      btnClosePasteModal: document.getElementById('btn-close-paste-modal'),
      btnModalPasteClipboard: document.getElementById('btn-modal-paste-clipboard'),
      btnModalPasteGo: document.getElementById('btn-modal-paste-go'),

      toastContainer: document.getElementById('toast-container')
    };
  }

  populateLanguageSelects() {
    const makeOptions = (selectedCode) =>
      LANGUAGES.map(
        (l) => `<option value="${l.code}" ${l.code === selectedCode ? 'selected' : ''}>${l.flag} ${l.name}</option>`
      ).join('');

    this.dom.selectSource.innerHTML = makeOptions(this.settings.sourceLang);
    this.dom.selectTarget.innerHTML = makeOptions(this.settings.targetLang);
  }

  initKeyboard() {
    this.keyboard = new KeylaKeyboard({
      rowsEl: this.dom.keyboardRows,
      emojiDrawerEl: this.dom.emojiDrawer,
      emojiGridEl: this.dom.emojiGrid,
      emojiSearchEl: this.dom.emojiSearch,
      closeEmojiBtn: this.dom.btnCloseEmoji,
      getSettings: () => this.settings,
      getSourceLang: () => this.settings.sourceLang,
      onChar: (ch) => this.insertChar(ch),
      onBackspace: () => this.deleteChar(),
      onSend: () => this.sendMessage(true)
    });
  }

  bindEvents() {
    // Tab navigation
    this.dom.navButtons.forEach((btn) => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
    });

    this.dom.engineChip.addEventListener('click', () => this.switchTab('settings'));
    this.dom.btnAsideStartReview.addEventListener('click', () => this.switchTab('review'));
    this.dom.btnSeeAllVocab.addEventListener('click', () => this.switchTab('vocab'));

    // Theme toggle
    this.dom.themeToggle.addEventListener('click', () => {
      this.settings.darkMode = !this.settings.darkMode;
      this.applyTheme();
      this.saveSettings();
    });

    // Context switcher (WhatsApp / Instagram / Email / Notas)
    this.dom.contextPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        this.activeContext = pill.dataset.context;
        this.dom.contextPills.forEach((p) => p.classList.toggle('active', p === pill));
        this.messages = [...CONTEXT_PRESETS[this.activeContext].messages];
        this.renderChatFeed();
      });
    });

    // Input typing & physical keyboard sync
    this.dom.messageInput.addEventListener('input', () => {
      this.autoResizeInput();
      this.handleInputChange();
    });

    this.dom.messageInput.addEventListener('keydown', (e) => {
      if (e.key.length === 1) {
        this.keyboard.flashPhysicalKey(e.key);
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage(false);
      }
    });

    this.dom.btnClearInput.addEventListener('click', () => {
      this.dom.messageInput.value = '';
      this.autoResizeInput();
      this.handleInputChange();
      this.dom.messageInput.focus();
    });

    this.dom.btnSendOriginal.addEventListener('click', () => this.sendMessage(false));

    this.dom.btnClearChat.addEventListener('click', () => {
      this.messages = [...CONTEXT_PRESETS[this.activeContext].messages];
      this.renderChatFeed();
      this.showToast('Conversación reiniciada');
    });

    // Language switch & swap
    this.dom.selectSource.addEventListener('change', () => {
      this.settings.sourceLang = this.dom.selectSource.value;
      if (this.settings.sourceLang === this.settings.targetLang) {
        this.settings.targetLang = this.settings.sourceLang === 'en' ? 'es' : 'en';
        this.dom.selectTarget.value = this.settings.targetLang;
      }
      this.saveSettings();
      this.keyboard.render();
      this.renderQuickPhrases();
      this.triggerTranslation();
    });

    this.dom.selectTarget.addEventListener('change', () => {
      this.settings.targetLang = this.dom.selectTarget.value;
      if (this.settings.targetLang === this.settings.sourceLang) {
        this.settings.sourceLang = this.settings.targetLang === 'es' ? 'en' : 'es';
        this.dom.selectSource.value = this.settings.sourceLang;
      }
      this.saveSettings();
      this.keyboard.render();
      this.triggerTranslation();
    });

    this.dom.btnSwapLangs.addEventListener('click', () => {
      const prevSource = this.settings.sourceLang;
      this.settings.sourceLang = this.settings.targetLang;
      this.settings.targetLang = prevSource;
      this.dom.selectSource.value = this.settings.sourceLang;
      this.dom.selectTarget.value = this.settings.targetLang;
      this.saveSettings();
      this.keyboard.render();
      this.renderQuickPhrases();

      if (this.currentTranslation) {
        this.dom.messageInput.value = this.currentTranslation;
        this.autoResizeInput();
      }
      this.triggerTranslation();
    });

    this.dom.selectTone.addEventListener('change', () => {
      this.settings.tone = this.dom.selectTone.value;
      this.saveSettings();
      if (this.settings.aiProvider !== 'free' && this.settings.apiKey && this.dom.messageInput.value.trim()) {
        this.runAiEnhancement();
      }
    });

    // Keyla Bar actions
    this.dom.btnSpeakTranslation.addEventListener('click', () => {
      if (!this.currentTranslation) {
        this.showToast('Escribe algo primero para escuchar la pronunciación');
        return;
      }
      this.speak(this.currentTranslation, this.settings.targetLang);
    });

    this.dom.btnSpeechRate?.addEventListener('click', () => {
      const isSlow = this.settings.speechRate < 0.85;
      this.settings.speechRate = isSlow ? 0.95 : 0.72;
      this.saveSettings();
      this.showToast(isSlow ? '🎧 Velocidad normal (1x)' : '🐢 Velocidad lenta para listening (0.75x)');
    });

    this.dom.btnCopyTranslation.addEventListener('click', async () => {
      if (!this.currentTranslation) return;
      try {
        await navigator.clipboard.writeText(this.currentTranslation);
        this.showToast('Traducción copiada al portapapeles');
      } catch {
        this.showToast('Copiado: ' + this.currentTranslation);
      }
    });

    this.dom.btnAiEnhance.addEventListener('click', () => this.runAiEnhancement(true));
    this.dom.btnUseTranslation.addEventListener('click', () => this.sendMessage(true));

    // Quick Paste (Aside + Modal)
    this.dom.btnQuickPasteTranslate.addEventListener('click', () => this.translateQuickPaste());
    this.dom.btnQuickPasteListen.addEventListener('click', () => {
      const text = this.dom.quickPasteResult.textContent?.trim();
      if (text) this.speak(text, this.settings.sourceLang);
    });

    this.dom.btnPasteTranslate.addEventListener('click', () => {
      this.dom.modalPaste.hidden = false;
      this.dom.modalPasteInput.focus();
    });
    this.dom.btnClosePasteModal.addEventListener('click', () => {
      this.dom.modalPaste.hidden = true;
    });
    this.dom.btnModalPasteClipboard.addEventListener('click', async () => {
      try {
        const clip = await navigator.clipboard.readText();
        this.dom.modalPasteInput.value = clip;
        this.translateModalPaste();
      } catch {
        this.showToast('Pega el texto directamente en el cuadro');
      }
    });
    this.dom.btnModalPasteGo.addEventListener('click', () => this.translateModalPaste());

    // Vocabulary tab
    this.dom.vocabSearch.addEventListener('input', () => {
      this.vocabQuery = this.dom.vocabSearch.value;
      this.renderVocabGrid();
    });

    this.dom.vocabFilterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.vocabFilter = btn.dataset.filter;
        this.dom.vocabFilterBtns.forEach((b) => b.classList.toggle('active', b === btn));
        this.renderVocabGrid();
      });
    });

    this.dom.btnOpenAddWord.addEventListener('click', () => {
      this.dom.modalAddWord.hidden = false;
      this.dom.newWordTarget.focus();
    });
    this.dom.btnCloseWordModal.addEventListener('click', () => (this.dom.modalAddWord.hidden = true));
    this.dom.btnCancelWordModal.addEventListener('click', () => (this.dom.modalAddWord.hidden = true));

    this.dom.formAddWord.addEventListener('submit', (e) => {
      e.preventDefault();
      this.vocab.addWord({
        word: this.dom.newWordTarget.value,
        meaning: this.dom.newWordNative.value,
        context: this.dom.newWordContext.value,
        sourceLang: this.settings.sourceLang,
        targetLang: this.settings.targetLang
      });
      this.dom.formAddWord.reset();
      this.dom.modalAddWord.hidden = true;
      this.refreshVocabEverywhere();
      this.showToast('Palabra añadida a tu vocabulario');
    });

    // Review tab mode switch
    this.dom.reviewModeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.reviewMode = btn.dataset.reviewMode;
        this.dom.reviewModeBtns.forEach((b) => b.classList.toggle('active', b === btn));
        this.dom.stageFlashcards.hidden = this.reviewMode !== 'flashcards';
        this.dom.stageQuiz.hidden = this.reviewMode !== 'quiz';
        this.renderReview();
      });
    });

    // Settings controls
    this.dom.settingAiProvider.addEventListener('change', () => {
      this.settings.aiProvider = this.dom.settingAiProvider.value;
      this.saveSettings();
    });

    this.dom.settingApiKey.addEventListener('input', () => {
      this.settings.apiKey = this.dom.settingApiKey.value.trim();
      this.saveSettings();
    });

    this.dom.btnTestAi.addEventListener('click', async () => {
      if (!this.settings.apiKey) {
        this.showToast('Ingresa primero tu API key');
        return;
      }
      this.dom.btnTestAi.textContent = 'Probando...';
      try {
        const res = await translateWithAI({
          text: 'Hola, ¿cómo estás?',
          sourceLang: 'es',
          targetLang: 'en',
          tone: 'natural',
          provider: this.settings.aiProvider,
          apiKey: this.settings.apiKey
        });
        this.showToast(`✅ Conexión exitosa: "${res.translatedText}"`);
      } catch (err) {
        this.showToast(`⚠️ ${err.message}`);
      } finally {
        this.dom.btnTestAi.textContent = 'Probar';
      }
    });

    this.dom.settingAutoAi.addEventListener('change', () => {
      this.settings.autoAiOnPause = this.dom.settingAutoAi.checked;
      this.saveSettings();
    });

    this.dom.settingOnlineFree.addEventListener('change', () => {
      this.settings.onlineFree = this.dom.settingOnlineFree.checked;
      this.saveSettings();
    });

    this.dom.settingSound.addEventListener('change', () => {
      this.settings.sound = this.dom.settingSound.checked;
      this.saveSettings();
    });

    this.dom.settingHaptics.addEventListener('change', () => {
      this.settings.haptics = this.dom.settingHaptics.checked;
      this.saveSettings();
    });

    this.dom.settingShowKeyboard.addEventListener('change', () => {
      this.settings.showKeyboard = this.dom.settingShowKeyboard.checked;
      this.saveSettings();
    });

    this.dom.settingDarkMode.addEventListener('change', () => {
      this.settings.darkMode = this.dom.settingDarkMode.checked;
      this.applyTheme();
      this.saveSettings();
    });

    this.dom.btnExportVocab.addEventListener('click', () => {
      const blob = new Blob([this.vocab.exportJson()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'keyla-vocabulario.json';
      a.click();
      URL.revokeObjectURL(url);
      this.showToast('Vocabulario exportado');
    });

    this.dom.inputImportVocab.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const added = this.vocab.importJson(text);
        this.refreshVocabEverywhere();
        this.showToast(`Se importaron ${added} palabras nuevas`);
      } catch (err) {
        this.showToast(`Error al importar: ${err.message}`);
      }
      e.target.value = '';
    });

    this.dom.btnResetData.addEventListener('click', () => {
      if (!confirm('¿Restablecer vocabulario y estadísticas a los ejemplos iniciales?')) return;
      this.vocab.reset();
      this.refreshVocabEverywhere();
      this.showToast('Datos restablecidos');
    });
  }

  switchTab(tab) {
    this.activeTab = tab;
    this.dom.navButtons.forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    Object.entries(this.dom.panels).forEach(([name, panel]) => {
      panel.classList.toggle('active', name === tab);
    });
    if (tab === 'vocab') this.renderVocabGrid();
    if (tab === 'review') this.renderReview();
  }

  applyTheme() {
    document.documentElement.dataset.theme = this.settings.darkMode ? 'dark' : 'light';
    this.dom.themeIcon.textContent = this.settings.darkMode ? '☀️' : '🌙';
  }

  syncSettingsUI() {
    const isAi = this.settings.aiProvider !== 'free' && Boolean(this.settings.apiKey);
    this.dom.engineDot.classList.toggle('ai', isAi);
    this.dom.engineLabel.textContent = isAi
      ? `Híbrido · ${this.settings.aiProvider === 'gemini' ? 'Gemini' : 'OpenAI'}`
      : 'Gratis en vivo';

    this.dom.settingsAiStatus.textContent = isAi ? 'Híbrido IA Activo' : 'Modo Gratuito';
    this.dom.settingsAiStatus.classList.toggle('ai', isAi);

    this.dom.selectTone.value = this.settings.tone;
    this.dom.settingAiProvider.value = this.settings.aiProvider;
    this.dom.settingApiKey.value = this.settings.apiKey;
    this.dom.fieldApiKey.hidden = this.settings.aiProvider === 'free';
    this.dom.fieldAutoAi.hidden = this.settings.aiProvider === 'free';
    this.dom.settingAutoAi.checked = this.settings.autoAiOnPause;
    this.dom.settingOnlineFree.checked = this.settings.onlineFree;
    this.dom.settingSound.checked = this.settings.sound;
    this.dom.settingHaptics.checked = this.settings.haptics;
    this.dom.settingShowKeyboard.checked = this.settings.showKeyboard;
    this.dom.settingDarkMode.checked = this.settings.darkMode;

    this.dom.keyboardWrap.classList.toggle('hidden-kbd', !this.settings.showKeyboard);
    if (this.dom.btnSpeechRate) {
      const isSlow = this.settings.speechRate < 0.85;
      this.dom.btnSpeechRate.textContent = isSlow ? '0.75x' : '1x';
      this.dom.btnSpeechRate.style.color = isSlow ? 'var(--coral-ink)' : '';
    }
  }

  // ==================== INPUT & LIVE TRANSLATION ====================
  insertChar(ch) {
    const el = this.dom.messageInput;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    el.value = el.value.slice(0, start) + ch + el.value.slice(end);
    const nextPos = start + ch.length;
    el.selectionStart = el.selectionEnd = nextPos;
    this.autoResizeInput();
    this.handleInputChange();
  }

  deleteChar() {
    const el = this.dom.messageInput;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    if (start !== end) {
      el.value = el.value.slice(0, start) + el.value.slice(end);
      el.selectionStart = el.selectionEnd = start;
    } else if (start > 0) {
      el.value = el.value.slice(0, start - 1) + el.value.slice(start);
      el.selectionStart = el.selectionEnd = start - 1;
    }
    this.autoResizeInput();
    this.handleInputChange();
  }

  autoResizeInput() {
    const el = this.dom.messageInput;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 92)}px`;
    this.dom.btnClearInput.hidden = !el.value.length;
  }

  handleInputChange() {
    const text = this.dom.messageInput.value;
    this.keyboard.setAutoShift(!text.trim() || /[.!?]\s+$/.test(text));
    this.triggerTranslation();
  }

  triggerTranslation() {
    clearTimeout(this.translateDebounce);
    clearTimeout(this.aiPauseTimer);

    const text = this.dom.messageInput.value.trim();
    if (!text) {
      this.currentTranslation = '';
      this.currentWordMap = {};
      this.currentProvider = 'idle';
      this.renderTranslationBar();
      return;
    }

    // 1. Immediate 0ms offline preview so the bar feels alive on every keystroke
    const instant = translateOffline(text, this.settings.sourceLang, this.settings.targetLang);
    if (instant.translatedText) {
      this.currentTranslation = instant.translatedText;
      this.currentWordMap = instant.wordMap || {};
      this.currentProvider = 'offline';
      this.renderTranslationBar();
    }

    // 2. Debounced free online live refinement
    this.translateDebounce = setTimeout(async () => {
      const latestText = this.dom.messageInput.value.trim();
      if (!latestText) return;
      const res = await translateFreeLive(
        latestText,
        this.settings.sourceLang,
        this.settings.targetLang,
        this.settings.onlineFree
      );
      if (this.dom.messageInput.value.trim() !== latestText) return;
      this.currentTranslation = res.translatedText;
      this.currentWordMap = { ...this.currentWordMap, ...(res.wordMap || {}) };
      this.currentProvider = res.provider;
      this.renderTranslationBar();
    }, 260);

    // 3. Hybrid Keyla Pro behavior: auto-enhance with AI after 1.1s pause if configured
    if (this.settings.aiProvider !== 'free' && this.settings.apiKey && this.settings.autoAiOnPause && text.length >= 4) {
      this.aiPauseTimer = setTimeout(() => {
        if (this.dom.messageInput.value.trim() === text) {
          this.runAiEnhancement(false);
        }
      }, 1100);
    }
  }

  async runAiEnhancement(isManualClick = false) {
    const text = this.dom.messageInput.value.trim();
    if (!text) {
      if (isManualClick) this.showToast('Escribe una frase primero para mejorarla con IA');
      return;
    }
    if (this.settings.aiProvider === 'free' || !this.settings.apiKey) {
      if (isManualClick) {
        this.showToast('Conecta tu API key gratuita de Gemini u OpenAI en Ajustes');
        this.switchTab('settings');
      }
      return;
    }

    this.dom.btnAiEnhance.classList.add('loading');
    this.dom.metaSource.textContent = '✨ Mejorando con IA...';

    try {
      const res = await translateWithAI({
        text,
        sourceLang: this.settings.sourceLang,
        targetLang: this.settings.targetLang,
        tone: this.settings.tone,
        provider: this.settings.aiProvider,
        apiKey: this.settings.apiKey
      });
      if (this.dom.messageInput.value.trim() === text && res?.translatedText) {
        this.currentTranslation = res.translatedText;
        this.currentWordMap = { ...this.currentWordMap, ...(res.wordMap || {}) };
        this.currentProvider = res.provider;
        this.renderTranslationBar();
      }
    } catch (err) {
      if (isManualClick) this.showToast(`⚠️ ${err.message}`);
      this.dom.metaSource.textContent = 'En vivo (Gratis)';
    } finally {
      this.dom.btnAiEnhance.classList.remove('loading');
    }
  }

  renderTranslationBar() {
    const container = this.dom.translationChips;
    container.innerHTML = '';

    if (!this.currentTranslation) {
      container.innerHTML = '<span class="translation-placeholder">Escribe arriba y verás tu frase traducida aquí en tiempo real. Toca cualquier palabra para guardarla.</span>';
      this.dom.metaSource.textContent = 'Listo';
      return;
    }

    const tokens = this.currentTranslation.match(/[\p{L}\p{N}''-]+|[^\p{L}\p{N}\s]+/gu) || [this.currentTranslation];

    for (const token of tokens) {
      const isWord = /^[\p{L}]/u.test(token);
      if (!isWord) {
        const punct = document.createElement('span');
        punct.className = 'word-punct';
        punct.textContent = token;
        container.appendChild(punct);
        continue;
      }

      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'word-chip';
      if (this.vocab.hasWord(token, this.settings.targetLang)) {
        chip.classList.add('saved');
      }
      chip.textContent = token;
      chip.title = '1 toque: guardar · Doble toque: pronunciar';

      chip.addEventListener('click', () => this.handleWordChipTap(token, chip));
      container.appendChild(chip);
    }

    const sourceLabels = {
      'ai-gemini': '✨ IA Gemini · ' + this.settings.tone,
      'ai-openai': '✨ IA OpenAI · ' + this.settings.tone,
      'free-online': '⚡ En vivo (Gratis)',
      offline: '⚡ Instantáneo (Offline)',
      'offline-partial': '⚡ Offline rápido',
      'offline-fallback': 'Modo offline'
    };
    this.dom.metaSource.textContent = sourceLabels[this.currentProvider] || 'En vivo';
  }

  async handleWordChipTap(word, chipEl) {
    const now = Date.now();
    const isDoubleTap = this.lastTapInfo.word === word && now - this.lastTapInfo.time < 340;
    this.lastTapInfo = { word, time: now };

    if (isDoubleTap) {
      chipEl.classList.add('speaking');
      this.speak(word, this.settings.targetLang, () => chipEl.classList.remove('speaking'));
      return;
    }

    // Single tap -> save to vocabulary with instant meaning lookup + gentle audio
    const key = word.toLowerCase();
    let meaning = this.currentWordMap[key];
    if (!meaning) {
      meaning = await lookupWordMeaning(
        word,
        this.settings.targetLang,
        this.settings.sourceLang,
        this.settings.onlineFree
      );
    }

    const { created } = this.vocab.addWord({
      word,
      meaning,
      sourceLang: this.settings.sourceLang,
      targetLang: this.settings.targetLang,
      context: this.currentTranslation
    });

    chipEl.classList.add('saved');
    this.refreshVocabEverywhere();
    this.showToast(
      created
        ? `★ "${word}" → ${meaning} (guardada)`
        : `"${word}" ya estaba en tu vocabulario · Doble toque para escuchar`
    );
  }

  sendMessage(useTranslation = false) {
    const original = this.dom.messageInput.value.trim();
    if (!original) return;

    const translated =
      this.currentTranslation ||
      translateOffline(original, this.settings.sourceLang, this.settings.targetLang).translatedText ||
      '';

    const mainText = useTranslation && translated ? translated : original;
    const subText = useTranslation && translated ? original : translated;
    const learnText = translated || original;
    const learnLang = translated ? this.settings.targetLang : this.settings.sourceLang;

    this.messages.push({
      dir: 'sent',
      text: mainText,
      sub: subText && subText !== mainText ? subText : '',
      lang: useTranslation ? this.settings.targetLang : this.settings.sourceLang,
      learnText,
      learnLang
    });

    this.dom.messageInput.value = '';
    this.autoResizeInput();
    this.handleInputChange();
    this.renderChatFeed();
  }

  renderChatFeed() {
    const feed = this.dom.chatFeed;
    feed.innerHTML = '';

    for (const msg of this.messages) {
      const bubble = document.createElement('div');
      bubble.className = `chat-bubble ${msg.dir}`;

      const mainEl = document.createElement('div');
      mainEl.textContent = msg.text;
      bubble.appendChild(mainEl);

      if (msg.sub) {
        const sub = document.createElement('div');
        sub.className = 'bubble-sub';

        const subText = document.createElement('span');
        subText.textContent = msg.sub;

        const actions = document.createElement('span');
        actions.className = 'bubble-actions';

        const listenText = msg.learnText || msg.text;
        const listenLang = msg.learnLang || msg.lang || this.settings.targetLang;

        const speakBtn = document.createElement('button');
        speakBtn.type = 'button';
        speakBtn.className = 'bubble-mini-btn';
        speakBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
        speakBtn.title = `Escuchar en ${getLangName(listenLang)}`;
        speakBtn.setAttribute('aria-label', `Escuchar en ${getLangName(listenLang)}`);
        speakBtn.addEventListener('click', () => this.speak(listenText, listenLang));

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'bubble-mini-btn';
        copyBtn.textContent = 'Copiar';
        copyBtn.addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(listenText); } catch {}
          this.showToast('Frase copiada');
        });

        actions.append(speakBtn, copyBtn);
        sub.append(subText, actions);
        bubble.appendChild(sub);
      }

      feed.appendChild(bubble);
    }

    feed.scrollTop = feed.scrollHeight;
  }

  renderQuickPhrases() {
    const phrases = QUICK_PHRASES[this.settings.sourceLang] || QUICK_PHRASES.es;
    this.dom.quickPhrases.innerHTML = '';
    for (const phrase of phrases) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-phrase-pill';
      btn.textContent = phrase;
      btn.addEventListener('click', () => {
        this.dom.messageInput.value = phrase;
        this.autoResizeInput();
        this.handleInputChange();
      });
      this.dom.quickPhrases.appendChild(btn);
    }
  }

  async translateQuickPaste() {
    const text = this.dom.quickPasteInput.value.trim();
    if (!text) return;
    this.dom.quickPasteResult.hidden = false;
    this.dom.quickPasteResult.textContent = 'Traduciendo...';
    const res = await translateFreeLive(text, this.settings.targetLang, this.settings.sourceLang, this.settings.onlineFree);
    this.dom.quickPasteResult.textContent = res.translatedText || text;
  }

  async translateModalPaste() {
    const text = this.dom.modalPasteInput.value.trim();
    if (!text) return;
    this.dom.modalPasteResult.hidden = false;
    this.dom.modalPasteResult.textContent = 'Traduciendo...';
    const res = await translateFreeLive(text, this.settings.targetLang, this.settings.sourceLang, this.settings.onlineFree);
    this.dom.modalPasteResult.textContent = res.translatedText || text;
  }

  // ==================== VOCABULARY & REVIEW ====================
  refreshVocabEverywhere() {
    const total = this.vocab.items.length;
    const due = this.vocab.getDueItems().length;

    this.dom.badgeVocabDesktop.textContent = total;
    this.dom.badgeVocabMobile.textContent = total;
    this.dom.badgeDueDesktop.textContent = due;
    this.dom.badgeDueMobile.textContent = due;

    this.dom.asideWordsCount.textContent = total;
    this.dom.asideStreakDays.textContent = this.vocab.stats.streak || 1;
    this.dom.asideDueText.textContent = due > 0
      ? `Tienes ${due} ${due === 1 ? 'palabra pendiente' : 'palabras pendientes'} para repasar hoy.`
      : '¡Al día! Sigue escribiendo y toca nuevas palabras en la barra.';

    this.renderRecentWords();
    if (this.activeTab === 'vocab') this.renderVocabGrid();
    if (this.activeTab === 'review') this.renderReview();
  }

  renderRecentWords() {
    const list = this.dom.recentWordsList;
    list.innerHTML = '';
    const recent = this.vocab.items.slice(0, 4);
    if (!recent.length) {
      list.innerHTML = '<li class="aside-caption">Aún no has guardado palabras.</li>';
      return;
    }

    for (const item of recent) {
      const li = document.createElement('li');
      li.className = 'recent-word-item';
      li.innerHTML = `
        <div class="recent-word-main">
          <strong>${escapeHtml(item.word)}</strong>
          <span>${escapeHtml(item.meaning)}</span>
        </div>
      `;
      const speakBtn = document.createElement('button');
      speakBtn.type = 'button';
      speakBtn.className = 'bar-icon-btn';
      speakBtn.textContent = '🔊';
      speakBtn.title = 'Escuchar pronunciación';
      speakBtn.addEventListener('click', () => this.speak(item.word, item.targetLang));
      li.appendChild(speakBtn);
      list.appendChild(li);
    }
  }

  renderVocabGrid() {
    const grid = this.dom.vocabGrid;
    grid.innerHTML = '';
    const q = this.vocabQuery.trim().toLowerCase();
    const now = Date.now();

    const filtered = this.vocab.items.filter((item) => {
      if (this.vocabFilter === 'due' && (item.nextReview || 0) > now) return false;
      if (this.vocabFilter === 'mastered' && (item.box || 1) < 4) return false;
      if (q) {
        const hay = `${item.word} ${item.meaning} ${item.context || ''}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    if (!filtered.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <h3>No hay palabras aquí todavía</h3>
          <p>Escribe un mensaje en la pestaña Teclado y toca cualquier palabra traducida para guardarla automáticamente.</p>
        </div>
      `;
      return;
    }

    for (const item of filtered) {
      const card = document.createElement('article');
      card.className = 'vocab-card';

      const dots = Array.from({ length: 5 }, (_, i) =>
        `<span class="mastery-dot ${i < (item.box || 1) ? 'filled' : ''}"></span>`
      ).join('');

      card.innerHTML = `
        <div class="vocab-card-top">
          <div>
            <div class="vocab-word">${escapeHtml(item.word)}</div>
            <div class="vocab-meaning">${escapeHtml(item.meaning)}</div>
          </div>
          <div style="display:flex;gap:5px;">
            <button type="button" class="bar-icon-btn btn-card-speak" title="Escuchar">🔊</button>
            <button type="button" class="bar-icon-btn btn-card-del" title="Eliminar">🗑</button>
          </div>
        </div>
        ${item.context ? `<p class="vocab-context">"${escapeHtml(item.context)}"</p>` : ''}
        <div class="vocab-card-foot">
          <span>${getLangName(item.targetLang)} → ${getLangName(item.sourceLang)}</span>
          <span class="mastery-dots" title="Nivel de dominio (${item.box || 1}/5)">${dots}</span>
        </div>
      `;

      card.querySelector('.btn-card-speak').addEventListener('click', () => this.speak(item.word, item.targetLang));
      card.querySelector('.btn-card-del').addEventListener('click', () => {
        this.vocab.removeWord(item.id);
        this.refreshVocabEverywhere();
        this.renderTranslationBar();
        this.showToast(`"${item.word}" eliminada`);
      });

      grid.appendChild(card);
    }
  }

  renderReview() {
    const due = this.vocab.getDueItems();
    this.dom.statDue.textContent = due.length;
    this.dom.statMastered.textContent = this.vocab.getMasteredCount();
    this.dom.statStreak.textContent = `${this.vocab.stats.streak || 1} ${(this.vocab.stats.streak || 1) === 1 ? 'día' : 'días'}`;
    this.dom.statAccuracy.textContent = `${this.vocab.getAccuracy()}%`;

    if (this.reviewMode === 'flashcards') {
      this.renderFlashcard(due);
    } else {
      this.renderQuiz();
    }
  }

  renderFlashcard(due) {
    const stage = this.dom.stageFlashcards;
    const deck = due.length ? due : this.vocab.items;

    if (!deck.length) {
      stage.innerHTML = `
        <div class="empty-state">
          <h3>Guarda tu primera palabra para repasar</h3>
          <p>Ve al Teclado, escribe una frase y toca una palabra traducida en la barra naranja.</p>
        </div>
      `;
      return;
    }

    const card = deck[this.reviewIndex % deck.length];
    const isPracticeExtra = due.length === 0;

    stage.innerHTML = `
      <div class="flashcard-box">
        <span class="flashcard-lang-tag">${isPracticeExtra ? 'Repaso extra · ' : ''}${getLangName(card.targetLang)}</span>
        <h3 class="flashcard-word">${escapeHtml(card.word)}</h3>
        ${card.context ? `<p class="flashcard-context">"${escapeHtml(card.context)}"</p>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
          <button type="button" class="secondary-btn sm" id="btn-fc-speak">🔊 Escuchar pronunciación</button>
          ${!this.reviewReveal ? '<button type="button" class="primary-btn" id="btn-fc-reveal">Mostrar significado</button>' : ''}
        </div>
        ${this.reviewReveal ? `
          <div class="flashcard-answer">
            <div class="flashcard-meaning">${escapeHtml(card.meaning)}</div>
            <div class="srs-rating-row">
              <button type="button" class="srs-btn again" data-rate="again">Otra vez<small>1 min</small></button>
              <button type="button" class="srs-btn hard" data-rate="hard">Difícil<small>12 h</small></button>
              <button type="button" class="srs-btn good" data-rate="good">Bien<small>1–3 días</small></button>
              <button type="button" class="srs-btn easy" data-rate="easy">Fácil<small>7+ días</small></button>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    stage.querySelector('#btn-fc-speak')?.addEventListener('click', () => this.speak(card.word, card.targetLang));
    stage.querySelector('#btn-fc-reveal')?.addEventListener('click', () => {
      this.reviewReveal = true;
      this.renderReview();
    });

    stage.querySelectorAll('[data-rate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.vocab.rateCard(card.id, btn.dataset.rate);
        this.reviewReveal = false;
        this.reviewIndex++;
        this.refreshVocabEverywhere();
      });
    });
  }

  renderQuiz() {
    const stage = this.dom.stageQuiz;
    if (!this.vocab.items.length) {
      stage.innerHTML = `<div class="empty-state"><h3>Sin palabras para el quiz</h3><p>Guarda al menos una palabra desde la barra de traducción.</p></div>`;
      return;
    }

    if (!this.quizState) {
      const card = this.vocab.items[Math.floor(Math.random() * this.vocab.items.length)];
      this.quizState = { ...buildQuizQuestion(this.vocab.items, card), answered: null };
    }

    const q = this.quizState;
    stage.innerHTML = `
      <div class="flashcard-box">
        <span class="flashcard-lang-tag">Mini-Quiz · ¿Qué significa?</span>
        <h3 class="flashcard-word">${escapeHtml(q.card.word)}</h3>
        ${q.card.context ? `<p class="flashcard-context">"${escapeHtml(q.card.context)}"</p>` : ''}
        <button type="button" class="secondary-btn sm" id="btn-quiz-speak">🔊 Escuchar</button>
        <div class="quiz-options">
          ${q.options.map((opt) => {
            let cls = 'quiz-option';
            if (q.answered) {
              if (opt === q.correctAnswer) cls += ' correct';
              else if (opt === q.answered) cls += ' wrong';
            }
            return `<button type="button" class="${cls}" data-opt="${escapeHtml(opt)}" ${q.answered ? 'disabled' : ''}>${escapeHtml(opt)}</button>`;
          }).join('')}
        </div>
        ${q.answered ? '<button type="button" class="primary-btn" id="btn-quiz-next">Siguiente pregunta →</button>' : ''}
      </div>
    `;

    stage.querySelector('#btn-quiz-speak')?.addEventListener('click', () => this.speak(q.card.word, q.card.targetLang));
    stage.querySelectorAll('[data-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.opt;
        q.answered = chosen;
        const ok = chosen === q.correctAnswer;
        this.vocab.rateCard(q.card.id, ok ? 'good' : 'again');
        this.refreshVocabEverywhere();
        this.showToast(ok ? '¡Correcto! +1 dominio' : `Era "${q.correctAnswer}"`);
      });
    });
    stage.querySelector('#btn-quiz-next')?.addEventListener('click', () => {
      this.quizState = null;
      this.renderQuiz();
    });
  }

  // ==================== TTS & UTILS ====================
  pickNativeVoice(langCode) {
    const voices = this.voices.length ? this.voices : (window.speechSynthesis.getVoices() || []);
    if (!voices.length) return null;
    const targetLocale = getSpeechLang(langCode).toLowerCase();
    const prefix = langCode.toLowerCase();

    const exact = voices.filter((v) => v.lang?.toLowerCase().replace('_', '-') === targetLocale);
    const preferredExact = exact.find((v) => /google|natural|samantha|aria|jenny|premium|enhanced/i.test(v.name));
    if (preferredExact) return preferredExact;
    if (exact[0]) return exact[0];

    const byPrefix = voices.filter((v) => v.lang?.toLowerCase().startsWith(prefix));
    const preferredPrefix = byPrefix.find((v) => /google|natural|samantha|aria|jenny/i.test(v.name));
    return preferredPrefix || byPrefix[0] || null;
  }

  speak(text, langCode, onEnd) {
    if (!('speechSynthesis' in window)) {
      this.showToast('Tu navegador no soporta voz TTS');
      if (onEnd) onEnd();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const locale = getSpeechLang(langCode);
      utter.lang = locale;
      const voice = this.pickNativeVoice(langCode);
      if (voice) utter.voice = voice;
      utter.rate = this.settings.speechRate || 0.95;
      if (onEnd) {
        utter.onend = onEnd;
        utter.onerror = onEnd;
      }
      window.speechSynthesis.speak(utter);
    } catch {
      if (onEnd) onEnd();
    }
  }

  showToast(message) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    this.dom.toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 2700);
  }

  renderAll() {
    this.renderChatFeed();
    this.renderQuickPhrases();
    this.renderTranslationBar();
    this.refreshVocabEverywhere();
  }

  registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

new KeylaApp();
