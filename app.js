import { createEngine } from './engine.js';
import { icon } from './icons.js';
const storageKey = 'crypto-trainer.state.v1';
const themeKey = 'crypto-trainer.theme';
const main = document.querySelector('#main');
const header = document.querySelector('#header');
const modal = document.querySelector('#modal');
const warning = document.querySelector('#warning');
const categories = {
  variants: ['Билеты', 'layers', 'Поиск по билетам'],
  topics: ['Темы', 'grid', 'Поиск по темам'],
  sets: ['Подборки', 'folder', 'Поиск по подборкам']
};
const topicIcons = {
  'Доступ и идентификация': 'card', 'Защита систем': 'shield', 'Ключи и протоколы': 'key',
  'Подпись и сертификаты': 'award', 'Политики и стандарты': 'book', 'Свойства и угрозы': 'alert',
  'Хеширование и имитозащита': 'hash', 'Шифры и режимы': 'lock'
};
const descriptions = {
  'diagrams/backup.png': 'Схема полной копии и изменений в следующие дни',
  'diagrams/hybrid.png': 'Схема передачи зашифрованного сообщения и сеансового ключа',
  'diagrams/equal-blocks.png': 'Сравнение одинаковых блоков до и после шифрования'
};
const plural = new Intl.PluralRules('ru');
const percent = new Intl.NumberFormat('ru', { maximumFractionDigits: 1 });
const fmt = (n, one = 'вопрос', few = 'вопроса', many = 'вопросов') =>
  `${n} ${{ one, few, many }[plural.select(n)]}`;
const ratio = (value, total) => `${percent.format(value * 100 / total)}%`;
const esc = s => String(s).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const active = yes => yes ? 'aria-current="page"' : '';
const dark = () => document.documentElement.dataset.theme === 'dark';
const normalize = s => s.toLowerCase().replaceAll('ё', 'е').trim();
const ticketLabel = t => t.id === 'source-2' ? t.title + ' · приложение' :
  t.id === 'likely' ? t.title + ' · прежняя подборка' : t.title;
const orderedVariants = () => [...bank.variants.filter(t => t.printed), ...bank.variants.filter(t => !t.printed)];
let engine, bank, state, pending, page, lastSave, storageFailed = false;
let search = '';
let currentTickets = [];

function warn(text) {
  warning.hidden = !text;
  warning.textContent = text;
}

function read() {
  try {
    lastSave = localStorage.getItem(storageKey);
  } catch {
    storageFailed = true;
    warn('Хранилище браузера отключено. Прогресс доступен, пока открыта вкладка.');
    return engine.fresh();
  }
  if (lastSave === null) return engine.fresh();
  try {
    return engine.restore(JSON.parse(lastSave));
  } catch {
    warn('Не удалось прочитать предыдущую тренировку. Прогресс начнётся заново.');
    return engine.fresh();
  }
}

function sync() {
  if (storageFailed) return false;
  try {
    if (localStorage.getItem(storageKey) === lastSave) return false;
    state = read();
    modal.close();
    warn('Прогресс изменился в другой вкладке. Загружены последние ответы.');
    go(page === 'answers' ? 'answers' : initialPage(), true);
    return true;
  } catch {
    storageFailed = true;
    warn('Хранилище браузера недоступно. Прогресс сохранится только в этой вкладке.');
    return false;
  }
}

function save() {
  if (storageFailed) return;
  try {
    lastSave = JSON.stringify(state);
    localStorage.setItem(storageKey, lastSave);
    warn('');
  } catch {
    storageFailed = true;
    warn('Браузер не смог сохранить прогресс. Не закрывайте вкладку до конца тренировки.');
  }
}

function renderHeader() {
  const count = state.review.length;
  const training = !['review','stats','answers'].includes(page);
  const themeLabel = dark() ? 'Светлая тема' : 'Тёмная тема';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
    getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  header.innerHTML = `<div class="container header-row">
    <a class="brand" data-page="variants" href="#variants"><img src="./assets/logo.svg" alt="" width="42" height="42">КриптоТренажёр</a>
    <nav aria-label="Основное меню">
      <a href="#variants" data-page="variants" ${active(training)}>${icon('study', 21)}Тренировка</a>
      <a href="#answers" data-page="answers" ${active(page === 'answers')}>${icon('book',19)}Ответы</a>
      <a href="#review" data-page="review" ${active(page === 'review')}>${icon('bookmark',19)}Повторение${count ? `<b class="badge">${count}</b>` : ''}</a>
      <a href="#stats" data-page="stats" ${active(page === 'stats')}>${icon('chart', 17)}Статистика</a>
    </nav>
    <div class="tools">
      <button class="tool" data-action="help" aria-label="Как заниматься" title="Как заниматься">${icon('help', 21)}</button>
      <button class="tool" data-action="theme" aria-label="${themeLabel}" title="${themeLabel}">${icon(dark() ? 'sun' : 'moon', 21)}</button>
    </div>
  </div>`;
}

