// Pestaña "Descubrir": enlaces organizados y búsquedas rápidas en otros sitios.
window.LINKS = [
  { group: 'Leer', items: [
    { n: 'NHK News Web Easy', d: 'Noticias reales en japonés fácil, con furigana', u: 'https://www3.nhk.or.jp/news/easy/' },
    { n: 'Tadoku – libros gratis', d: 'Lecturas graduadas por nivel (empieza en el 0)', u: 'https://tadoku.org/japanese/en/free-books-en/' },
    { n: 'Watanoc', d: 'Artículos cortos para principiantes', u: 'https://watanoc.com/' },
    { n: 'Satori Reader', d: 'Historias con audio y explicaciones (de pago, tiene muestra)', u: 'https://www.satorireader.com/' }
  ]},
  { group: 'Escuchar', items: [
    { n: 'NHK Easy Japanese (en español)', d: 'Curso de conversación con audio, explicado en español', u: 'https://www.nhk.or.jp/lesson/es/' },
    { n: 'Nihongo con Teppei', d: 'Podcast corto, para principiantes', u: 'https://nihongoconteppei.com/' },
    { n: 'Comprehensible Japanese', d: 'Videos de input comprensible, muy fáciles', u: 'https://www.youtube.com/@cijapanese' },
    { n: 'Erin, desafío japonés', d: 'Videos de situaciones cotidianas (Japan Foundation)', u: 'https://www.erin.jpf.go.jp/es/' }
  ]},
  { group: 'Gramática', items: [
    { n: 'Guía de Tae Kim', d: 'La guía clásica, de cero a intermedio', u: 'https://guidetojapanese.org/learn/' },
    { n: 'Tofugu – gramática', d: 'Explicaciones claras de cada punto', u: 'https://www.tofugu.com/japanese-grammar/' },
    { n: 'Bunpro – puntos gramaticales', d: 'Lista por nivel JLPT con ejemplos', u: 'https://bunpro.jp/grammar_points' },
    { n: 'Cure Dolly', d: 'Videos que explican la lógica del japonés', u: 'https://www.youtube.com/@organicjapanesewithcuredolly' }
  ]},
  { group: 'Cursos y herramientas', items: [
    { n: 'Minato (Japan Foundation)', d: 'Cursos gratis en línea, también en español', u: 'https://minato-jf.jp/' },
    { n: 'Marugoto', d: 'Materiales oficiales del curso Marugoto', u: 'https://www.marugoto.org/' },
    { n: 'OJAD – acento tonal', d: 'Cómo suena el acento de cada palabra', u: 'https://www.gavo.t.u-tokyo.ac.jp/ojad/' },
    { n: 'jpdb.io', d: 'Vocabulario de anime, novelas y dramas por frecuencia', u: 'https://jpdb.io/' }
  ]}
];
// Búsquedas: {q} se reemplaza por la palabra
window.LOOKUPS = [
  { n: 'Jisho', u: 'https://jisho.org/search/{q}' },
  { n: 'Tatoeba (frases ES)', u: 'https://tatoeba.org/es/sentences/search?query={q}&from=jpn&to=spa' },
  { n: 'Massif (ejemplos)', u: 'https://massif.la/ja/search?q={q}' },
  { n: 'ImmersionKit (anime)', u: 'https://www.immersionkit.com/dictionary?keyword={q}' },
  { n: 'Forvo (audio)', u: 'https://forvo.com/word/{q}/#ja' },
  { n: 'Imágenes', u: 'https://www.google.com/search?tbm=isch&q={q}' }
];
