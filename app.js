import { createEngine } from './engine.js';
import { icon } from './icons.js';
const storageKey = 'crypto-trainer.state.v1';
const themeKey = 'crypto-trainer.theme';
const main = document.querySelector('#main');
const header = document.querySelector('#header');
const modal = document.querySelector('#modal');
const warning = document.querySelector('#warning');
const categories = {
  variants: ['По вариантам', 'layers', 'Поиск по билетам'],
  topics: ['По темам', 'grid', 'Поиск по темам'],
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
const get = id => engine.questions.get(id);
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
    go(initialPage(), true);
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
  const training = page !== 'review' && page !== 'stats';
  const themeLabel = dark() ? 'Светлая тема' : 'Тёмная тема';
  header.innerHTML = `<div class="container header-row">
    <a class="brand" data-page="variants" href="#variants"><img src="./assets/logo.svg" alt="" width="40" height="40">КриптоТренажёр</a>
    <nav aria-label="Основное меню">
      <a href="#variants" data-page="variants" ${active(training)}>${icon('study', 22)}Тренировка</a>
      <a href="#review" data-page="review" ${active(page === 'review')}>${icon('bookmark')}Повторение${count ? `<b class="badge">${count}</b>` : ''}</a>
      <a href="#stats" data-page="stats" ${active(page === 'stats')}>${icon('chart', 18)}Статистика</a>
    </nav>
    <div class="tools">
      <button class="tool" data-action="help" aria-label="Как заниматься" title="Как заниматься">${icon('help', 22)}</button>
      <button class="tool" data-action="theme" aria-label="${themeLabel}" title="${themeLabel}">${icon(dark() ? 'sun' : 'moon', 21)}</button>
    </div>
  </div>`;
}

function hero() {
  const s = state.session;
  const next = bank.variants.find(t => state.records[t.id] == null) || bank.variants[0];
  const btn = s ? 'Продолжить тренировку' : 'Начать тренировку';
  const label = s ? `${s.title} · вопрос ${s.index + 1} из ${s.questionIds.length}` :
    `${fmt(bank.questions.length)} <i></i> ${fmt(bank.variants.length, 'билет', 'билета', 'билетов')} <i></i> ${fmt(engine.topics.length, 'тема', 'темы', 'тем')}`;
  return `<section class="hero">
    <div class="orbit" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
    <img class="lock" src="./assets/lock.webp" alt="" width="900" height="600" fetchpriority="high">
    <div class="hero-content">
      <h1>Тренажёр по криптографии</h1>
      <p>${label}</p>
      <button class="cta" data-action="${s ? 'resume' : 'start'}" title="${esc((s || next).title)}">${icon('play', 18)}${btn}</button>
    </div>
  </section>`;
}

function catalog() {
  currentTickets = { variants: bank.variants, topics: engine.topics, sets: bank.collections }[page];
  const tabs = Object.entries(categories).map(([id, [title, name]]) =>
    `<a href="#${id}" data-page="${id}" ${active(page === id)}>${icon(name)}${title}</a>`).join('');
  return `${hero()}<section class="catalog" aria-label="Выбор тренировки">
    <div class="toolbar">
      <nav class="tabs" aria-label="Разделы банка">${tabs}</nav>
      <label class="search">${icon('search')}<input type="search" autocomplete="off" placeholder="${categories[page][2]}" aria-label="${categories[page][2]}" value="${esc(search)}"></label>
    </div>
    <div class="cards" id="cards">${ticketList()}</div>
  </section>`;
}

function ticketList() {
  const match = normalize(search);
  const items = currentTickets.filter(t => normalize(t.title).includes(match));
  if (!items.length) return `<section class="empty"><h2>Ничего не найдено</h2>
    <p>Проверьте название или попробуйте другой запрос.</p>
    <button class="secondary" data-action="clear">Сбросить поиск</button></section>`;
  return items.map(ticketCard).join('');
}