function hero() {
  const s = state.session;
  if (page === 'sets' && !s) {
    const batch = engine.nextBatch(state.seen);
    return `<section class="hero"><div class="hero-content">
      <h1>Сначала частые</h1>
      ${batch ? `<p>${esc(batch.title)} · ${fmt(batch.questionIds.length)}</p>
        <button class="cta" data-action="next-batch">${icon('play',18)}Начать без повторов</button>` :
        `<p>Вы ответили на все вопросы банка</p>
         <button class="cta" data-page="${state.review.length ? 'review' : 'stats'}">${state.review.length ? 'К повторению' : 'К статистике'}</button>`}
    </div></section>`;
  }
  const next = bank.variants.find(t => state.records[t.id] == null) || bank.variants[0];
  const label = s ? `${esc(ticketLabel(s))} · вопрос ${s.index+1} из ${s.questionIds.length}` :
    `${fmt(bank.questions.length)} <i></i> ${fmt(bank.variants.length, 'билет', 'билета', 'билетов')} <i></i> ${fmt(engine.topics.length, 'тема', 'темы', 'тем')}`;
  const startLabel = next.printed || next.id === 'source-2'
    ? next.title.split(' · ')[0] + ' · ' + fmt(next.questionIds.length)
    : 'Начать ' + next.title.toLocaleLowerCase('ru').replace('учебный ', '');
  return `<section class="hero">
    <div class="hero-content">
      <h1>Криптография</h1>
      <p>${label}</p>
      <button class="cta" data-action="${s ? 'resume' : 'start'}" title="${esc(ticketLabel(s || next))}">${icon('play', 18)}${s ? 'Продолжить' : esc(startLabel)}</button>
    </div>
  </section>`;
}

function progressPanel() {
  const n = state.seen.length;
  const total = bank.questions.length;
  return `<aside class="summary">
    <h2>Мой прогресс</h2>
    <a href="#stats" data-page="stats" class="progress-data">
      <span class="meter" style="--pct:${100*n/total}%"><b>${Math.floor(n*100/total)}%</b></span>
      <span><strong>${n} из ${total}</strong><span>Вопросов с ответом</span></span>
    </a>
    <div class="facts">
      <a href="#stats" data-page="stats">${icon('award', 21)}Пройдено билетов<b>${Object.keys(state.records).length} из ${bank.variants.length}</b></a>
      <a href="#review" data-page="review">${icon('bookmark', 20)}На повторении<b>${state.review.length}</b></a>
    </div>
    <a class="more" href="#stats" data-page="stats">Вся статистика</a>
  </aside>`;
}

function catalog() {
  currentTickets = { variants: orderedVariants(), topics: engine.topics, sets: bank.collections }[page];
  const switchToBatch = page === 'sets' && state.session && !state.session.id.startsWith('unseen-')
    && engine.nextBatch(state.seen);
  const tabs = Object.entries(categories).map(([id, [title]]) =>
    `<a href="#${id}" data-page="${id}" ${active(page === id)}>${title}</a>`).join('');
  return `${hero()}
  <a class="compact-score" data-page="stats" href="#stats">
    <span>Мой прогресс</span>
    <progress aria-label="Вопросов с ответом" value="${state.seen.length}" max="${bank.questions.length}"></progress>
    <b>${state.seen.length} из ${bank.questions.length}</b>
  </a>
  <div class="catalog-columns">
  <section class="catalog" aria-label="Выбор тренировки">
    <div class="toolbar">
      <nav class="tabs" aria-label="Разделы банка">${tabs}</nav>
      <label class="search">${icon('search')}<input type="search" autocomplete="off" placeholder="${categories[page][2]}" aria-label="${categories[page][2]}" value="${esc(search)}"></label>
    </div>
    ${switchToBatch ? `<button class="secondary switch-batch" data-action="next-batch">Начать без повторов · ${switchToBatch.questionIds.length}</button>` : ''}
    ${page === 'sets' ? `<details class="rank-help">
      <summary>Как выбраны частые вопросы?</summary>
      <p>Сначала идут вопросы, общие для двух наборов, затем остальные из них. На фото и видео одни и те же задания в разном порядке, поэтому это один набор. Второй взят из приложения.</p>
      <p>Дальше идут совпадения в двух конспектах и остаток банка. Копии списков и учебные билеты частоту не повышают. По двум наборам нельзя предсказать следующий тест.</p>
      <p>«Начать без повторов» даёт до 20 вопросов, на которые вы ещё не отвечали. Карточка «В процессе» продолжает начатую тренировку. Остальные карточки открывают подборки целиком. Ошибки остаются в «Повторении».</p>
    </details>` : ''}
    <div class="cards" id="cards">${ticketList()}</div>
  </section>${progressPanel()}</div>`;
}

