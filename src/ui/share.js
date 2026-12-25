// Sharing, installing and "open in a real browser" helpers. Match links carry the settings in the # part of the address.
import { MAP_TYPES, BIOMES } from '../sim/map.js';
import { packWho, readWho } from '../sim/who.js';
export const PLAY_URL = 'https://mrober01.github.io/Epochs/';
const LISTS = { map: Object.keys(MAP_TYPES), biome: Object.keys(BIOMES), res: ['low', 'normal', 'high', 'extreme'], startRes: ['low', 'normal', 'high', 'huge'], victory: ['conquest', 'sandbox'], mode: ['arena', 'city', 'stand'] };
const RANGE = { size: [64, 200], startAge: [0, 7], maxAge: [0, 7], popCap: [50, 300], peace: [0, 999], seed: [1, 1e9], pace: [1, 5], timeLimit: [0, 120] };
const FLAGS = ['nukes', 'reveal', 'spectate', 'autoAll', 'helpers', 'puppet', 'blitz', 'chaos'];

export function matchLink(cfg) {
  if (cfg.mode === 'story') return PLAY_URL; // missions are opened from the menu
  const o = {}; for (const k of [...Object.keys(LISTS), ...Object.keys(RANGE), ...FLAGS]) if (cfg[k] !== undefined) o[k] = cfg[k];
  const me = cfg.players.find(p => p.human); o.foes = cfg.players.filter(p => !p.human).map(p => [p.diff ?? 1, p.team ?? 1]); o.spectate = !me; o.helpers = !!(me && me.auto && me.auto.build); o.autoAll = !!(me && me.autoAll);
  return PLAY_URL + '#play=' + btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function readLink(base) { // links come from strangers: accept only known keys with sane values
  const m = /^#play=([\w-]{1,2000})$/.exec(location.hash); if (!m) return null; history.replaceState(null, '', location.pathname + location.search);
  try {
    const o = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))), c = { ...base };
    for (const k in LISTS) if (LISTS[k].includes(o[k])) c[k] = o[k];
    for (const k in RANGE) if (Number.isFinite(o[k])) c[k] = Math.round(Math.min(RANGE[k][1], Math.max(RANGE[k][0], o[k])));
    for (const k of FLAGS) c[k] = o[k] === undefined ? c[k] : !!o[k]; c.maxAge = Math.max(c.maxAge, c.startAge);
    if (Array.isArray(o.foes) && o.foes.length) c.foes = o.foes.slice(0, 5).map(f => ({ diff: Math.min(3, Math.max(0, f[0] | 0)), team: Math.min(5, Math.max(0, f[1] | 0)) })); if (c.blitz) { c.foes = [{ diff: c.foes?.[0]?.diff ?? 1, team: 1 }]; c.map = 'plains'; c.timeLimit = Math.max(3, c.timeLimit || 5); c.reveal = true; delete c.mode; c.puppet = c.spectate = false; } if (c.mode === 'city') c.foes = []; if (c.mode === 'stand') { c.foes = [{ diff: c.foes?.[0]?.diff ?? 1, team: 1 }]; c.victory = 'sandbox'; } if (c.mode === 'arena') { c.map = 'arena'; c.size = 64; c.foes = (c.foes || []).slice(0, 1); if (!c.foes.length) c.foes = [{ diff: 1, team: 1 }]; } else if (c.map === 'arena') c.map = 'plains'; return c;
  } catch { return null; }
}
// Who Would Win? links carry the matchup, never the guess.
export const whoLink = f => PLAY_URL + '#who=' + packWho(f);
export function readWhoLink() { const m = /^#who=([\w.-]{5,80})$/.exec(location.hash); if (!m) return null; history.replaceState(null, '', location.pathname + location.search); return readWho(m[1]); }
async function copy(G, url, msg) { let ok = true; try { await navigator.clipboard.writeText(url); } catch { const t = document.createElement('textarea'); t.value = url; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); } if (!ok) return void prompt('Copy this link:', url); note(G, msg); }
function note(G, m) { if (G.playing) return G.ui.toast(m, 'good'); const d = document.createElement('div'); d.className = 'note glass'; d.textContent = m; document.body.append(d); setTimeout(() => d.remove(), 2600); }
export function shareText(G, text, url = PLAY_URL) { if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text: text + '\n' + url }).catch(e => { if (e.name !== 'AbortError') copy(G, text + '\n' + url, 'Result copied'); }); else copy(G, text + '\n' + url, 'Result copied. Paste it anywhere'); }
export function shareGame(G, url = PLAY_URL) {
  const match = url !== PLAY_URL, text = match ? 'Play this exact EPOCHS map: same world, same rivals.' : 'EPOCHS: build from mud huts to motherships. Free, plays right in your browser.';
  if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ title: 'EPOCHS', text, url }).catch(e => { if (e.name !== 'AbortError') copy(G, url, 'Link copied'); }); else copy(G, url, 'Link copied. Paste it to a friend');
}

// ---- install as an app
let ask = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
const ios = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), standalone = () => matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches || navigator.standalone;
export const canInstall = () => location.protocol === 'https:' && !standalone() && !inApp() && matchMedia('(pointer: coarse)').matches;
export function install(G) { if (ask) { ask.prompt(); ask = null; } else note(G, ios() ? 'Tap the Share button in Safari, then "Add to Home Screen"' : 'Open the browser menu ⋮ and choose "Add to Home screen"'); }
if (location.protocol === 'https:' && 'serviceWorker' in navigator && document.querySelector('meta[name=epochs-web]')) navigator.serviceWorker.register('sw.js').catch(() => {});

// ---- links opened inside Facebook, Instagram and so on use a cramped built-in browser
export const inApp = () => /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger|LinkedInApp|Twitter|TikTok|musical_ly|Snapchat|\bLine\/|MicroMessenger/i.test(navigator.userAgent);
export function openInBrowser(G) { const u = location.href.split('#')[0]; if (/Android/i.test(navigator.userAgent)) location.href = 'intent://' + u.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(u) + ';end'; else if (ios()) { location.href = 'x-safari-' + u; setTimeout(() => copy(G, u, 'Link copied. Paste it in Safari'), 1200); } else copy(G, u, 'Link copied. Paste it in your browser'); }
