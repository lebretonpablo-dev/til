// Every language Til knows. To add one, add a line here: nothing else is required.
//   code     : ISO code (also used to find the subtitles)
//   name     : the language's own name, shown in the menus
//   english  : how the AI is told about it (be precise about the variety)
//   speech   : voice used to read sentences aloud
//   captions : other codes YouTube uses for it
//   noSpaces : words are not separated by spaces
//   rtl      : written from right to left
//   sample   : sentence to try Til on the first day
//   ui       : the interface is translated (see /locales); otherwise it is in English
(() => {
  const LANGUAGES = [
    { code: 'en', name: 'English', english: 'English', speech: 'en-US', ui: true, sample: "I like to learn languages with music." },
    { code: 'es', name: 'Español (Latinoamérica)', english: 'Latin American Spanish (as spoken in Mexico)', speech: 'es-MX', ui: true, sample: "Me gusta aprender idiomas con música." },
    { code: 'fr', name: 'Français', english: 'French', speech: 'fr-FR', ui: true, sample: "J'aime apprendre des langues avec la musique." },
    { code: 'pt', name: 'Português (Brasil)', english: 'Brazilian Portuguese', speech: 'pt-BR', ui: true, sample: "Eu gosto de aprender idiomas com música." },
    { code: 'de', name: 'Deutsch', english: 'German', speech: 'de-DE', ui: true, sample: "Ich lerne gern Sprachen mit Musik." },
    { code: 'it', name: 'Italiano', english: 'Italian', speech: 'it-IT', ui: true, sample: "Mi piace imparare le lingue con la musica." },
    { code: 'ru', name: 'Русский', english: 'Russian', speech: 'ru-RU', ui: true, sample: "Я люблю учить языки с музыкой." },
    { code: 'ar', name: 'العربية', english: 'Modern Standard Arabic', speech: 'ar-SA', rtl: true, ui: true, sample: "أحب تعلم اللغات مع الموسيقى." },
    { code: 'zh', name: '中文（简体）', english: 'Mandarin Chinese (simplified characters)', speech: 'zh-CN', noSpaces: true, ui: true, captions: ['zh-Hans', 'zh-CN', 'zh-SG', 'zh-TW', 'zh-Hant'], sample: "我喜欢听音乐学习语言。" },
    { code: 'ja', name: '日本語', english: 'Japanese', speech: 'ja-JP', noSpaces: true, ui: true, sample: "私は音楽で言語を学ぶのが好きです。" },
    { code: 'ko', name: '한국어', english: 'Korean', speech: 'ko-KR', sample: "저는 음악으로 언어를 배우는 것을 좋아해요." },
    { code: 'hi', name: 'हिन्दी', english: 'Hindi', speech: 'hi-IN', sample: "मुझे संगीत के साथ भाषाएँ सीखना पसंद है।" },
    { code: 'bn', name: 'বাংলা', english: 'Bengali', speech: 'bn-IN', sample: "আমি গান শুনে ভাষা শিখতে ভালোবাসি।" },
    { code: 'id', name: 'Bahasa Indonesia', english: 'Indonesian', speech: 'id-ID', sample: "Saya suka belajar bahasa dengan musik." },
    { code: 'vi', name: 'Tiếng Việt', english: 'Vietnamese', speech: 'vi-VN', sample: "Tôi thích học ngôn ngữ bằng âm nhạc." },
    { code: 'th', name: 'ไทย', english: 'Thai', speech: 'th-TH', noSpaces: true, sample: "ฉันชอบเรียนภาษาด้วยดนตรี" },
    { code: 'tr', name: 'Türkçe', english: 'Turkish', speech: 'tr-TR', sample: "Müzikle dil öğrenmeyi seviyorum." },
    { code: 'nl', name: 'Nederlands', english: 'Dutch', speech: 'nl-NL', sample: "Ik leer graag talen met muziek." },
    { code: 'pl', name: 'Polski', english: 'Polish', speech: 'pl-PL', sample: "Lubię uczyć się języków z muzyką." },
    { code: 'uk', name: 'Українська', english: 'Ukrainian', speech: 'uk-UA', sample: "Я люблю вивчати мови з музикою." },
    { code: 'cs', name: 'Čeština', english: 'Czech', speech: 'cs-CZ', sample: "Rád se učím jazyky s hudbou." },
    { code: 'ro', name: 'Română', english: 'Romanian', speech: 'ro-RO', sample: "Îmi place să învăț limbi cu muzică." },
    { code: 'hu', name: 'Magyar', english: 'Hungarian', speech: 'hu-HU', sample: "Szeretek zenével nyelveket tanulni." },
    { code: 'el', name: 'Ελληνικά', english: 'Greek', speech: 'el-GR', sample: "Μου αρέσει να μαθαίνω γλώσσες με μουσική." },
    { code: 'sv', name: 'Svenska', english: 'Swedish', speech: 'sv-SE', sample: "Jag gillar att lära mig språk med musik." },
    { code: 'no', name: 'Norsk', english: 'Norwegian (Bokmål)', speech: 'nb-NO', captions: ['nb', 'nn'], sample: "Jeg liker å lære språk med musikk." },
    { code: 'da', name: 'Dansk', english: 'Danish', speech: 'da-DK', sample: "Jeg kan godt lide at lære sprog med musik." },
    { code: 'fi', name: 'Suomi', english: 'Finnish', speech: 'fi-FI', sample: "Opin mielelläni kieliä musiikin avulla." },
    { code: 'he', name: 'עברית', english: 'Hebrew', speech: 'he-IL', rtl: true, captions: ['iw'], sample: "אני אוהב ללמוד שפות עם מוזיקה." },
    { code: 'ca', name: 'Català', english: 'Catalan', speech: 'ca-ES', sample: "M'agrada aprendre idiomes amb música." },
  ];
  globalThis.TIL_LANGUAGES = LANGUAGES;
  if (typeof module !== 'undefined') module.exports = LANGUAGES;
})();