function ticketStamp(t) {
  if (t.priority) return `<span class="rank-number">${t.priority}</span>`;
  if (t.printed) return `<span class="paper-stamp">${t.id === 'paper-1' ? 1 : 2}</span>`;
  const n = Number(t.id.slice(-2));
  if (t.id==='source-2') return `<svg width="56" height="58" viewBox="0 0 56 58" aria-hidden="true">
    <path d="M14 32h14L23 55l-5-6-8 2ZM28 32h14l4 19-8-2-5 6Z" fill="#ef7541"/>
    <circle cx="28" cy="23" r="20" fill="#ffb01c"/><circle cx="28" cy="23" r="15" fill="#ffce47" stroke="#fff1ba" stroke-width="2"/>
    <path fill="#fff" d="m28 11 3.5 7.6 8.5 1-6.3 5.7L35 34l-7-4.1-7.4 4.1 1.7-8.7-6.3-5.7 8.6-1Z"/></svg>`;
  if (t.id.startsWith('learn-')) {
    const [back,front,paper] = [
      ['#2456c4','#427df4','#b9d8ff'],['#117c72','#23b2a1','#b4f7ed'],['#6246ce','#9570f3','#decaff'],
      ['#c45336','#f37856','#ffccad'],['#1b75ae','#3caceb','#b6edff']
    ][(n-1)%5];
    return `<svg width="56" height="58" viewBox="0 0 56 58" aria-hidden="true">
      <g transform="rotate(-9 26 30)">
        <rect x="7" y="6" width="36" height="45" rx="6" fill="${paper}"/><rect x="10" y="8" width="36" height="45" rx="5" fill="${back}"/>
        <rect x="12" y="9" width="33" height="40" rx="4" fill="white"/>
      </g>
      <g transform="rotate(6 28 30)"><rect x="12" y="7" width="36" height="46" rx="6" fill="${back}"/>
        <rect x="12" y="7" width="36" height="44" rx="6" fill="${front}"/>
        <path stroke="white" opacity=".8" d="M19 15h18" stroke-linecap="round" stroke-width="2"/>
        <text x="30" y="40" text-anchor="middle" fill="white" font-size="21" font-family="Onest, sans-serif" font-weight="680" letter-spacing="-1">${n}</text>
      </g></svg>`;
  }
  return icon(topicIcons[t.title] || (t.repeat?'bookmark':'book'),26);
}

function ticketList() {
  const match = normalize(search);
  const items = currentTickets.filter(t => normalize(ticketLabel(t)).includes(match));
  if (!items.length) return `<section class="empty"><h2>Ничего не найдено</h2>
    <p>Проверьте название или попробуйте другой запрос.</p>
    <button class="secondary" data-action="clear">Сбросить поиск</button></section>`;
  return items.map(ticketCard).join('');
}

function ticketCard(t) {
  const { id, title, questionIds, description, repeat } = t;
  const variant = page === 'variants';
  const isOriginal = id === 'source-2';
  const color = isOriginal || t.priority === 1 ? 'gold' :
    repeat ? 'orange' : variant ? 'purple' : ['mint', 'blue', 'purple', 'rose'][currentTickets.indexOf(t) % 4];
  const best = state.records[id];
  const n = questionIds.length;
  const record = best == null ? '' : `<span class="best">${icon('trophy', 15)}${ratio(best, n)} · ${best} из ${n}</span>`;
  const running = !repeat && (state.session?.id === id || (t.priority && state.session?.id === 'unseen-' + id));
  const done = t.priority && questionIds.filter(qid => state.seen.includes(qid)).length;
  const count = done ? `С ответом ${done} из ${n}` : fmt(n);
  return `<button class="ticket ${color} ${variant ? 'booklet' : ''}" data-ticket="${esc(id)}">
    <span class="ticket-icon">${ticketStamp(t)}</span>
    <span class="ticket-copy">
      <strong>${esc(repeat ? 'Билет ' + id.split('-').pop() : ticketLabel(t))}</strong>
      <span class="meta">${count}${record}</span>
      ${running ? '<span class="running">В процессе</span>' : ''}
    </span>
    <span class="play">${icon('play', 16)}</span>
    ${description ? `<span class="description">${esc(description)}</span>` : ''}
  </button>`;
}

