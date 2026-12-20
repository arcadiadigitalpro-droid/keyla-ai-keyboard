// Supported languages, starter phrases, bilingual offline lexicon, and searchable emojis

export const LANGUAGES = [
  { code: 'es', name: 'Español', short: 'ES', flag: '🇪🇸', speech: 'es-ES' },
  { code: 'en', name: 'English', short: 'EN', flag: '🇺🇸', speech: 'en-US' },
  { code: 'fr', name: 'Français', short: 'FR', flag: '🇫🇷', speech: 'fr-FR' },
  { code: 'pt', name: 'Português', short: 'PT', flag: '🇧🇷', speech: 'pt-BR' },
  { code: 'de', name: 'Deutsch', short: 'DE', flag: '🇩🇪', speech: 'de-DE' },
  { code: 'it', name: 'Italiano', short: 'IT', flag: '🇮🇹', speech: 'it-IT' },
  { code: 'ja', name: '日本語', short: 'JA', flag: '🇯🇵', speech: 'ja-JP' },
  { code: 'tr', name: 'Türkçe', short: 'TR', flag: '🇹🇷', speech: 'tr-TR' }
];

export const CONTEXT_PRESETS = {
  whatsapp: {
    label: 'WhatsApp',
    messages: [
      {
        dir: 'received',
        text: 'Hey! Are we still on for coffee this afternoon?',
        sub: '¡Hola! ¿Seguimos en pie para el café esta tarde?',
        lang: 'en'
      }
    ]
  },
  instagram: {
    label: 'Instagram',
    messages: [
      {
        dir: 'received',
        text: 'Love your latest post! Where was that photo taken?',
        sub: '¡Me encanta tu última publicación! ¿Dónde tomaste esa foto?',
        lang: 'en'
      }
    ]
  },
  email: {
    label: 'Email',
    messages: [
      {
        dir: 'received',
        text: 'Hi, could you please share the updated schedule before Friday?',
        sub: 'Hola, ¿podrías compartir la agenda actualizada antes del viernes?',
        lang: 'en'
      }
    ]
  },
  notes: {
    label: 'Notas',
    messages: [
      {
        dir: 'received',
        text: 'Practice writing everyday sentences in your native language and tap new words in Keyla.',
        sub: 'Practica escribiendo frases cotidianas en tu idioma y toca palabras nuevas en Keyla.',
        lang: 'en'
      }
    ]
  }
};

export const QUICK_PHRASES = {
  es: [
    '¿A qué hora nos vemos hoy?',
    '¡Claro que sí! Nos vemos a las cinco.',
    '¿Puedes enviarme los archivos por favor?',
    'Me encantó nuestra reunión de ayer.',
    'Estoy aprendiendo inglés mientras escribo.'
  ],
  en: [
    'What time are we meeting today?',
    'Sounds great! See you at five.',
    'Could you send me the files please?',
    'I really enjoyed our meeting yesterday.',
    'I am learning Spanish as I type.'
  ],
  fr: [
    'À quelle heure on se retrouve ?',
    'Merci beaucoup pour ton aide !',
    'Je suis en route maintenant.'
  ],
  pt: [
    'Que horas vamos nos encontrar hoje?',
    'Muito obrigado pela sua ajuda!',
    'Estou aprendendo inglês enquanto escrevo.'
  ]
};

export const STARTER_VOCAB = [
  {
    id: 'starter-1',
    word: 'schedule',
    meaning: 'horario / agenda',
    sourceLang: 'es',
    targetLang: 'en',
    context: 'Could you share the updated schedule before Friday?',
    box: 1,
    nextReview: Date.now() - 1000,
    createdAt: Date.now() - 86400000
  },
  {
    id: 'starter-2',
    word: 'afternoon',
    meaning: 'tarde',
    sourceLang: 'es',
    targetLang: 'en',
    context: 'Are we still on for coffee this afternoon?',
    box: 2,
    nextReview: Date.now() - 1000,
    createdAt: Date.now() - 72000000
  },
  {
    id: 'starter-3',
    word: 'looking forward',
    meaning: 'tener muchas ganas / esperar con ilusión',
    sourceLang: 'es',
    targetLang: 'en',
    context: 'I am looking forward to seeing you soon.',
    box: 1,
    nextReview: Date.now() - 1000,
    createdAt: Date.now() - 48000000
  },
  {
    id: 'starter-4',
    word: 'actually',
    meaning: 'en realidad / de hecho',
    sourceLang: 'es',
    targetLang: 'en',
    context: 'Actually, that works much better for me.',
    box: 3,
    nextReview: Date.now() + 86400000,
    createdAt: Date.now() - 36000000
  }
];

