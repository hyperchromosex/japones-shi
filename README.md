# japonés-shi 日本語

App web minimalista para practicar japonés: vocabulario con repetición espaciada, conjugaciones, lectura rápida de kana, listas propias y una pestaña para descubrir recursos. Corre entera en el navegador, sin servidor ni cuentas.

## Cómo abrirla

**Opción A: web (GitHub Pages).** La app queda en `https://hyperchromosex.github.io/japones-shi/` y se actualiza sola cada vez que hay cambios en `main`.
Para activarla, una sola vez: en GitHub, **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**. A los 1–2 minutos la URL funciona.

**Opción B: local.** Clona el repo (por ejemplo, desde VS Code) y abre `abrir-japones.bat`: hace `git pull` para traer los cambios y abre la app en Edge.

**Acceso directo en el escritorio.** Desde la carpeta del repo, en PowerShell:

```powershell
# Web (opción A), en ventana propia de Edge sin barras:
powershell -ExecutionPolicy Bypass -File .\crear-acceso-directo.ps1 -Web
# Local (opción B):
powershell -ExecutionPolicy Bypass -File .\crear-acceso-directo.ps1
```

> El progreso se guarda en el navegador y **es distinto para cada opción**: lo que estudies en la versión web no aparece en la local, y al revés. Usa siempre la misma. Para pasar el progreso de una a otra, o a otro computador, usa **Ajustes → Copia de seguridad**.

## Qué tiene

- **Repasar**: repetición espaciada con FSRS-5, el algoritmo que usa Anki hoy. Cada palabra tiene dos tarjetas: reconocer (japonés → significado) y producir (significado → japonés, escribiendo en romaji, que se convierte en kana mientras escribes).
- **Aprender nuevas**: lotes de 5 a 15 palabras (N5, N4 o tus listas). Primero se presentan y luego cada una pasa por tres pruebas: elegir el significado, elegir la palabra y escribirla. Después entran a tus repasos.
- **Kanji**: se desbloquean con las palabras que ya aprendiste (primero los que aparecen en más de tus palabras). Cada kanji trae significado en español, lecturas on/kun y palabras de ejemplo. Fácil: elegir el significado; difícil: escribir una lectura. Entran al mismo repaso diario.
- **Gramática**: 6 unidades (partículas, estructura de la oración, adjetivos い, adjetivos な, conexión de oraciones y preguntas) con 48 puntos. Cada punto trae explicación en español, forma y ejemplos con furigana; se practica completando oraciones (fácil: elegir, difícil: escribir) y entra al repaso diario.
- **Práctica libre**: una o varias listas combinadas, sin tocar el calendario de repasos. Hay listas automáticas: *Difíciles* (falladas 3 veces o más), *Fallos de esta semana*, *Aprendidas hoy* y *Todas las aprendidas*.
- **Conjugación**: ます, ません, ました, て, た, ない, なかった, たい, ましょう, potencial, volitivo y formas de adjetivos い/な. Pregunta más las formas en las que fallas más.
- **Kana rápido**: 60 segundos leyendo palabras en hiragana, katakana o mixto.
- **Racha**: un día cuenta cuando llegas a la meta diaria de respuestas. Cada 7 días ganas un congelador ❄ (máximo 2) que se usa solo si fallas un día.
- **Listas**: crea listas, busca palabras por kanji, kana, romaji o español, y agrega palabras propias (por ejemplo, las de Duolingo).
- **Descubrir**: palabra del día, enlaces organizados y búsqueda rápida en Jisho, Tatoeba, Massif, ImmersionKit y Forvo.

**Atajos:** `1–4` calificar o elegir · `Espacio` voltear · `Enter` seguir · `Tab` no sé · `A` audio · `L` agregar a lista · `Esc` salir.

El audio usa las voces japonesas de Windows. Si no suena, en Windows ve a **Configuración → Hora e idioma → Voz** y agrega una voz de japonés.

## Estructura

```
index.html        entrada (sin paso de compilación; funciona con file:// y en Pages)
css/app.css       estilos
js/app.js         interfaz, sesiones, listas, racha, ajustes
js/fsrs.js        algoritmo de repetición espaciada
js/conj.js        conjugaciones
js/kana.js        romaji → kana, normalización
js/links.js       enlaces de la pestaña Descubrir
data/vocab.js     vocabulario JLPT N5–N4 (1.386 palabras)
data/grammar.js   48 puntos de gramática con ejemplos (tools/build_grammar.py)
data/kanji_extra.js  kanji parecidos y oraciones de ejemplo por kanji
data/kanji.js     778 kanji que aparecen en ese vocabulario (KANJIDIC2)
```

## Créditos y licencias de los datos

- Listas JLPT de Jonathan Waller (tanos.co.uk), CC BY, vía [open-anki-jlpt-decks](https://github.com/jamsinclair/open-anki-jlpt-decks) (MIT).
- Kanji, lecturas y significados en español de [KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project), © EDRDG, CC BY-SA 4.0.
- Gramática: explicaciones traducidas al español de [OpenJLPT](https://github.com/evanclan/OpenJLPT) (explicaciones originales revisadas, CC BY-SA 4.0); ejemplos de OpenJLPT y Tatoeba.
- Oraciones de ejemplo de [Tatoeba](https://tatoeba.org) (CC BY 2.0 FR), seleccionadas y con furigana vía [OpenJLPT](https://github.com/evanclan/OpenJLPT) (CC BY-SA 4.0).
- Kanji parecidos: [niai](https://github.com/mrahhal/niai) (MIT) y KRADFILE (EDRDG, CC BY-SA 4.0), más una lista corta de pares clásicos.
- Clases gramaticales de [JMdict](https://www.edrdg.org/jmdict/j_jmdict.html), © EDRDG, CC BY-SA 4.0.
- Significados en español traducidos para este proyecto.