const lookup = { ticket: '', number: '', text: '' };
const words = text => normalize(text).replace(/хэш/g, 'хеш').replace(/[^a-zа-я0-9]+/g, ' ').trim();

function googleLink(text, label = 'Google') {
  return `<a class="google-link" href="https://www.google.com/search?q=${encodeURIComponent(text)}"
    target="_blank" rel="noopener noreferrer" title="Искать в Google">${label}${icon('external',15)}</a>`;
}

function answerBook() {
  const jump = state.session ? '<a href="#quiz" data-page="quiz">Вернуться к вопросу</a>' :
    state.result ? '<a href="#result" data-page="result">К результату</a>' : '';
  return `<section class="answer-book">
    <div class="book-title"><h1>Ответы</h1>${jump}</div>
    <div class="book-filters">
      <select aria-label="Вариант или билет" id="book-ticket">
        <option value="">Все варианты и билеты</option>
        ${orderedVariants().map(t => `<option value="${esc(t.id)}" ${lookup.ticket === t.id ? 'selected' : ''}>${esc(ticketLabel(t))} (${t.questionIds.length})</option>`).join('')}
      </select>
      <label class="book-num"><span>№</span><input id="book-number" aria-label="Номер вопроса" type="text" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="Все" value="${esc(lookup.number)}"></label>
      <label class="search">${icon('search')}<input id="book-query" aria-label="Поиск по тексту вопроса" type="search" maxlength="500" autocomplete="off" placeholder="Текст вопроса или 1 14" value="${esc(lookup.text)}"></label>
      <button class="tool" data-action="reset-book" title="Сбросить фильтры" aria-label="Сбросить фильтры">${icon('repeat',19)}</button>
    </div>
    <div id="book-list">${answerList()}</div>
  </section>`;
}

function answerList() {
  const raw = normalize(lookup.text);
  // A pair like “2 7” refers to both versions of variant 2 unless one is selected.
  const pair = raw.match(/^(?:вариант\s*|в\s*)?([12])(?:\s*[-:./,]\s*|\s+)(?:вопрос\s*|№\s*)?(\d{1,2})$/u);
  const title = raw.match(/^(вариант|(?:учебный\s+)?билет)\s*№?\s*(\d{1,2})(?:\s+(?:вопрос\s*|№\s*)?(\d{1,2}))?$/u);
  const single = raw.match(/^(?:вопрос\s*|№\s*)?(\d{1,2})$/u);
  const kind = pair ? 'вариант' : title ? (title[1] === 'вариант' ? 'вариант' : 'учебный билет') : '';
  const name = kind && `${kind} ${Number(pair?.[1] ?? title[2])}`;
  const num = pair?.[2] || title?.[3] || single?.[1] || '';
  const query = pair || title || single ? '' : words(raw);
  const tokens = query.split(' ').filter(Boolean);
  let count = 0;
  let groups = '';
  for (const ticket of orderedVariants()) {
    if (lookup.ticket && ticket.id !== lookup.ticket) continue;
    if (name && normalize(ticket.title.split(' · ')[0]) !== name) continue;
    const rows = [];
    for (const [i,id] of ticket.questionIds.entries()) {
      if (num && Number(num) !== i+1) continue;
      if (lookup.number && (!/^\d+$/.test(lookup.number) || Number(lookup.number) !== i+1)) continue;
      const q = engine.questionFor(ticket,id);
      const prompt = tokens.length ? words(q.prompt) : '';
      if (tokens.length && !tokens.every(t => prompt.includes(t))) continue;
      rows.push({q,n:i+1});
    }
    if (!rows.length) continue;
    count += rows.length;
    const index = (lookup.ticket || name) && rows.length === ticket.questionIds.length ?
      `<details class="quick-key"><summary>Ключ ответов</summary><p>Слева — номер вопроса, справа — номер ответа.</p><div>${rows.map(({q,n}) =>
        `<button data-jump="${n}" aria-controls="${esc(ticket.id)}-${n}" aria-label="Вопрос ${n}, ответ ${q.correct+1}"><span>${n}</span><b>${q.correct+1}</b></button>`).join('')}</div></details>` : '';
    groups += `<section class="answer-group" data-group="${esc(ticket.id)}">
      <h2>${esc(ticketLabel(ticket))}<small>${fmt(ticket.questionIds.length)}</small></h2>${index}
      <div class="answer-rows">${rows.map(({q,n}) => `<article class="answer-row" id="${esc(ticket.id)}-${n}" tabindex="-1">
        <div class="row-index">№ ${n}</div>
        <div class="row-body">
          <h3>${esc(q.prompt)}</h3>
          ${q.image ? imageButton(q.image, descriptions[q.image]) : ''}
          <div class="row-answer"><b aria-label="Ответ ${q.correct+1}">${q.correct+1}</b><span>${esc(q.options[q.correct])}</span></div>
        </div>
        <div class="row-tools">${googleLink(q.prompt)}
          <button class="tool copy-answer" aria-label="Скопировать ответ на вопрос ${n}" title="Скопировать ответ" data-action="copy-answer">${icon('copy',17)}</button>
        </div>
      </article>`).join('')}</div>
    </section>`;
  }
  const status = count ? `Найдено ${fmt(count, 'совпадение', 'совпадения', 'совпадений')}` : 'Ничего не найдено';
  return `<div class="book-status"><span role="status">${status}</span>
      ${query ? googleLink(lookup.text.trim(),'Искать в Google') : '<span>«1 14» — вариант 1, вопрос 14</span>'}</div>
    ${groups || '<section class="empty"><h2>Проверьте номер и текст</h2><p>Попробуйте несколько слов или расширьте поиск на все билеты.</p><button class="secondary" data-action="reset-book">Сбросить фильтры</button></section>'}`;
}

