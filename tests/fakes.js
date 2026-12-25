// A fake YouTube page, shared by the tests in Chromium and in Firefox.
const fs = require('node:fs');
const path = require('node:path');

const VIDEO = fs.readFileSync(path.join(__dirname, 'video.webm'));
const CAPTIONS = {
  pt: ['Oi, pessoal. Ontem a gente fez um', 'bolo de cenoura muito bom.', 'O houndva saiu.', 'Vamos comer agora?'],
  ja: ['私は日本語を勉強しています。', '猫が好きです。'],
  ar: ['مرحبا يا أصدقاء', 'أنا أحب القهوة'],
};
const PAGE = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#0f0f0f}#movie_player{position:relative;width:960px;height:540px;background:#1c2b22;overflow:hidden}video{width:100%;height:100%;opacity:.15}</style>
<div id="movie_player"><video src="/video.webm" muted></video></div><script>
  const id = new URL(location).searchParams.get('v'), lang = id.slice(0, 2), p = document.getElementById('movie_player');
  window.clicks = 0; p.addEventListener('click', () => clicks++);
  p.getPlayerResponse = () => ({ videoDetails: { videoId: id }, captions: id.includes('none') ? undefined : { playerCaptionsTracklistRenderer: { captionTracks: [
    { languageCode: 'en', baseUrl: '/api/timedtext?v=' + id + '&lang=en' }, { languageCode: lang, kind: 'asr', baseUrl: '/api/timedtext?v=' + id + '&lang=' + lang + '&kind=asr' }] } } });
  p.loadModule = () => {}; p.getOption = () => ({});
  p.setOption = (m, o, track) => { if (track.languageCode) fetch('/api/timedtext?v=' + id + '&lang=' + track.languageCode + '&kind=' + (track.kind || '') + '&pot=token&fmt=srv3'); else window.captionsOff = true; };
</script>`;

module.exports = { VIDEO, CAPTIONS, PAGE };
