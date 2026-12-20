# Keyla — AI Translator Keyboard (App Web Interactiva)

Aplicación web interactiva inspirada en **Keyla: AI Translator Keyboard**, diseñada para aprender idiomas mientras escribes mensajes cotidianos desde navegador móvil o escritorio.

## Funciones incluidas

1. **Barra de traducción en vivo sobre el teclado**
   - Escribe en tu idioma (Español, Inglés, Francés, Portugués, Alemán, Italiano, Japonés o Turco) y ve la traducción en tiempo real justo encima del teclado.
   - Intercambio rápido de idiomas (`⇄`), copia en 1 toque, pronunciación completa (`🔊`) y envío directo del mensaje traducido (`Usar ↗`).
2. **Motor de traducción híbrido**
   - **Gratis en vivo (por defecto):** respuesta instantánea con diccionario bilingüe offline integrado + refinamiento automático online gratuito (MyMemory).
   - **IA Contextual opcional (Gemini / OpenAI):** conecta tu propia API key en **Ajustes** (guardada solo en tu navegador) para traducciones naturales con control de tono (*Natural, Casual, Formal, Cercano*) y mejora automática al pausar.
3. **Vocabulario con 1 toque + pronunciación (TTS)**
   - Cada palabra en la barra traducida es interactiva: **1 toque** la guarda en tu mazo de vocabulario con su significado y frase de contexto; **doble toque** reproduce su pronunciación nativa.
4. **Teclado táctil en pantalla + emojis buscables**
   - Teclado QWERTY (con `Ñ` y acentos en español), modo símbolos `?123`, buscador de emojis en español/inglés, sonido táctil sintetizado y vibración háptica en móvil.
   - Sincronizado también con tu teclado físico en escritorio.
5. **Repetición espaciada (SRS) y Mini-Quiz**
   - Tarjetas inteligentes con calificación (*Otra vez, Difícil, Bien, Fácil*), racha diaria y mini-quizzes interactivos generados desde tu propio vocabulario.
6. **Instalable como PWA + Modo oscuro**
   - Incluye `manifest.json` y `sw.js` para instalarla en la pantalla de inicio de Android/iOS y usarla incluso sin conexión.

## Cómo ejecutarla en local

No requiere compilación ni dependencias externas. Solo sirve la carpeta con cualquier servidor estático:

```bash
# Con Python 3
python3 -m http.server 8080

# O con Node.js
npx serve .
```

Luego abre `http://localhost:8080` en tu navegador.

## Publicar gratis en GitHub Pages

1. Entra en tu repositorio en GitHub → **Settings** → **Pages**.
2. En **Source**, selecciona **Deploy from a branch** → rama `main` y carpeta `/ (root)`.
3. Guarda los cambios y en 1 minuto tendrás tu enlace público HTTPS instalable en tu teléfono.