function filterBook() {
  lookup.ticket = document.getElementById('book-ticket').value;
  lookup.number = document.getElementById('book-number').value.trim();
  lookup.text = document.getElementById('book-query').value;
  document.getElementById('book-list').innerHTML = answerList();
  window.scrollTo(0,0);
}

async function copyAnswer(button) {
  const answer = button.closest('article').querySelector('.row-answer span');
  try {
    await navigator.clipboard.writeText(answer.textContent);
    button.innerHTML = icon('checked',18);
    button.title = button.ariaLabel = 'Ответ скопирован';
    setTimeout(() => {
      button.innerHTML = icon('copy',17);
      button.title = button.ariaLabel = 'Скопировать ответ';
    }, 1700);
  } catch {
    window.getSelection()?.selectAllChildren(answer);
    button.title = button.ariaLabel = 'Скопируйте выделенный ответ';
  }
}

function review(mistakes = false) {
  currentTickets = engine.repeatTickets(state, mistakes);
  const heading = mistakes ? 'Ошибки этой попытки' : 'Вопросы для повторения';
  const n = currentTickets.reduce((a, t) => a + t.questionIds.length, 0);
  return `<section class="section-page"><h1>${heading}</h1>
    ${n ? `<p class="subtitle">${fmt(n)}. В каждом билете до 20 вопросов. После правильного ответа вопрос исчезнет из повторения.</p>
      <div class="cards">${ticketList()}</div>` : `<div class="empty">
        <span class="large-icon">${icon('bookmark', 34)}</span>
        <h2>Список пока пуст</h2>
        <p>Здесь появятся вопросы, в которых вы ошиблись, и те, которые вы сами добавили для повторения.</p>
        <button class="primary" data-action="exit">К тренировкам</button></div>`}
    ${mistakes ? '<button class="secondary return" data-page="result">К результату</button>' : ''}
  </section>`;
}

function stats() {
  const { seen, records, attempts } = state;
  const metrics = [
    ['Вопросов с ответом', `${seen.length} из ${bank.questions.length}`, 'book'],
    ['Билетов пройдено', `${Object.keys(records).length} из ${bank.variants.length}`, 'award'],
    ['Тренировок завершено', attempts, 'checked']
  ];
  return `<section class="section-page"><h1>Статистика</h1>
    <p class="subtitle">Прогресс хранится в этом браузере на этом устройстве.</p>
    <div class="cards stats">${metrics.map(([label, total, symbol]) =>
      `<div class="ticket purple"><span class="ticket-icon">${icon(symbol, 25)}</span><div class="ticket-copy"><strong>${total}</strong><span class="meta">${label}</span></div></div>`).join('')}</div>
    <h2>Лучшие результаты по билетам</h2>
    <div class="records">${bank.variants.map(t => {
      const best = records[t.id], n = t.questionIds.length;
      return `<button class="record" data-ticket="${esc(t.id)}"><span>${esc(ticketLabel(t))}</span>
        <progress value="${best || 0}" max="${n}" aria-label="Рекорд"></progress>
        <span>${best == null ? 'Ещё не пройден' : `${best} из ${n} · ${ratio(best,n)}`}</span>${icon('play', 16)}</button>`;
    }).join('')}</div></section>`;
}
function imageButton(src, alt) {
  return `<button class="illustration" data-image="${esc(src)}" aria-label="Увеличить изображение">
    <img src="./assets/${esc(src)}" alt="${esc(alt)}"><span>${icon('expand', 18)}</span></button>`;
}

