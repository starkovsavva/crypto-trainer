const ticketSize = 20;
const integer = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonempty = s => typeof s === 'string' && s.trim().length > 0;
const sameIds = (a, b) => a.length === b.length && a.every((id, i) => id === b[i]);

function check(valid) {
  if (!valid) throw new Error('Некорректные данные или действие тренировки');
}

function repeatTicket(mistakes, number, questionIds) {
  const title = mistakes ? 'Ошибки этой попытки' : 'Вопросы для повторения';
  return {
    id: (mistakes ? 'mistakes-' : 'review-') + number,
    title: title + ' · билет ' + number,
    repeat: true, questionIds
  };
}

export function createEngine(bank) {
  const questions = new Map();
  const groups = new Map();
  for (const q of bank.questions) {
    check(nonempty(q.id) && !questions.has(q.id) && nonempty(q.topic));
    check(Array.isArray(q.options) && q.options.length >= 2 && integer(q.correct, q.options.length - 1));
    questions.set(q.id, q);
    if (!groups.has(q.topic)) groups.set(q.topic, []);
    groups.get(q.topic).push(q.id);
  }
  check(questions.size > 0);
  const topics = [...groups.keys()].sort((a, b) => a.localeCompare(b, 'ru'))
    .map((title, i) => ({ id: 'topic-' + i, title, questionIds: groups.get(title) }));

  function validIds(ids) {
    return Array.isArray(ids) && ids.length <= questions.size &&
      new Set(ids).size === ids.length && [...ids].every(id => questions.has(id));
  }

  const variants = new Map(bank.variants.map(ticket => [ticket.id, ticket]));
  const priority = bank.collections.filter(t => t.priority);
  const retired = new Map((bank.retiredCollections ?? []).map(t => [t.id, t]));
  const fixed = new Map();
  for (const ticket of [...bank.variants, ...bank.collections, ...topics]) {
    check(nonempty(ticket.id) && !fixed.has(ticket.id) && !retired.has(ticket.id) && nonempty(ticket.title));
    check(validIds(ticket.questionIds) && ticket.questionIds.length > 0);
    fixed.set(ticket.id, ticket);
  }
  if (priority.length) {
    const ids = priority.flatMap(t => t.questionIds);
    check(validIds(ids) && ids.length === questions.size && priority.every((t,i) => t.priority === i+1));
  }

  // Only new questions, up to 20 without crossing a priority boundary.
  function nextBatch(seen) {
    const done = new Set(seen);
    for (const group of priority) {
      const questionIds = group.questionIds.filter(id => !done.has(id)).slice(0, ticketSize);
      if (questionIds.length) return { id: 'unseen-' + group.id, title: group.title, questionIds };
    }
    return null;
  }

  function collectionFor(id) {
    return fixed.get(id.replace(/^unseen-/, ''));
  }

  // Printed sheets can reuse a concept while changing its wording and option order.
  const printed = new Map();
  for (const [id, form] of Object.entries(bank.printed ?? {})) {
    check(questions.has(id) && nonempty(form.prompt) && nonempty(form.explanation));
    check(Array.isArray(form.options) && form.options.length === 4 && form.options.every(nonempty));
    check(integer(form.correct, form.options.length - 1));
    printed.set(id, { ...form, id, topic: questions.get(id).topic });
  }
  function questionFor(ticket, id) {
    const onPaper = ticket.repeat ? ticket.printedIds?.includes(id) : collectionFor(ticket.id)?.printed;
    return (onPaper && printed.has(id)) ? printed.get(id) : questions.get(id);
  }

  function fresh() {
    return { review: [], records: {}, session: null, result: null, seen: [], attempts: 0 };
  }

  function wrongIds(quiz) {
    return quiz.questionIds.filter((id, i) => quiz.answers[i] !== questionFor(quiz, id).correct);
  }

  function repeatTickets(state, mistakes = false) {
    const ids = mistakes ? (state.result ? wrongIds(state.result) : []) : [...state.review].sort();
    const tickets = [];
    for (let i = 0; i < ids.length; i += ticketSize) {
      const ticket = repeatTicket(mistakes, tickets.length + 1, ids.slice(i, i + ticketSize));
      const printedIds = ticket.questionIds.filter(id => mistakes
        ? questionFor(state.result, id) === printed.get(id)
        : state.printedReview?.includes(id));
      if (printedIds.length) ticket.printedIds = printedIds;
      tickets.push(ticket);
    }
    return tickets;
  }

  function start(state, ticket) {
    check(object(ticket) && typeof ticket.id === 'string' && Array.isArray(ticket.questionIds));
    const repeat = ticket.repeat === undefined ? false : ticket.repeat;
    check(typeof repeat === 'boolean');
    const source = repeat
      ? repeatTickets(state, ticket.id.startsWith('mistakes-')).find(t => t.id === ticket.id)
      : ticket.id.startsWith('unseen-') ? nextBatch(state.seen) : fixed.get(ticket.id);
    check(source && source.id === ticket.id && source.title === ticket.title && sameIds(source.questionIds, ticket.questionIds));
    check(sameIds(source.printedIds ?? [], ticket.printedIds ?? []));
    state.session = {
      id: source.id, title: source.title, questionIds: [...source.questionIds],
      ...(source.printedIds && { printedIds: [...source.printedIds] }),
      repeat, answers: [], index: 0
    };
    state.result = null;
  }

  function current(state, answered) {
    const quiz = state.session;
    check(quiz && quiz.answers.length === quiz.index + Number(answered));
    return questionFor(quiz, quiz.questionIds[quiz.index]);
  }

  function queue(state, q, keep) {
    if (keep && !state.review.includes(q.id)) state.review.push(q.id);
    if (!keep) state.review = state.review.filter(id => id !== q.id);
    // Repeat the wording of the last mistake or manual bookmark.
    const ids = (state.printedReview ?? []).filter(id => id !== q.id);
    if (keep && printed.get(q.id) === q) ids.push(q.id);
    if (ids.length) state.printedReview = ids;
    else delete state.printedReview;
  }

  function answer(state, index) {
    const q = current(state, false);
    check(integer(index, q.options.length - 1));
    state.session.answers.push(index);
    if (!state.seen.includes(q.id)) state.seen.push(q.id);
    if (index !== q.correct || state.session.repeat) queue(state, q, index !== q.correct);
  }

  function addReview(state) {
    const q = current(state, true);
    check(state.session.answers[state.session.index] === q.correct);
    queue(state, q, true);
  }

  function advance(state) {
    current(state, true);
    const quiz = state.session;
    if (quiz.index < quiz.questionIds.length - 1) {
      quiz.index++;
      return;
    }
    check(Number.isSafeInteger(state.attempts + 1));
    if (!quiz.repeat && variants.has(quiz.id)) {
      const score = quiz.questionIds.length - wrongIds(quiz).length;
      state.records[quiz.id] = Math.max(state.records[quiz.id] ?? 0, score);
    }
    state.attempts++;
    state.result = quiz;
    state.session = null;
  }

  function dismiss(state) {
    state.result = null;
  }

  // A repeat ticket keeps its initial IDs even when answering changes the review list.
  function restoreQuiz(quiz, state, finished) {
    if (quiz === null) return null;
    check(object(quiz) && typeof quiz.id === 'string' && typeof quiz.repeat === 'boolean');
    const { id, title, questionIds, repeat, index, answers } = quiz;
    check(validIds(questionIds) && integer(index, questionIds.length - 1));
    check(Array.isArray(answers) && (answers.length === index || answers.length === index + 1));
    if (repeat) {
      if (quiz.printedIds !== undefined) {
        check(validIds(quiz.printedIds) && quiz.printedIds.every(qid => printed.has(qid) && questionIds.includes(qid)));
      }
      const match = /^(review|mistakes)-([1-9]\d*)$/.exec(id);
      check(match);
      const number = Number(match[2]);
      const mistakes = match[1] === 'mistakes';
      check(questionIds.length <= ticketSize && (number - 1) * ticketSize + questionIds.length <= state.seen.length);
      check(mistakes ? state.attempts > 0 : sameIds(questionIds, [...questionIds].sort()));
      check(questionIds.slice(answers.length).every(qid => state.review.includes(qid)));
      check(title === repeatTicket(mistakes, number, questionIds).title);
    } else {
      check(quiz.printedIds === undefined);
      // Each answer in an unseen batch appended exactly one new ID to seen.
      // Reconstruct its original selection before accepting a saved partial quiz.
      const batch = id.startsWith('unseen-');
      let ticket = fixed.get(id) ?? retired.get(id);
      if (batch) {
        const before = state.seen.length - answers.length;
        check(before >= 0 && sameIds(state.seen.slice(before), questionIds.slice(0, answers.length)));
        ticket = nextBatch(state.seen.slice(0, before));
      }
      check(ticket && ticket.id === id && ticket.title === title);
      // Earlier releases saved the full list at the time the quiz started.
      // Only accept known historical lengths with every original ID in order.
      const historical = !variants.has(id) && bank.previousLengths?.[id]?.includes(questionIds.length);
      const expected = historical ? ticket.questionIds.slice(0, questionIds.length) : ticket.questionIds;
      check(sameIds(expected, questionIds));
    }
    if (finished) check(answers.length === questionIds.length && state.attempts > 0);
    for (let i = 0; i < answers.length; i++) {
      const q = questionFor(quiz, questionIds[i]);
      check(integer(answers[i], q.options.length - 1) && state.seen.includes(q.id));
      if (answers[i] !== q.correct) check(state.review.includes(q.id));
    }
    if (finished && !repeat && variants.has(id)) {
      check(state.records[id] >= questionIds.length - wrongIds(quiz).length);
    }
    return { id, title, questionIds: [...questionIds], repeat, answers: [...answers], index,
      ...(quiz.printedIds && { printedIds: [...quiz.printedIds] }) };
  }

  function restore(value) {
    check(object(value) && validIds(value.review) && validIds(value.seen));
    check(value.review.every(id => value.seen.includes(id)));
    check(integer(value.attempts, Number.MAX_SAFE_INTEGER) && object(value.records));
    check(Object.keys(value.records).length <= value.attempts);
    for (const [id, score] of Object.entries(value.records)) {
      const variant = variants.get(id);
      check(variant && integer(score, variant.questionIds.length));
      check(variant.questionIds.every(qid => value.seen.includes(qid)));
    }
    check(value.session === null || value.result === null);
    const state = {
      ...fresh(), review: [...value.review], seen: [...value.seen],
      records: { ...value.records }, attempts: value.attempts
    };
    if (value.printedReview !== undefined) {
      check(validIds(value.printedReview) && value.printedReview.every(id => printed.has(id) && state.review.includes(id)));
      state.printedReview = [...value.printedReview];
    }
    state.session = restoreQuiz(value.session, state, false);
    state.result = restoreQuiz(value.result, state, true);
    return state;
  }

  return { fresh, restore, start, answer, addReview, advance, dismiss, repeatTickets, topics, questions, questionFor,
    nextBatch, isPriority: id => Boolean(collectionFor(id)?.priority || retired.has(id)) };
}
