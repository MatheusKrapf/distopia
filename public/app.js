const app = document.getElementById('app');
const PAGE_SIZE = 12;

// Cria elementos sem innerHTML: textos vindos da API nunca viram código
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, v);
  node.append(...children.filter((c) => c != null && c !== false));
  return node;
}

const formatDate = (d) => {
  const [y, m = 1, day = 1] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
};
const formatDuration = (ms) => {
  const min = Math.round(ms / 60000);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}min`;
};
const meta = (e) => el('p', { class: 'meta' },
  [e.date && formatDate(e.date), e.durationMs && formatDuration(e.durationMs)].filter(Boolean).join(' · '));
const link = (e) => `episodio.html?id=${encodeURIComponent(e.id)}`;
const cover = (e) => e.image
  ? el('img', { class: 'cover', src: e.image, alt: '', loading: 'lazy' })
  : el('div', { class: 'cover placeholder', 'aria-hidden': 'true' }, 'DR');

const card = (e) => el('a', { class: 'card', href: link(e) },
  cover(e),
  el('div', { class: 'card-body' }, meta(e), el('h3', {}, e.title), el('p', { class: 'excerpt' }, e.description)));

const demoNotice = () => el('p', { class: 'notice' },
  'Modo demonstração: os episódios abaixo são de exemplo. Configure as chaves do Spotify (veja o README).');

function renderHome({ show, episodes, demo }) {
  const [latest] = episodes;
  const grid = el('div', { class: 'grid' });
  const more = el('button', { class: 'btn more', type: 'button' }, 'Carregar mais');
  const search = el('input', { type: 'search', placeholder: 'Buscar episódio...', 'aria-label': 'Buscar episódio' });
  const normalize = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  let limit = PAGE_SIZE;

  const draw = () => {
    const term = normalize(search.value.trim());
    const found = episodes.filter((e) => normalize(`${e.title} ${e.description}`).includes(term));
    grid.replaceChildren(...found.slice(0, limit).map(card));
    if (!found.length) grid.append(el('p', { class: 'status' }, 'Nenhum episódio encontrado.'));
    more.hidden = found.length <= limit;
  };
  search.addEventListener('input', () => { limit = PAGE_SIZE; draw(); });
  more.addEventListener('click', () => { limit += PAGE_SIZE; draw(); });

  app.replaceChildren(...[
    demo && demoNotice(),
    el('section', { class: 'hero' },
      el('h1', {}, show.name),
      el('p', {}, show.description)),
    latest && el('a', { class: 'featured', href: link(latest) },
      cover(latest),
      el('div', {}, el('p', { class: 'tag' }, 'Último episódio'), el('h2', {}, latest.title), meta(latest),
        el('p', { class: 'excerpt' }, latest.description), el('span', { class: 'btn' }, '▶ Ouvir agora'))),
    el('div', { class: 'bar' }, el('h2', {}, 'Episódios'), search),
    grid,
    more,
  ].filter(Boolean));
  draw();
}

// Transforma URLs da descrição em links clicáveis
const linkify = (text) => text.split(/(https?:\/\/[^\s<>"]+)/g).map((part, i) =>
  i % 2 ? el('a', { href: part, target: '_blank', rel: 'noopener' }, part) : part);

function renderEpisode({ episodes, show, demo }) {
  const i = episodes.findIndex((e) => e.id === new URLSearchParams(location.search).get('id'));
  if (i < 0) {
    app.replaceChildren(el('p', { class: 'status' }, 'Episódio não encontrado. '), el('a', { class: 'btn', href: 'index.html' }, 'Voltar'));
    return;
  }
  const e = episodes[i];
  const newer = episodes[i - 1];
  const older = episodes[i + 1];
  document.title = `${e.title} · ${show.name}`;
  app.replaceChildren(...[
    demo && demoNotice(),
    el('a', { class: 'back', href: 'index.html' }, '← Todos os episódios'),
    el('article', { class: 'episode' },
      el('div', { class: 'episode-head' }, cover(e), el('div', {}, meta(e), el('h1', {}, e.title))),
      e.audio
        ? el('audio', { class: 'player', src: e.audio, controls: '', preload: 'none' })
        : el('p', { class: 'status' }, 'O player aparece aqui com os episódios reais.'),
      el('h2', {}, 'Sobre o episódio'),
      el('p', { class: 'description' }, ...linkify(e.description))),
    el('nav', { class: 'pager' },
      older ? el('a', { href: link(older) }, el('small', {}, '← Anterior'), older.title) : el('span'),
      newer ? el('a', { href: link(newer) }, el('small', {}, 'Próximo →'), newer.title) : el('span')),
  ].filter(Boolean));
}

fetch('episodios.json')
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(document.body.dataset.page === 'home' ? renderHome : renderEpisode)
  .catch((err) => {
    console.error(err);
    app.replaceChildren(el('p', { class: 'status' }, 'Não foi possível carregar os episódios. Tente novamente em instantes.'));
  });