function sources(q) {
  const images = q.sourceImages ?? (q.sourceImage ? [q.sourceImage] : []);
  if (!images.length) return '';
  return `<details class="source"><summary>Фрагмент исходного банка</summary>
    <p>В тренажёре формулировки и ответы уточнены.</p>
    ${images.map((src,i) => imageButton(src, `Исходный вопрос, фрагмент ${i+1}`)).join('')}</details>`;
}

function quiz() {
  const { questionIds, answers, index } = state.session;
  const n = questionIds.length;
  const q = engine.questionFor(state.session, questionIds[index]);
  const choice = answers[index];
  const answered = choice !== undefined;
  const right = choice === q.correct;
  const kept = state.review.includes(q.id);
  const mark = (yes, no) => yes ? icon('checked') : no ? icon('close') : '';
  return `<section class="study quiz">
    <div class="quiz-nav">
      <strong>${esc(ticketLabel(state.session))}</strong>
      <button class="tool" data-action="exit" aria-label="Выйти из тренировки" title="Выйти из тренировки">${icon('close', 22)}</button>
    </div>
    <div class="question-sheet">
      <aside class="question-step">
        <span>Вопрос ${index + 1} из ${n}</span>
        <progress value="${index + 1}" max="${n}" aria-label="Номер вопроса"></progress>
        <span>${icon(topicIcons[q.topic] || 'layers', 17)}${esc(q.topic)}</span>
        ${answered ? '' : '<div class="key-hint"><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd> Выбрать ответ</div>'}
        <div class="key-hint"><kbd>Enter</kbd> Далее</div>
      </aside>
      <div class="question-body"><h1>${esc(q.prompt)}</h1>
      ${q.image ? imageButton(q.image, descriptions[q.image]) : ''}
      <div class="options">${q.options.map((option,i) => {
        const yes = answered && q.correct === i;
        const no = !right && choice === i;
        return `<button class="option ${yes ? 'yes' : no ? 'no' : ''}" data-answer="${i}" ${answered ? 'disabled' : ''}>
          <span class="number">${mark(yes,no) || i+1}</span><span>${esc(option)}
          ${no || yes ? `<small>${choice === i ? 'Ваш ответ' : 'Правильный ответ'}</small>` : ''}</span></button>`;
      }).join('')}</div>
      ${answered ? `<div class="feedback" aria-live="polite" tabindex="-1">
        <h2 class="${right ? 'right' : 'wrong'}">${mark(right,!right)}${right ? 'Верно' : 'Неверно'}</h2>
        ${right ? '' : `<p><b>Правильный ответ</b> — ${esc(q.options[q.correct])}</p>`}
        <p>${esc(q.explanation)}</p>
        ${!right ? `<span class="saved">${icon('bookmark', 16)}Вопрос добавлен в повторение</span>` : ''}
        ${sources(q)}
      </div>
      <div class="actions">
        ${right ? `<button class="link" data-action="keep" ${kept ? 'disabled' : ''}>${icon(kept ? 'checked' : 'bookmark', 18)}${kept ? 'Уже в повторении' : 'Добавить в повторение'}</button>` : ''}
        <button class="primary" data-action="next">${index === n - 1 ? 'Показать результат' : 'Следующий вопрос'}</button>
      </div>` : ''}
      </div>
    </div>
  </section>`;
}

