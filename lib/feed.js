// Lê o feed RSS do podcast no servidor (sem chaves e sem dependências)
const crypto = require('crypto');
const config = require('../config');

const CACHE_MS = 60 * 60 * 1000;
let cache = null;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => {
  if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? m;
  const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return n <= 0x10ffff ? String.fromCodePoint(n) : m;
});

// Conteúdo de <nome>...</nome>, com ou sem CDATA
function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  if (!m) return '';
  const raw = m[1].trim();
  const cdata = raw.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  return cdata ? cdata[1].trim() : decode(raw);
}

const attr = (xml, name, a) => {
  const m = xml.match(new RegExp(`<${name}\\s[^>]*?\\b${a}\\s*=\\s*(["'])(.*?)\\1`));
  return m ? decode(m[2]) : '';
};

const toText = (html) => decode(html
  .replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n')
  .replace(/<[^>]+>/g, ''))
  .replace(/\n\s*\n\s*/g, '\n\n').trim();

const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : '');

function toMs(duration) {
  return duration.split(':').reduce((total, part) => total * 60 + (Number(part) || 0), 0) * 1000;
}

function toDate(pubDate) {
  const d = new Date(pubDate);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

function parse(xml) {
  const channel = xml.split(/<item[\s>]/)[0];
  const image = safeUrl(attr(channel, 'itunes:image', 'href'));
  const episodes = (xml.match(/<item[\s>][\s\S]*?<\/item>/g) || []).map((item) => {
    const audio = safeUrl(attr(item, 'enclosure', 'url'));
    const guid = tag(item, 'guid') || audio;
    return {
      id: crypto.createHash('sha1').update(guid).digest('hex').slice(0, 12),
      title: tag(item, 'title'),
      description: toText(tag(item, 'description') || tag(item, 'content:encoded')),
      date: toDate(tag(item, 'pubDate')),
      durationMs: toMs(tag(item, 'itunes:duration')),
      image: safeUrl(attr(item, 'itunes:image', 'href')) || image,
      audio,
    };
  }).filter((e) => e.audio);
  episodes.sort((a, b) => b.date.localeCompare(a.date));
  return { demo: false, show: { name: tag(channel, 'title'), description: toText(tag(channel, 'description')), image }, episodes };
}

function demoData() {
  return {
    demo: true,
    show: {
      name: 'Distopia Rastreada',
      description: 'Desde 2013 com muito bom humor e informação sobre: cinema, quadrinhos, games, tv e tudo relacionado ao universo pop.',
      image: '',
    },
    episodes: ['Cinema', 'Quadrinhos', 'Games', 'TV', 'Universo pop', 'Cinema'].map((tema, i) => ({
      id: `exemplo-${i + 1}`,
      title: `Episódio de exemplo ${i + 1}: ${tema}`,
      description: 'Texto de exemplo. Cole o link do feed RSS no arquivo config.js para carregar os episódios reais.',
      date: `2026-0${6 - i}-15`,
      durationMs: (52 + i * 7) * 60000,
      image: '',
      audio: '',
    })),
  };
}

async function getData() {
  const url = process.env.RSS_URL || config.feedUrl;
  if (!url) return demoData();
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`O feed respondeu ${res.status}`);
    const data = parse(await res.text());
    if (!data.episodes.length) throw new Error('Nenhum episódio encontrado no feed');
    cache = { at: Date.now(), data };
    return data;
  } catch (err) {
    if (cache) return cache.data;
    throw err;
  }
}

module.exports = { getData, parse };
