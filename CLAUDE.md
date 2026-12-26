# Notas para mantener japonés-shi

App personal de Damy para practicar japonés. Él pide cambios en el chat; los cambios se hacen aquí y se suben a `main` (GitHub Pages publica desde `main` / raíz).

## Reglas
- **Sin paso de compilación ni dependencias.** Todo debe funcionar abriendo `index.html` con `file://` en Edge: solo `<script>` clásicos (nada de `type="module"`, nada de `fetch` a archivos locales). Los datos van como `window.X = ...` en `.js`.
- **Una sola pantalla** en las sesiones de práctica: su pantalla es de 1366×768 (≈657 px útiles en Edge). Probar con viewport 1366×657 sin scroll.
- **Minimalista:** pocas pestañas (Estudiar, Listas, Gramática, Comparar, Descubrir). Lo nuevo va como modo dentro de Estudiar o como opción en Ajustes, no como pestaña nueva, salvo que él lo pida.
- Interfaz en **español**; significados en español, inglés solo como respaldo (`en`).
- El progreso vive en `localStorage` bajo la clave `japones-shi:v1`. Si cambia el formato del estado, **migrar** en `load()`; nunca romper el progreso guardado.
- Atajos de teclado en todo: 1–4, Espacio, Enter, Tab, A, L, Esc.

## Datos
`data/vocab.js` se genera con un script (lista JLPT N5–N4 de open-anki-jlpt-decks + clases gramaticales de JMdict + traducciones al español). Campos: `id, w (palabra), r (lectura), es, en, lv (N5/N4), t (clase: v1, v5k…, vs, vs-i, vk, adj-i, adj-na)`. Los ids de palabras propias empiezan en 100000. `data/kanji.js` (tools/build_kanji.py, KANJIDIC2): `k, es, en, on, kun, s, lv, f`. Claves de tarjetas: `<id>:r` reconocer, `<id>:p` escribir, `K<kanji>:m` significado, `K<kanji>:y` lectura, `G<punto>:m` gramática (elegir), `G<punto>:t` gramática (escribir). `data/grammar.js` sale de `tools/build_grammar.py` (OpenJLPT + Tatoeba; revisar a mano cada hueco con el modo `review` y corregir en OVR). No cambiar ids existentes: las tarjetas guardadas dependen de ellos.
`data/examples.js` sale de `tools/build_examples.py` (oraciones de Tatoeba vía OpenJLPT analizadas con fugashi + unidic-lite; palabras extra de OpenJLPT/JMdict): `SENT` (tabla de oraciones), `KEX2` (índices por kanji, variando palabra y lectura), `VEX` (índices por id de palabra), `KW2` (palabras extra para kanji con menos de 3), `GMORE` (oraciones extra por punto de gramática con hueco ya verificado: una sola coincidencia por oración). `data/compare.js` (`tools/build_compare.py`, ~2.7 MB, se carga solo al abrir Comparar): `KC[kanji] = [es, on, kun, trazos, paths KanjiVG, palabras, índices CSENT]` para los jōyō + los de la app; `CSENT` oraciones. Necesita `kanjivg/` clonado en la carpeta de trabajo. Las pestañas de una pantalla usan `.wrap.fit` + `fitApp()` (zoom automático si no caben). La práctica de gramática recorre `ex + GMORE` en orden fijo por punto; el avance vive en `S.gRot`.

## Verificación de contenido
Todo lo que la app enseña debe estar respaldado por datos verificados: lecturas y clases gramaticales contra JMdict, kanji contra KANJIDIC2. Las correcciones manuales viven en `tools/build.py` (FIX_W, T_FIX, NO_CONJ, NO_SURU). Los enunciados en español de Conjugación salen de `js/es_conj.js` (conjugador de español con irregulares; si no hay enunciado seguro devuelve null y se muestra el nombre de la forma). Las conjugaciones se prueban con `node tools/verify_conj.js` (tabla de referencia de libro de texto); correrlo después de tocar `js/conj.js` o los datos.

## Publicar
Antes de cada commit que cambie la app, correr `sh tools/bump.sh`: actualiza `version.json` y los `?v=` de `index.html`. Así el navegador no usa archivos viejos y la app muestra el aviso «Nueva versión disponible».

## Probar
Playwright + Chrome con viewport 1366×657 abriendo `file://.../index.html`; revisar que no haya errores de consola y tomar capturas de cada modo.