// High-frequency phrase translations for instant offline accuracy
export const OFFLINE_PHRASES = {
  'es->en': {
    'hola': 'Hello',
    'hola, ¿cómo estás?': 'Hi, how are you?',
    '¿cómo estás?': 'How are you?',
    'buenos días': 'Good morning',
    'buenas tardes': 'Good afternoon',
    'buenas noches': 'Good evening',
    'muchas gracias': 'Thank you very much',
    'gracias': 'Thank you',
    'de nada': "You're welcome",
    'por favor': 'Please',
    'lo siento': "I'm sorry",
    '¿a qué hora nos vemos hoy?': 'What time are we meeting today?',
    '¡claro que sí! nos vemos a las cinco.': 'Of course! See you at five.',
    '¿puedes enviarme los archivos por favor?': 'Could you send me the files please?',
    'me encantó nuestra reunión de ayer.': 'I loved our meeting yesterday.',
    'estoy aprendiendo inglés mientras escribo.': 'I am learning English as I type.',
    'nos vemos mañana': 'See you tomorrow',
    'estoy en camino': "I'm on my way",
    'te llamo luego': "I'll call you later",
    'qué buena idea': 'What a great idea',
    'tengo una pregunta': 'I have a question',
    '¿dónde estás?': 'Where are you?',
    'perfecto, gracias': 'Perfect, thank you'
  },
  'en->es': {
    'hello': 'Hola',
    'hi, how are you?': 'Hola, ¿cómo estás?',
    'how are you?': '¿Cómo estás?',
    'good morning': 'Buenos días',
    'good afternoon': 'Buenas tardes',
    'good evening': 'Buenas noches',
    'thank you very much': 'Muchas gracias',
    'thank you': 'Gracias',
    "you're welcome": 'De nada',
    'what time are we meeting today?': '¿A qué hora nos vemos hoy?',
    'sounds great! see you at five.': '¡Suena genial! Nos vemos a las cinco.',
    'could you send me the files please?': '¿Podrías enviarme los archivos por favor?',
    'i really enjoyed our meeting yesterday.': 'Realmente disfruté nuestra reunión de ayer.',
    'i am learning spanish as i type.': 'Estoy aprendiendo español mientras escribo.',
    'see you tomorrow': 'Nos vemos mañana',
    "i'm on my way": 'Estoy en camino'
  },
  'es->fr': {
    'hola': 'Bonjour',
    '¿cómo estás?': 'Comment ça va ?',
    'muchas gracias': 'Merci beaucoup',
    '¿a qué hora nos vemos hoy?': "À quelle heure on se retrouve aujourd'hui ?",
    '¡claro que sí! nos vemos a las cinco.': 'Bien sûr ! À cinq heures.',
    'estoy aprendiendo inglés mientras escribo.': "J'apprends en écrivant."
  },
  'es->pt': {
    'hola': 'Olá',
    '¿cómo estás?': 'Como você está?',
    'muchas gracias': 'Muito obrigado',
    '¿a qué hora nos vemos hoy?': 'Que horas nos encontramos hoje?',
    '¡claro que sí! nos vemos a las cinco.': 'Claro que sim! Nos vemos às cinco.',
    'estoy aprendiendo inglés mientras escribo.': 'Estou aprendendo enquanto escrevo.'
  },
  'es->de': {
    'hola': 'Hallo',
    '¿cómo estás?': 'Wie geht es dir?',
    'muchas gracias': 'Vielen Dank',
    '¿a qué hora nos vemos hoy?': 'Um wie viel Uhr treffen wir uns heute?'
  },
  'es->it': {
    'hola': 'Ciao',
    '¿cómo estás?': 'Come stai?',
    'muchas gracias': 'Grazie mille',
    '¿a qué hora nos vemos hoy?': 'A che ora ci vediamo oggi?'
  },
  'es->ja': {
    'hola': 'こんにちは',
    '¿cómo estás?': 'お元気ですか？',
    'muchas gracias': 'ありがとうございます'
  }
};