function ticketCard(t) {
  const { id, title, questionIds, description, repeat } = t;
  const variant = page === 'variants';
  const isOriginal = id === 'source-2';
  const color = isOriginal || id === 'likely' ? 'gold' :
    repeat ? 'orange' : variant ? 'purple' : ['mint', 'blue', 'purple', 'rose'][currentTickets.indexOf(t) % 4];
  const symbol = isOriginal ? 'award' : variant ? 'paper' :
    repeat ? 'bookmark' : (topicIcons[title] || (id === 'likely' ? 'star' : 'book'));
  const best = state.records[id];
  const n = questionIds.length;
  const record = best == null ? '' : `<span class="best">${icon('trophy', 15)}${ratio(best, n)} · ${best} из ${n}</span>`;
  const running = state.session?.id === id && !repeat;
  return `<button class="ticket ${color}" data-ticket="${esc(id)}">
    <span class="ticket-icon">${icon(symbol, 27)}</span>
    <span class="ticket-copy">
      <strong>${esc(repeat ? 'Билет ' + id.split('-').pop() : title)}</strong>
      <span class="meta">${fmt(n)}${record}</span>
      ${running ? '<span class="running">В процессе</span>' : ''}
    </span>
    <span class="play">${icon('play', 16)}</span>
    ${description ? `<span class="description">${esc(description)}</span>` : ''}
  </button>`;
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
      return `<button class="record" data-ticket="${esc(t.id)}"><span>${esc(t.title)}</span>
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
  const { questionIds, answers, index, title } = state.session;
  const n = questionIds.length;
  const q = get(questionIds[index]);
  const choice = answers[index];
  const answered = choice !== undefined;
  const right = choice === q.correct;
  const kept = state.review.includes(q.id);
  const mark = (yes, no) => yes ? icon('checked') : no ? icon('close') : '';
  return `<section class="study">
    <div class="quiz-nav">
      <strong>${esc(title)}</strong>
      <button class="tool" data-action="exit" aria-label="Выйти из тренировки" title="Выйти из тренировки">${icon('close', 22)}</button>
    </div>
    <div class="question-sheet">
      <div class="question-step"><span>Вопрос ${index + 1} из ${n}</span><span>${esc(q.topic)}</span></div>
      <progress value="${index + 1}" max="${n}" aria-label="Номер вопроса"></progress>
      <h1>${esc(q.prompt)}</h1>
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
  </section>`;
}

function results() {
  const { title, questionIds, answers } = state.result;
  const n = questionIds.length;
  const errors = questionIds.map((id,i) => ({q:get(id), answer: answers[i]}))
    .filter(({q,answer}) => q.correct !== answer);
  const score = n - errors.length;
  return `<section class="study results">
    <div class="question-sheet">
      <span class="large-icon">${icon('trophy', 34)}</span>
      <p class="subtitle">${esc(title)}</p>
      <h1>Тренировка завершена</h1>
      <strong class="percent">${ratio(score, n)}</strong>
      <p>Правильных ответов ${score} из ${n}</p>
      <div class="actions">
        ${errors.length ? `<button class="primary" data-action="mistakes">${icon('repeat', 18)}Повторить ошибки (${errors.length})</button>` : ''}
        <button class="${errors.length ? 'secondary' : 'primary'}" data-action="exit">На главный экран</button>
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
  if (Object.hasOwn(categories, route) || route === 'review' || route === 'stats') return route;
  if (route === 'quiz' && state.session) return route;
  if ((route === 'result' || route === 'mistakes') && state.result) return route;
  return initialPage();
}

function render() {
  renderHeader();
  const views = { review, mistakes: () => review(true), stats, quiz, result: results };
  main.innerHTML = Object.hasOwn(categories, page) ? catalog() : views[page]();
  document.title = `${categories[page]?.[0] || main.querySelector('h1').textContent} · КриптоТренажёр`;
}

function go(route, replace = false) {
  const dest = resolve(route);
  if (state.result && (page === 'result' || page === 'mistakes') && dest !== 'result' && dest !== 'mistakes') {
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
    showModal('Начать новую тренировку?', `<p>Вы остановились на вопросе ${state.session.index + 1} из ${state.session.questionIds.length} в разделе «${esc(state.session.title)}». Новая тренировка заменит эту попытку. Рекорды и список повторения сохранятся.</p>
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
      showModal('Как заниматься', `<p>Выберите билет, тему или подборку. Кнопка «Начать тренировку» открывает первый непройденный билет.</p>
        <h3>Ответы</h3><p>Нажмите на один из четырёх вариантов. Сразу появится объяснение. С клавиатуры можно отвечать цифрами 1–4 и переходить дальше клавишей Enter.</p>
        <h3>Повторение</h3><p>Ошибки попадают сюда автоматически. После верного ответа вопрос можно добавить вручную. Чтобы убрать его из списка, ответьте правильно в режиме повторения.</p>
        <h3>Прогресс</h3><p>Попытка, рекорды и список повторения сохраняются в этом браузере. При очистке данных сайта они удаляются.</p>`);
      break;
    case 'theme':
      document.documentElement.dataset.theme = dark() ? 'light' : 'dark';
      try { localStorage.setItem(themeKey, document.documentElement.dataset.theme); } catch {}
      renderHeader();
      break;
    case 'clear':
      search = '';
      render();
      main.querySelector('input').focus();
      break;
    case 'start': choose(bank.variants.find(t => state.records[t.id] == null) || bank.variants[0]); break;
    case 'resume': go('quiz'); break;
    case 'exit': go('variants', true); break;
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
    if (ticket) {
      const options = page === 'stats' ? bank.variants : currentTickets;
      choose(options.find(t => t.id === ticket));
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