function results() {
  const { questionIds, answers } = state.result;
  const ranked = engine.isPriority(state.result.id);
  const batch = ranked && engine.nextBatch(state.seen);
  const n = questionIds.length;
  const errors = questionIds.map((id,i) => ({q:engine.questionFor(state.result,id), answer: answers[i]}))
    .filter(({q,answer}) => q.correct !== answer);
  const score = n - errors.length;
  return `<section class="study results">
    <div class="question-sheet">
      <span class="large-icon">${icon('trophy', 34)}</span>
      <p class="subtitle">${esc(ticketLabel(state.result))}</p>
      <h1>Тренировка завершена</h1>
      <strong class="percent">${ratio(score, n)}</strong>
      <p>Правильных ответов ${score} из ${n}</p>
      <div class="actions">
        ${errors.length ? `<button class="primary" data-action="mistakes">${icon('repeat', 18)}Повторить ошибки (${errors.length})</button>` : ''}
        ${batch ? `<button class="${errors.length ? 'secondary' : 'primary'}" data-action="next-batch">Дальше без повторов · ${batch.questionIds.length}</button>` : ''}
        <button class="${errors.length || batch ? 'secondary' : 'primary'}" data-action="exit">${ranked ? 'К подборкам' : 'На главный экран'}</button>
      </div>
    </div>
    ${errors.length ? `<h2>Ошибки этой попытки</h2>
      ${errors.map(({q, answer}) => `<details class="mistake"><summary>${esc(q.prompt)}</summary>
        <p class="wrong">Ваш ответ — ${esc(q.options[answer])}</p>
        <p class="right">Правильный ответ — ${esc(q.options[q.correct])}</p>
        <p>${esc(q.explanation)}</p>${sources(q)}</details>`).join('')}` : ''}
  </section>`;
}

function initialPage() {
  return state.session ? 'quiz' : state.result ? 'result' : 'variants';
}

function resolve(route) {
  if (Object.hasOwn(categories, route) || ['answers','review','stats'].includes(route)) return route;
  if (route === 'quiz' && state.session) return route;
  if ((route === 'result' || route === 'mistakes') && state.result) return route;
  return initialPage();
}

function render() {
  renderHeader();
  const views = { answers: answerBook, review, mistakes: () => review(true), stats, quiz, result: results };
  main.innerHTML = Object.hasOwn(categories, page) ? catalog() : views[page]();
  document.title = `${categories[page]?.[0] || main.querySelector('h1').textContent} · КриптоТренажёр`;
}

function go(route, replace = false) {
  const dest = resolve(route);
  if (state.result && ['result','mistakes'].includes(page) && !['result','mistakes','answers'].includes(dest)) {
    engine.dismiss(state);
    save();
  }
  if (dest !== page) search = '';
  page = dest;
  if (location.hash !== '#' + page) history[replace ? 'replaceState' : 'pushState'](null, '', '#' + page);
  render();
  main.focus({preventScroll: true});
  window.scrollTo(0,0);
}

function showModal(title, content, wide = false) {
  modal.classList.toggle('wide', wide);
  modal.innerHTML = `<div class="modal-head"><h2 id="modal-title">${title}</h2>
    <button class="tool" aria-label="Закрыть" data-action="close">${icon('close')}</button></div>${content}`;
  modal.showModal();
}

function choose(ticket) {
  if (!ticket) return;
  if (state.session) {
    pending = ticket;
    showModal('Начать новую тренировку?', `<p>Вы остановились на вопросе ${state.session.index + 1} из ${state.session.questionIds.length} в разделе «${esc(ticketLabel(state.session))}». Новая тренировка заменит эту попытку. Рекорды и список повторения сохранятся.</p>
      ${ticket.id.startsWith('unseen-') ? `<p>Дальше — «${esc(ticket.title)}», ${fmt(ticket.questionIds.length)} без ответа.</p>` : ''}
      <div class="actions"><button class="secondary" data-action="cancel">Оставить текущую</button><button class="primary" data-action="start-confirm">Начать</button></div>`);
  } else begin(ticket);
}

function begin(ticket) {
  engine.start(state, ticket);
  pending = null;
  save();
  go('quiz', page === 'mistakes' || page === 'result');
}

function answer(choice) {
  const q = state.session;
  if (page !== 'quiz' || q.answers.length !== q.index) return;
  engine.answer(state, choice);
  save();
  render();
  main.querySelector('.feedback').focus({preventScroll:true});
  main.querySelector('.actions').scrollIntoView({block: 'nearest'});
}

