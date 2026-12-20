// Tactile On-Screen QWERTY / Symbols / Emoji Keyboard with Web Audio sound & haptics

import { EMOJI_LIST } from './data.js';
import { getLangName } from './translator.js';

const LAYOUTS = {
  es: [
    ['á', 'é', 'í', 'ó', 'ú', '¿', '¡'], // Accent row
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ñ'],
    ['SHIFT', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'BACKSPACE'],
    ['NUM', 'EMOJI', 'SPACE', '.', 'SEND']
  ],
  default: [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['SHIFT', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'BACKSPACE'],
    ['NUM', 'EMOJI', 'SPACE', '.', 'SEND']
  ],
  symbols: [
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
    ['@', '#', '$', '%', '&', '-', '+', '(', ')'],
    ['!', '"', "'", ':', ';', '?', '¿', '¡', 'BACKSPACE'],
    ['ABC', 'EMOJI', 'SPACE', ',', 'SEND']
  ]
};

export class KeylaKeyboard {
  constructor({ rowsEl, emojiDrawerEl, emojiGridEl, emojiSearchEl, closeEmojiBtn, onChar, onBackspace, onSend, getSettings, getSourceLang }) {
    this.rowsEl = rowsEl;
    this.emojiDrawerEl = emojiDrawerEl;
    this.emojiGridEl = emojiGridEl;
    this.emojiSearchEl = emojiSearchEl;
    this.closeEmojiBtn = closeEmojiBtn;
    this.onChar = onChar;
    this.onBackspace = onBackspace;
    this.onSend = onSend;
    this.getSettings = getSettings;
    this.getSourceLang = getSourceLang;

    this.shift = true; // Auto-capitalize start of sentence
    this.mode = 'alpha'; // 'alpha' | 'symbols' | 'emoji'
    this.audioCtx = null;

    this.bindEmojiControls();
    this.render();
  }

  bindEmojiControls() {
    this.emojiSearchEl.addEventListener('input', () => {
      this.renderEmojiGrid(this.emojiSearchEl.value);
    });
    this.closeEmojiBtn.addEventListener('click', () => {
      this.setMode('alpha');
    });
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'emoji') {
      this.emojiDrawerEl.hidden = false;
      this.rowsEl.hidden = true;
      this.renderEmojiGrid(this.emojiSearchEl.value);
      this.emojiSearchEl.focus();
    } else {
      this.emojiDrawerEl.hidden = true;
      this.rowsEl.hidden = false;
      this.render();
    }
  }

  setAutoShift(shouldShift) {
    if (this.shift !== shouldShift) {
      this.shift = shouldShift;
      if (this.mode === 'alpha') this.render();
    }
  }

  playClickSound() {
    const settings = this.getSettings();
    if (!settings.sound) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();

      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, this.audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(160, this.audioCtx.currentTime + 0.028);

      gain.gain.setValueAtTime(0.06, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.03);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.032);
    } catch {
      // Ignore audio errors on restricted environments
    }
  }

  triggerHaptics() {
    const settings = this.getSettings();
    if (settings.haptics && navigator.vibrate) {
      navigator.vibrate(10);
    }
  }

  flashPhysicalKey(char) {
    const key = char.toLowerCase();
    const btn = this.rowsEl.querySelector(`[data-key="${CSS.escape(key)}"]`);
    if (!btn) return;
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 110);
  }

  handleKeyPress(key) {
    this.playClickSound();
    this.triggerHaptics();

    if (key === 'SHIFT') {
      this.shift = !this.shift;
      this.render();
      return;
    }
    if (key === 'NUM') {
      this.setMode('symbols');
      return;
    }
    if (key === 'ABC') {
      this.setMode('alpha');
      return;
    }
    if (key === 'EMOJI') {
      this.setMode('emoji');
      return;
    }
    if (key === 'BACKSPACE') {
      this.onBackspace();
      return;
    }
    if (key === 'SEND') {
      this.onSend();
      return;
    }
    if (key === 'SPACE') {
      this.onChar(' ');
      return;
    }

    const out = this.mode === 'alpha' && this.shift ? key.toUpperCase() : key;
    this.onChar(out);
    if (this.mode === 'alpha' && this.shift) {
      this.shift = false;
      this.render();
    }
  }

  renderEmojiGrid(query = '') {
    const q = query.trim().toLowerCase();
    const items = q
      ? EMOJI_LIST.filter((e) => e.tags.includes(q) || e.char === q)
      : EMOJI_LIST;

    this.emojiGridEl.innerHTML = '';
    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emoji-btn';
      btn.textContent = item.char;
      btn.title = item.tags.split(' ')[0];
      btn.addEventListener('click', () => {
        this.playClickSound();
        this.triggerHaptics();
        this.onChar(item.char);
      });
      this.emojiGridEl.appendChild(btn);
    }
  }

  render() {
    const lang = this.getSourceLang();
    const layout = this.mode === 'symbols'
      ? LAYOUTS.symbols
      : (lang === 'es' ? LAYOUTS.es : LAYOUTS.default);

    this.rowsEl.innerHTML = '';

    layout.forEach((row, idx) => {
      const rowEl = document.createElement('div');
      const isAccentRow = this.mode === 'alpha' && lang === 'es' && idx === 0;
      rowEl.className = `kbd-row${isAccentRow ? ' accent-row' : ''}`;

      for (const key of row) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'kbd-key';
        btn.dataset.key = key.toLowerCase();

        if (key === 'SHIFT') {
          btn.classList.add('special');
          if (this.shift) btn.classList.add('active-shift');
          btn.textContent = '⇧';
          btn.setAttribute('aria-label', 'Mayúsculas');
        } else if (key === 'BACKSPACE') {
          btn.classList.add('special');
          btn.textContent = '⌫';
          btn.setAttribute('aria-label', 'Borrar');
        } else if (key === 'NUM') {
          btn.classList.add('special');
          btn.textContent = '?123';
        } else if (key === 'ABC') {
          btn.classList.add('special');
          btn.textContent = 'ABC';
        } else if (key === 'EMOJI') {
          btn.classList.add('special');
          btn.textContent = '😊';
          btn.setAttribute('aria-label', 'Emojis');
        } else if (key === 'SPACE') {
          btn.classList.add('spacebar');
          btn.textContent = `Keyla · ${getLangName(lang)}`;
          btn.setAttribute('aria-label', 'Espacio');
        } else if (key === 'SEND') {
          btn.classList.add('action-send');
          btn.textContent = 'Enviar ↵';
        } else {
          btn.textContent = this.mode === 'alpha' && this.shift ? key.toUpperCase() : key;
        }

        let handledByPointer = false;
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault(); // Keep focus / prevent mobile zoom glitches
          handledByPointer = true;
          this.handleKeyPress(key);
          setTimeout(() => { handledByPointer = false; }, 400);
        });
        btn.addEventListener('click', (e) => {
          if (handledByPointer) return;
          e.preventDefault();
          this.handleKeyPress(key);
        });

        rowEl.appendChild(btn);
      }

      this.rowsEl.appendChild(rowEl);
    });
  }
}