// Core bilingual word dictionary for instant offline word-by-word translation & single-word meanings
export const ES_EN_DICT = {
  hola: 'hello', adios: 'goodbye', adiós: 'goodbye', gracias: 'thanks', por: 'for', favor: 'please',
  si: 'yes', sí: 'yes', no: 'no', claro: 'of course', bueno: 'good', buena: 'good', genial: 'great',
  perfecto: 'perfect', excelente: 'excellent', hoy: 'today', mañana: 'tomorrow', ayer: 'yesterday',
  ahora: 'now', luego: 'later', pronto: 'soon', siempre: 'always', nunca: 'never', tarde: 'afternoon',
  noche: 'night', dia: 'day', día: 'day', semana: 'week', hora: 'time', tiempo: 'time',
  yo: 'I', tu: 'you', tú: 'you', el: 'the', él: 'he', ella: 'she', nosotros: 'we', ellos: 'they',
  mi: 'my', mis: 'my', nuestro: 'our', nuestra: 'our', este: 'this', esta: 'this', eso: 'that',
  que: 'that', qué: 'what', como: 'how', cómo: 'how', donde: 'where', dónde: 'where',
  cuando: 'when', cuándo: 'when', quien: 'who', quién: 'who', porque: 'because',
  estoy: 'I am', eres: 'you are', es: 'is', somos: 'we are', son: 'are', tengo: 'I have',
  tienes: 'you have', tiene: 'has', quiero: 'I want', quieres: 'you want', necesito: 'I need',
  puedo: 'I can', puedes: 'can you', podemos: 'we can', voy: 'I am going', vamos: 'let us go',
  vemos: 'meet', ver: 'see', hablar: 'talk', escribir: 'write', escribo: 'I type',
  aprendiendo: 'learning', aprender: 'learn', traducir: 'translate', enviar: 'send',
  enviarme: 'send me', compartir: 'share', ayudar: 'help', ayuda: 'help', trabajar: 'work',
  trabajo: 'work', proyecto: 'project', reunion: 'meeting', reunión: 'meeting',
  archivo: 'file', archivos: 'files', mensaje: 'message', mensajes: 'messages',
  foto: 'photo', cafe: 'coffee', café: 'coffee', comida: 'food', agua: 'water',
  casa: 'home', oficina: 'office', ciudad: 'city', viaje: 'trip', amigo: 'friend',
  amiga: 'friend', familia: 'family', pregunta: 'question', respuesta: 'answer',
  idea: 'idea', problema: 'problem', solucion: 'solution', solución: 'solution',
  feliz: 'happy', cansado: 'tired', listo: 'ready', lista: 'ready', nuevo: 'new', nueva: 'new',
  grande: 'big', pequeño: 'small', rapido: 'fast', rápido: 'fast', facil: 'easy', fácil: 'easy',
  dificil: 'hard', difícil: 'hard', importante: 'important', mejor: 'better', mucho: 'much',
  mucha: 'a lot of', muy: 'very', mas: 'more', más: 'more', tambien: 'also', también: 'also',
  pero: 'but', con: 'with', sin: 'without', para: 'for', en: 'in', de: 'of', del: 'of the',
  a: 'to', al: 'to the', la: 'the', los: 'the', las: 'the', un: 'a', una: 'a', y: 'and', o: 'or',
  ingles: 'English', inglés: 'English', español: 'Spanish', frances: 'French', francés: 'French',
  idioma: 'language', palabra: 'word', palabras: 'words', teclado: 'keyboard',
  mientras: 'while', me: 'me', te: 'you', nos: 'us', encanta: 'love', encanto: 'loved',
  encantó: 'loved', cinco: 'five', tres: 'three', dos: 'two', uno: 'one',
  camino: 'way', agenda: 'schedule', horario: 'schedule', viernes: 'Friday', lunes: 'Monday'
};