function handle(action) {
  switch (action) {
    case 'help':
      showModal('Как заниматься', `<p>Выберите билет, тему или подборку. Кнопка на главной открывает первый непройденный билет.</p>
        <h3>Тренировка</h3><p>Нажмите на один из четырёх вариантов. Сразу появится объяснение. С клавиатуры можно отвечать цифрами 1–4 и переходить дальше клавишей Enter.</p>
        <h3>Ответы</h3><p>Выберите бланк или билет и укажите номер вопроса. Можно искать по фрагменту текста. Вариант 2 на видео и в приложении отличается. Google откроется только по нажатию на ссылку.</p>
        <h3>Повторение</h3><p>Ошибки попадают сюда автоматически. После верного ответа вопрос можно добавить вручную. Чтобы убрать его из списка, ответьте правильно в режиме повторения.</p>
        <h3>Прогресс</h3><p>Попытка, рекорды и список повторения сохраняются в этом браузере. При очистке данных сайта они удаляются.</p>`);
      break;
    case 'theme':
      document.documentElement.dataset.theme = dark() ? 'light' : 'dark';
      try { localStorage.setItem(themeKey, document.documentElement.dataset.theme); } catch {}
      renderHeader();
      break;
    case 'reset-book':
      Object.assign(lookup, {ticket:'', number:'', text:''});
      render();
      window.scrollTo(0,0);
      break;
    case 'clear':
      search = '';
      render();
      main.querySelector('input').focus();
      break;
    case 'start': choose(bank.variants.find(t => state.records[t.id] == null) || bank.variants[0]); break;
    case 'next-batch': choose(engine.nextBatch(state.seen)); break;
    case 'resume': go('quiz'); break;
    case 'exit': {
      const current = state.session || state.result;
      go(current && engine.isPriority(current.id) ? 'sets' : 'variants', true);
      break;
    }
    case 'start-confirm': modal.close(); begin(pending); break;
    case 'close':
    case 'cancel': pending = null; modal.close(); break;
    case 'keep':
      engine.addReview(state);
      save();
      renderHeader();
      main.querySelector('[data-action="keep"]').disabled = true;
      main.querySelector('[data-action="keep"]').innerHTML = `${icon('checked', 18)}Уже в повторении`;
      main.querySelector('[data-action="next"]').focus({preventScroll:true});
      break;
    case 'next':
      engine.advance(state);
      save();
      go(initialPage(), true);
      break;
    case 'mistakes': go('mistakes'); break;
  }
}

function listen() {
  document.addEventListener('click', event => {
    const button = event.target.closest('button,a[data-page]');
    if (!button || button.disabled || (button.tagName === 'A' && (event.metaKey || event.ctrlKey || event.shiftKey))) return;
    event.preventDefault();
    if (sync()) return;
    const { ticket, action, page: route, answer: index, image } = button.dataset;
    if (button.dataset.jump) {
      const row = document.getElementById(button.getAttribute('aria-controls'));
      row.focus({preventScroll:true});
      row.scrollIntoView({block:'start'});
    } else if (action === 'copy-answer') {
      copyAnswer(button);
    } else if (ticket) {
      const options = page === 'stats' ? bank.variants : currentTickets;
      if (page === 'sets' && (state.session?.id === ticket || state.session?.id === 'unseen-' + ticket)) go('quiz');
      else choose(options.find(t => t.id === ticket));
    } else if (route) go(route);
    else if (action) handle(action);
    else if (index != null) answer(Number(index));
    else if (image) showModal('Иллюстрация к вопросу',
      `<div class="zoom"><img src="./assets/${esc(image)}" alt="${esc(button.querySelector('img').alt)}"></div>`, true);
  });
  document.addEventListener('keydown', event => {
    if (page !== 'quiz' || event.repeat || modal.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key >= '1' && event.key <= '4' && event.key.length === 1) {
      if (!sync()) answer(Number(event.key)-1);
    }
    if (event.key === 'Enter' && !event.target.closest('a,button,summary')) {
      event.preventDefault();
      main.querySelector('[data-action="next"]')?.click();
    }
  });
  main.addEventListener('input', event => {
    if (page === 'answers') return filterBook();
    if (event.target.type !== 'search') return;
    search = event.target.value;
    document.getElementById('cards').innerHTML = ticketList();
  });
  window.addEventListener('hashchange', () => {
    modal.close();
    if (!sync()) go(location.hash.slice(1), true);
  });
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) sync();
  });
}

async function setup() {
  try {
    const response = await fetch('./assets/bank.json');
    if (!response.ok) throw new Error('Вопросы недоступны');
    bank = await response.json();
    engine = createEngine(bank);
    state = read();
    go(location.hash.slice(1), true);
    listen();
  } catch (error) {
    console.error(error);
    main.innerHTML = `<section class="empty"><h1>Не удалось открыть тренировку</h1>
      <p>Проверьте подключение и попробуйте ещё раз.</p><button class="primary">Повторить</button></section>`;
    main.querySelector('button').onclick = () => location.reload();
    return;
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() =>
      warn('Автономный режим недоступен. Для следующего запуска понадобится интернет.'));
  }
}

setup();
