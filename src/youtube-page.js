// Runs inside the YouTube page itself, to get the subtitles.
// YouTube only answers subtitle requests that carry a token made by its own player. So we ask
// the player to load the track, notice the address it calls, and read that address again.
(() => {
  const seen = []; // subtitle addresses requested by the player
  new PerformanceObserver((list) => {
    for (const { name } of list.getEntries()) if (name.startsWith('https://www.youtube.com/api/timedtext')) seen.push(new URL(name));
  }).observe({ type: 'resource', buffered: true });

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function read(url) {
    const address = new URL(url, location.origin);
    if (address.origin !== location.origin || address.pathname !== '/api/timedtext') return null;
    address.searchParams.set('fmt', 'json3');
    address.searchParams.delete('tlang');
    const body = await (await fetch(address)).text();
    if (!body) return null; // no token: YouTube answers "200 OK" with nothing in it
    const lines = (JSON.parse(body).events || [])
      .map((e) => ({ start: e.tStartMs / 1000, end: (e.tStartMs + (e.dDurationMs || 0)) / 1000, text: (e.segs || []).map((s) => s.utf8 || '').join('') }))
      .filter((l) => l.text.trim());
    return lines.length ? lines : null;
  }

  /** Second way: what YouTube answers to its Android app. */
  async function readLikeAndroid(videoId, track) {
    const context = { client: { clientName: 'ANDROID', clientVersion: '20.10.38' } };
    const response = await (await fetch('/youtubei/v1/player', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ context, videoId }) })).json();
    const same = response.captions?.playerCaptionsTracklistRenderer?.captionTracks?.find((t) => t.languageCode === track.languageCode && t.kind === track.kind);
    return same ? read(same.baseUrl) : null;
  }

  async function getCaptions(videoId, codes) {
    const player = document.getElementById('movie_player') || document.querySelector('.html5-video-player');
    let tracks;
    for (let i = 0; i < 40 && !tracks; i++) { // the list can be empty until an ad ends
      const response = player?.getPlayerResponse?.();
      if (response?.videoDetails?.videoId === videoId) {
        tracks = response.captions?.playerCaptionsTracklistRenderer?.captionTracks;
        if (!tracks && i > 6) break;
      }
      if (!tracks) await wait(500);
    }
    // Best first: exact variety before the others, written by a person before automatic.
    const rank = (t) => (t.kind === 'asr' ? 100 : 0) + (codes.indexOf(t.languageCode) + 1 || 50);
    const track = (tracks || [])
      .filter((t) => codes.includes(t.languageCode) || codes.includes(t.languageCode.split('-')[0]))
      .sort((a, b) => rank(a) - rank(b))[0];
    if (!track) return { error: 'no_captions' };
    const done = (lines) => ({ lines, automatic: track.kind === 'asr' });

    const direct = await read(track.baseUrl).catch(() => null);
    if (direct) return done(direct);

    const before = player.getOption?.('captions', 'track');
    player.loadModule?.('captions');
    const matches = (url) => url.searchParams.get('v') === videoId && url.searchParams.get('lang') === track.languageCode
      && (url.searchParams.get('kind') || '') === (track.kind || '');
    let lines = null;
    for (let i = 0; i < 40 && !lines; i++) {
      if (i && i % 10 === 0) player.setOption?.('captions', 'track', {}); // already on: off and on again
      if (i % 10 === 0) player.setOption?.('captions', 'track', { languageCode: track.languageCode, kind: track.kind });
      await wait(250);
      const url = seen.findLast(matches);
      if (url) lines = await read(url).catch(() => null);
    }
    if (!before?.languageCode) player.setOption?.('captions', 'track', {}); // subtitles were off: turn them off again
    lines ||= await readLikeAndroid(videoId, track).catch(() => null);
    return lines ? done(lines) : { error: 'captions_blocked' };
  }

  window.addEventListener('message', async ({ source, data }) => {
    if (source !== window || data?.til !== 'get-captions') return;
    const answer = await getCaptions(data.videoId, data.codes).catch(() => ({ error: 'captions_blocked' }));
    window.postMessage({ til: 'captions', id: data.id, ...answer }, location.origin);
  });
})();