// Build reverse EN -> ES dictionary automatically
export const EN_ES_DICT = Object.entries(ES_EN_DICT).reduce((acc, [es, en]) => {
  const key = en.toLowerCase();
  if (!acc[key]) acc[key] = es;
  return acc;
}, {
  'what': 'qué', 'time': 'hora', 'are': 'están', 'we': 'nosotros', 'meeting': 'reunión',
  'today': 'hoy', 'coffee': 'café', 'afternoon': 'tarde', 'schedule': 'horario',
  'updated': 'actualizado', 'before': 'antes de', 'friday': 'viernes', 'could': 'podrías',
  'please': 'por favor', 'share': 'compartir', 'files': 'archivos', 'send': 'enviar',
  'yesterday': 'ayer', 'loved': 'encantó', 'learning': 'aprendiendo', 'type': 'escribes',
  'write': 'escribir', 'english': 'inglés', 'spanish': 'español', 'actually': 'en realidad',
  'course': 'claro', 'five': 'cinco', 'see': 'ver', 'soon': 'pronto', 'thanks': 'gracias',
  'thank': 'agradecer', 'you': 'tú', 'very': 'muy', 'much': 'mucho', 'hello': 'hola',
  'hi': 'hola', 'hey': 'oye', 'still': 'todavía', 'love': 'encanta', 'latest': 'última',
  'post': 'publicación', 'where': 'dónde', 'photo': 'foto', 'taken': 'tomada',
  'great': 'genial', 'sounds': 'suena', 'really': 'realmente', 'enjoyed': 'disfruté',
  'words': 'palabras', 'word': 'palabra', 'keyboard': 'teclado', 'everyday': 'cotidianas',
  'sentences': 'frases', 'native': 'nativo', 'language': 'idioma', 'tap': 'tocar'
});

export const EMOJI_LIST = [
  { char: '😊', tags: 'feliz sonrisa happy smile' },
  { char: '😂', tags: 'risa jaja laugh lol' },
  { char: '🔥', tags: 'fuego genial fire lit' },
  { char: '❤️', tags: 'amor corazon heart love' },
  { char: '👍', tags: 'bien ok pulgar thumbs up' },
  { char: '🙌', tags: 'celebrar manos yay hands' },
  { char: '✨', tags: 'brillo ia magia sparkles ai' },
  { char: '☕', tags: 'cafe coffee bebida' },
  { char: '🎉', tags: 'fiesta celebrar party' },
  { char: '🙏', tags: 'gracias por favor please thanks' },
  { char: '😍', tags: 'enamorado encanta love eyes' },
  { char: '🤔', tags: 'pensando duda thinking' },
  { char: '😎', tags: 'genial gafas cool' },
  { char: '🚀', tags: 'cohete rapido rocket launch' },
  { char: '💡', tags: 'idea foco tip' },
  { char: '📚', tags: 'libros estudiar aprender books study' },
  { char: '🗣️', tags: 'hablar idioma pronunciar speak' },
  { char: '🌍', tags: 'mundo idiomas world globe' },
  { char: '👋', tags: 'hola adios saludo wave' },
  { char: '🤝', tags: 'acuerdo trato handshake' },
  { char: '⚡', tags: 'rapido energia rayo fast' },
  { char: '🎯', tags: 'meta objetivo target' },
  { char: '😅', tags: 'nervioso risa sweat smile' },
  { char: '🥳', tags: 'cumple fiesta party' },
  { char: '📅', tags: 'calendario fecha agenda calendar' },
  { char: '⏰', tags: 'hora reloj alarma time clock' },
  { char: '📎', tags: 'archivo adjunto clip file' },
  { char: '💬', tags: 'mensaje chat hablar message' },
  { char: '✅', tags: 'listo hecho check done' },
  { char: '🌟', tags: 'estrella guardar star favorite' }
];
