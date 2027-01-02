/* Loads before everything else. No right-click menu and no shortcuts for the console. That only keeps curious people out, the real protection is on the server */
addEventListener('contextmenu', e => { if (!e.target.closest?.('input,textarea')) e.preventDefault(); });
addEventListener('keydown', e => { const c = e.code; if (c === 'F12' || (e.ctrlKey || e.metaKey) && (c === 'KeyU' || (e.shiftKey || e.altKey) && ['KeyI', 'KeyJ', 'KeyC', 'KeyK'].includes(c))) e.preventDefault(); }, true);

/* The start log: every stutter from opening the page until a few seconds after "Press start", with what ran at that moment.
   You read it in the settings: press the title five times (where a box for a code comes, type lag). It stays on this device, nothing is sent */
globalThis.LAG = {step: '', at: 0, rows: [], frames: [], marks: []};      // marks: steps of the cabin that took long, written by cabin.js
{ const L = LAG; let last = 0, was = '', skip = false, endAt = 0, seen = false, o;
  const stage = () => { const r = document.getElementById('start'); seen ||= !!r; return !r ? seen ? 'in your seat' : 'page opens' : r.matches('.away') ? 'start pressed' : r.matches('.ready') ? 'Press start shows' : r.matches('.bar') ? 'loading bar' : r.matches('.open') ? 'the jump' : 'before the tap'; };
  addEventListener('visibilitychange', () => { skip = true; });      // a tab in the background draws nothing, that is no stutter
  const loop = now => { const s = stage(), ms = now - last; if (last && !skip && !document.hidden && ms > 45 && L.rows.length < 120) L.rows.push([last, was || s, ms]); skip = false; last = now;
    if (s !== was) { L.rows.push([now, s]); was = s; if (s === 'in your seat') endAt = now + 4000; } if (endAt && now > endAt) return o?.disconnect(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  try { o = new PerformanceObserver(l => { for (const e of l.getEntries()) if (L.frames.length < 400) L.frames.push([e.startTime, e.duration, e.scripts.filter(x => x.duration > 4).map(x => [(x.sourceURL.split(/[?#]/)[0].split('/').pop() || x.invokerType) + (x.sourceFunctionName ? ' ' + x.sourceFunctionName : ''), x.duration])]); });
    o.observe({type: 'long-animation-frame', buffered: true}); } catch (e) { o = null; }      // Chrome and Edge name the scripts of a long frame, other browsers only get the times
  L.text = card => { const sec = t => (t / 1000).toFixed(1).padStart(5) + ' s  ', files = performance.getEntriesByType('resource').filter(e => /\.js(\?|$)/.test(e.name)), net = files.filter(e => e.transferSize > 0).length;
    const lines = [...L.rows].sort((a, b) => a[0] - b[0]).map(([t, s, ms]) => { /* sorted: a stutter is only written down when it is over */ if (!ms) return sec(t) + s; const by = {}; let all = 0; for (const [at, long, scripts] of L.frames) if (at + long / 2 >= t && at + long / 2 < t + ms) for (const [n, d] of scripts) { by[n] = (by[n] || 0) + d; all += d; }
      const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, d]) => n + ' ' + Math.round(d) + ' ms'), steps = L.marks.filter(([at, long]) => at + long / 2 >= t && at + long / 2 < t + ms).map(([, long, n]) => n + ' ' + Math.round(long) + ' ms').join(', ');
      return sec(t) + 'STUTTER ' + Math.round(ms) + ' ms, ' + s + ': ' + (o ? [...top, 'no script ' + Math.round(Math.max(0, ms - all)) + ' ms'].join(', ') : 'no details in this browser') + (steps ? ' (' + steps + ')' : ''); });
    return ['Bean Air start log', [(navigator.userAgent.match(/(Edg|Chrome|Firefox|Version)\/[\d.]+/) || ['browser?'])[0], navigator.platform, card].filter(Boolean).join(', '), 'Script files: ' + net + ' from the net, ' + (files.length - net) + ' saved from before',
      ...lines, L.rows.some(r => r[2]) ? '' : 'No stutter over 45 ms.'].filter(Boolean).join('\n'); }; }
