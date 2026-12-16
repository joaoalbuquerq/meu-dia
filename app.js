/* Meu dia — compromissos, lembretes e registro do que foi feito.
   Tudo fica salvo no localStorage deste navegador. */
(() => {
  'use strict';

  const KEY = 'meu-dia.v1';
  const REMIND_LATE_TOLERANCE_MIN = 5; // ainda avisa até 5 min depois do horário do compromisso

  // ---------- Estado ----------
  const state = load();

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.items) && Array.isArray(s.log)) {
        s.notified = s.notified || {};
        return withDefaults(s);
      }
    } catch (e) { /* dados inválidos: começa do zero */ }
    return withDefaults({ items: [], log: [], notified: {} });
  }
  function withDefaults(s) {
    s.settings = Object.assign({ focus: 25, short: 5, long: 15, every: 4, autoBreak: true, autoFocus: false, sound: true }, s.settings || {});
    s.timer = Object.assign({ mode: 'focus', remaining: s.settings.focus * 60, running: false, endAt: null, startedAt: null, task: '', cycle: 0, cycleDay: null }, s.timer || {});
    return s;
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------- Datas ----------
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const addDays = (d, n) => { const c = new Date(d); c.setDate(c.getDate() + n); return c; };
  const at = (dateStr, time) => { const d = parseYmd(dateStr); const [h, m] = time.split(':').map(Number); d.setHours(h, m, 0, 0); return d; };

  const fmtWeekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' });
  const fmtDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' });
  const fmtShort = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });

  function dayLabel(dateStr) {
    const today = ymd(new Date());
    if (dateStr === today) return 'Hoje';
    if (dateStr === ymd(addDays(new Date(), 1))) return 'Amanhã';
    if (dateStr === ymd(addDays(new Date(), -1))) return 'Ontem';
    const d = parseYmd(dateStr);
    const w = fmtWeekday.format(d);
    return w.charAt(0).toUpperCase() + w.slice(1);
  }

  // ---------- Recorrência ----------
  function occursOn(item, dateStr) {
    const rep = item.repeat || 'none';
    if (rep === 'none') return item.date === dateStr;
    if (dateStr < item.date) return false;
    const day = parseYmd(dateStr).getDay();
    if (rep === 'daily') return true;
    if (rep === 'weekdays') return day > 0 && day < 6;
    if (rep === 'weekly') return day === parseYmd(item.date).getDay();
    return false;
  }
  const isDone = (item, dateStr) => (item.done || []).includes(dateStr);
  const byTime = (a, b) => (a.time || '99:99').localeCompare(b.time || '99:99') || a.title.localeCompare(b.title);
  const itemsOn = (dateStr) => state.items.filter((i) => occursOn(i, dateStr)).sort(byTime);

  const REPEAT_LABEL = { daily: 'todo dia', weekdays: 'dias úteis', weekly: 'toda semana' };
  function remindLabel(min) {
    if (min === null || min === undefined) return '';
    if (min === 0) return 'aviso na hora';
    if (min === 60) return 'aviso 1 h antes';
    if (min === 1440) return 'aviso 1 dia antes';
    return `aviso ${min} min antes`;
  }

  // ---------- Utilidades de DOM ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICON_BELL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>';
  const ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  // ---------- Frases ----------
  const QUOTES = [
    'Um passo de cada vez ainda é avançar.',
    'Comece pelo menor pedaço. O resto vem junto.',
    'Foco não é fazer tudo, é fazer isto agora.',
    'Descansar também faz parte do trabalho.',
    'Pequenas vitórias somam um grande dia.',
    'Você não precisa de vontade para começar, só de cinco minutos.',
    'O dia de hoje é feito das escolhas da próxima hora.',
    'Termine uma coisa antes de abrir outra.',
    'Constância vence intensidade.',
    'Respire. Uma tarefa por vez.',
    'Progresso silencioso ainda é progresso.',
    'Quanto mais simples o próximo passo, mais fácil começar.',
    'Seu eu de amanhã agradece cada foco de hoje.',
    'Desligue as distrações, não a vontade.',
    'Hoje não precisa ser perfeito, só precisa ser começado.',
    'A disciplina de hoje é a liberdade de amanhã.',
    'Cada tarefa riscada é espaço livre na cabeça.',
    'Melhor devagar do que parado.',
    'Faça o difícil enquanto a energia está alta.',
    'Feito é melhor que perfeito.',
  ];
  const dayNumber = (d = new Date()) => Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
  const quoteOfDay = () => QUOTES[dayNumber() % QUOTES.length];
  function nextFocusQuote() {
    let i;
    do { i = Math.floor(Math.random() * QUOTES.length); } while (QUOTES.length > 1 && i === state.timer.quote);
    state.timer.quote = i;
  }

  // ---------- Navegação ----------
  let currentView = 'hoje';
  function show(view) {
    currentView = view;
    document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== `view-${view}`; });
    document.querySelectorAll('.tab').forEach((t) => {
      if (t.dataset.view === view) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    });
    if (location.hash !== `#${view}`) history.replaceState(null, '', `#${view}`);
    render();
    window.scrollTo({ top: 0 });
  }

  // ---------- Render: Hoje ----------
  function renderHoje() {
    const now = new Date();
    const today = ymd(now);
    const w = fmtWeekday.format(now);
    $('#hoje-weekday').textContent = w.charAt(0).toUpperCase() + w.slice(1);
    $('#clock-time').textContent = hm(now);
    $('#hoje-date').textContent = fmtDate.format(now);

    const items = itemsOn(today);
    const timed = items.filter((i) => i.time);
    const untimed = items.filter((i) => !i.time);
    const nowHM = hm(now);
    const pending = items.filter((i) => !isDone(i, today));
    const next = timed.find((i) => !isDone(i, today) && i.time >= nowHM);

    // Resumo em uma frase
    let summary;
    if (!items.length) summary = 'Nada marcado para hoje.';
    else if (!pending.length) summary = `Tudo feito por hoje: <strong>${items.length}</strong> de ${items.length}.`;
    else {
      summary = `<strong>${pending.length}</strong> ${pending.length === 1 ? 'coisa pendente' : 'coisas pendentes'} hoje.`;
      if (next) summary += ` A próxima é <strong>${esc(next.title)}</strong> às <span class="tnum">${next.time}</span>.`;
    }
    $('#hoje-summary').innerHTML = summary;
    $('#hoje-quote').textContent = quoteOfDay();

    // Régua
    const tl = $('#timeline');
    if (!timed.length) {
      tl.innerHTML = `<li class="empty"><p>${untimed.length ? 'Nenhum compromisso com horário hoje.' : 'Seu dia está livre. Adicione um compromisso para ele aparecer aqui, no horário certo.'}</p>
        <button class="btn" data-action="new">Novo compromisso</button></li>`;
    } else {
      let html = '';
      let nowPlaced = false;
      const nowLine = `<li class="now-line" aria-label="Agora, ${nowHM}"><span class="t">${nowHM}</span><span class="pin"></span><span class="bar"></span></li>`;
      for (const i of timed) {
        if (!nowPlaced && i.time > nowHM) { html += nowLine; nowPlaced = true; }
        const done = isDone(i, today);
        const cls = ['slot', i.time < nowHM ? 'past' : '', done ? 'done' : '', i === next ? 'next' : ''].filter(Boolean).join(' ');
        const meta = [];
        if (i.remind !== null && i.remind !== undefined) meta.push(`<span class="remind">${ICON_BELL}${remindLabel(i.remind)}</span>`);
        if (i.repeat && i.repeat !== 'none') meta.push(`<span>${REPEAT_LABEL[i.repeat]}</span>`);
        html += `<li class="${cls}">
          <span class="slot-time">${i.time}</span>
          <span class="slot-dot" aria-hidden="true"></span>
          <div class="slot-body">
            <button class="title" data-edit="${i.id}" aria-label="Editar ${esc(i.title)}">${esc(i.title)}</button>
            ${meta.length ? `<div class="slot-meta">${meta.join('')}</div>` : ''}
            ${i.note ? `<p class="slot-note">${esc(i.note)}</p>` : ''}
          </div>
          <input type="checkbox" class="check" data-toggle="${i.id}" ${done ? 'checked' : ''} aria-label="Marcar ${esc(i.title)} como feito">
        </li>`;
      }
      if (!nowPlaced) html += nowLine;
      tl.innerHTML = html;
    }

    // Sem horário
    $('#untimed-wrap').hidden = !untimed.length;
    $('#untimed').innerHTML = untimed.map((i) => {
      const done = isDone(i, today);
      return `<li class="${done ? 'done' : ''}">
        <input type="checkbox" class="check" data-toggle="${i.id}" ${done ? 'checked' : ''} aria-label="Marcar ${esc(i.title)} como feito">
        <div><button class="title" data-edit="${i.id}">${esc(i.title)}</button>
        ${i.note ? `<p class="slot-note">${esc(i.note)}</p>` : ''}</div>
      </li>`;
    }).join('');

    // Feito hoje
    const logToday = state.log.filter((l) => ymd(new Date(l.at)) === today).sort((a, b) => b.at.localeCompare(a.at));
    $('#done-today').innerHTML = logToday.length
      ? logToday.map((l) => `<li><span class="t">${hm(new Date(l.at))}</span><span class="what">${esc(l.title)}${l.kind === 'focus' ? `<small>${l.minutes} min de foco</small>` : ''}</span></li>`).join('')
      : '<li class="muted">Quando você marcar algo como feito, aparece aqui.</li>';

    updateNotifyHint();
    renderSky(now);
    renderTimer();
  }

  // ---------- Render: Próximos ----------
  function renderProximos() {
    const start = new Date();
    let html = '';
    for (let n = 0; n < 14; n++) {
      const d = addDays(start, n);
      const ds = ymd(d);
      const items = itemsOn(ds).filter((i) => !isDone(i, ds));
      if (!items.length) continue;
      html += `<section class="up-day"><h2>${dayLabel(ds)}<small>${fmtShort.format(d)}</small></h2><ul class="up-list">`;
      html += items.map((i) => {
        const meta = [];
        if (i.remind !== null && i.remind !== undefined && i.time) meta.push(`<span class="remind">${remindLabel(i.remind)}</span>`);
        if (i.repeat && i.repeat !== 'none') meta.push(REPEAT_LABEL[i.repeat]);
        return `<li><button data-edit="${i.id}"><span class="t">${i.time || '—'}</span>
          <span class="what">${esc(i.title)}${meta.length ? `<span class="meta">${meta.join(', ')}</span>` : ''}</span></button></li>`;
      }).join('');
      html += '</ul></section>';
    }
    $('#upcoming').innerHTML = html || `<div class="empty"><p>Nada marcado para os próximos 14 dias.</p><button class="btn" data-action="new">Novo compromisso</button></div>`;
  }

  // ---------- Render: Feito ----------
  function renderFeito() {
    const groups = new Map();
    [...state.log].sort((a, b) => b.at.localeCompare(a.at)).forEach((l) => {
      const k = ymd(new Date(l.at));
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(l);
    });
    const today = ymd(new Date());
    const nToday = (groups.get(today) || []).length;
    $('#feito-summary').textContent = nToday
      ? `Você concluiu ${nToday} ${nToday === 1 ? 'coisa' : 'coisas'} hoje.`
      : 'Tudo o que você marcar como feito, ou registrar aqui, fica guardado por dia.';

    let html = '';
    for (const [k, list] of groups) {
      const d = parseYmd(k);
      const label = dayLabel(k);
      const sub = ['Hoje', 'Ontem'].includes(label) ? fmtDate.format(d) : fmtShort.format(d);
      html += `<section class="day-group"><h2><span>${label}, ${sub}</span><span class="count">${list.length} ${list.length === 1 ? 'feita' : 'feitas'}</span></h2><ul class="log-list">`;
      html += list.map((l) => `<li><span class="t">${hm(new Date(l.at))}</span>
        <span class="what">${esc(l.title)}${l.itemId ? '<small>da agenda</small>' : l.kind === 'focus' ? `<small>${l.minutes} min de foco</small>` : ''}</span>
        <button class="del" data-del-log="${l.id}" aria-label="Apagar registro ${esc(l.title)}">${ICON_X}</button></li>`).join('');
      html += '</ul></section>';
    }
    $('#log-days').innerHTML = html;
  }

  function render() {
    if (currentView === 'hoje') renderHoje();
    else if (currentView === 'foco') renderFoco();
    else if (currentView === 'proximos') renderProximos();
    else renderFeito();
  }

  // ---------- Ações ----------
  function toggleDone(id, dateStr = ymd(new Date())) {
    const item = state.items.find((i) => i.id === id);
    if (!item) return;
    item.done = item.done || [];
    if (isDone(item, dateStr)) {
      item.done = item.done.filter((d) => d !== dateStr);
      state.log = state.log.filter((l) => !(l.itemId === id && l.forDate === dateStr));
    } else {
      item.done.push(dateStr);
      state.log.push({ id: uid(), title: item.title, at: new Date().toISOString(), itemId: id, forDate: dateStr });
      toast(`Feito: ${item.title}`);
    }
    save();
    render();
  }

  function addLog(title) {
    state.log.push({ id: uid(), title, at: new Date().toISOString() });
    save();
    render();
  }

  // ---------- Formulário ----------
  const dlg = $('#item-dialog');
  const form = $('#item-form');
  let editingId = null;
  let remindTouched = false;

  function openForm(id = null) {
    editingId = id;
    const item = id ? state.items.find((i) => i.id === id) : null;
    $('#dialog-title').textContent = item ? 'Editar compromisso' : 'Novo compromisso';
    form.title.value = item ? item.title : '';
    form.date.value = item ? item.date : ymd(new Date());
    form.time.value = item?.time || '';
    form.remind.value = item && item.remind !== null && item.remind !== undefined ? String(item.remind) : '';
    remindTouched = !!item;
    form.repeat.value = item?.repeat || 'none';
    form.note.value = item?.note || '';
    $('#f-delete').hidden = !item;
    updateRemindHint();
    dlg.showModal();
    form.title.focus();
  }

  function updateRemindHint() {
    $('#remind-hint').hidden = !(form.remind.value !== '' && !form.time.value);
  }
  form.time.addEventListener('input', () => {
    // sugere aviso 15 min antes assim que um horário é escolhido
    if (!remindTouched && form.time.value && form.remind.value === '') form.remind.value = '15';
    updateRemindHint();
  });
  form.remind.addEventListener('change', () => {
    remindTouched = true;
    updateRemindHint();
    if (form.remind.value !== '') askNotifyPermission();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = form.title.value.trim();
    if (!title) { form.title.focus(); return; }
    const data = {
      title,
      date: form.date.value || ymd(new Date()),
      time: form.time.value || null,
      remind: form.remind.value === '' || !form.time.value ? null : Number(form.remind.value),
      repeat: form.repeat.value,
      note: form.note.value.trim(),
    };
    if (editingId) {
      const item = state.items.find((i) => i.id === editingId);
      const changedWhen = item.time !== data.time || item.date !== data.date || item.remind !== data.remind;
      Object.assign(item, data);
      if (changedWhen) clearNotified(item.id);
      toast('Compromisso salvo');
    } else {
      state.items.push({ id: uid(), ...data, done: [], created: new Date().toISOString() });
      toast(data.date === ymd(new Date()) ? 'Compromisso adicionado a hoje' : `Compromisso salvo para ${dayLabel(data.date).toLowerCase()}`);
    }
    save();
    dlg.close();
    render();
  });

  $('#f-cancel').addEventListener('click', () => dlg.close());
  $('#f-delete').addEventListener('click', () => {
    const idx = state.items.findIndex((i) => i.id === editingId);
    if (idx < 0) return;
    const [removed] = state.items.splice(idx, 1);
    clearNotified(removed.id);
    save();
    dlg.close();
    render();
    toast(`Excluído: ${removed.title}`, 'Desfazer', () => {
      state.items.push(removed);
      save();
      render();
    });
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  // ---------- Toasts ----------
  function toast(text, actionLabel, onAction, kind = '') {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = `<p>${text instanceof Object ? text.html : esc(text)}</p>`;
    if (actionLabel) {
      const b = document.createElement('button');
      b.textContent = actionLabel;
      b.addEventListener('click', () => { onAction && onAction(); el.remove(); });
      el.appendChild(b);
    }
    box.appendChild(el);
    setTimeout(() => el.remove(), kind === 'alert' ? 20000 : 5000);
  }

  // ---------- Lembretes ----------
  let swReg = null;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then((r) => { swReg = r; }).catch(() => {});
  }

  function notifySupported() { return 'Notification' in window; }
  function updateNotifyHint() {
    const hasReminders = state.items.some((i) => i.remind !== null && i.remind !== undefined && i.time);
    $('#notify-hint').hidden = !(notifySupported() && Notification.permission === 'default' && hasReminders);
  }
  function askNotifyPermission() {
    if (!notifySupported() || Notification.permission !== 'default') return;
    Notification.requestPermission().then(() => updateNotifyHint());
  }

  function clearNotified(id) {
    Object.keys(state.notified).forEach((k) => { if (k.startsWith(id + '|')) delete state.notified[k]; });
  }

  function checkReminders() {
    const now = new Date();
    let changed = false;
    // olha hoje e amanhã (para avisos "1 dia antes")
    for (const ds of [ymd(now), ymd(addDays(now, 1))]) {
      for (const item of itemsOn(ds)) {
        if (!item.time || item.remind === null || item.remind === undefined || isDone(item, ds)) continue;
        const key = `${item.id}|${ds}`;
        if (state.notified[key]) continue;
        const eventAt = at(ds, item.time);
        const fireAt = new Date(eventAt.getTime() - item.remind * 60000);
        const lateLimit = new Date(eventAt.getTime() + REMIND_LATE_TOLERANCE_MIN * 60000);
        if (now >= fireAt && now <= lateLimit) {
          state.notified[key] = now.toISOString();
          changed = true;
          fireReminder(item, ds, eventAt, now);
        }
      }
    }
    // limpa registros de avisos antigos
    const cutoff = ymd(addDays(now, -3));
    Object.keys(state.notified).forEach((k) => { if (k.split('|')[1] < cutoff) { delete state.notified[k]; changed = true; } });
    if (changed) save();
  }

  function fireReminder(item, ds, eventAt, now) {
    const mins = Math.round((eventAt - now) / 60000);
    let when;
    if (mins <= 0) when = `Agora, ${item.time}`;
    else if (mins < 60) when = `Em ${mins} min, às ${item.time}`;
    else if (ds !== ymd(now)) when = `Amanhã às ${item.time}`;
    else when = `Às ${item.time}`;

    toast({ html: `<strong>${esc(item.title)}</strong>${esc(when)}` }, 'Feito', () => toggleDone(item.id, ds), 'alert');
    if (navigator.vibrate) navigator.vibrate([180, 80, 180]);

    systemNotify(item.title, when, `${item.id}|${ds}`);
  }

  function systemNotify(title, body, tag) {
    if (!(notifySupported() && Notification.permission === 'granted')) return;
    const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag, renotify: true };
    if (swReg && swReg.showNotification) swReg.showNotification(title, opts).catch(() => {});
    else { try { new Notification(title, opts); } catch (e) { /* sem suporte */ } }
  }

  // ---------- Foco (pomodoro) ----------
  const MODE_LABEL = { focus: 'Foco', short: 'Pausa curta', long: 'Pausa longa' };
  const S = state.settings;
  const T = state.timer;
  const modeSeconds = (m) => Math.round((m === 'focus' ? S.focus : m === 'short' ? S.short : S.long) * 60);
  const remainingSec = () => (T.running ? Math.max(0, Math.ceil((T.endAt - Date.now()) / 1000)) : T.remaining);
  const mmss = (sec) => `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
  let tickHandle = null;
  let audioCtx = null;

  function setMode(mode, { keepRunning = false } = {}) {
    T.mode = mode;
    T.remaining = modeSeconds(mode);
    T.running = false;
    T.endAt = null;
    T.startedAt = null;
    if (keepRunning) startTimer(); else { save(); renderTimer(); }
  }
  function startTimer() {
    unlockAudio();
    if (T.remaining <= 0) T.remaining = modeSeconds(T.mode);
    const today = ymd(new Date());
    if (T.cycleDay !== today) { T.cycle = 0; T.cycleDay = today; }
    T.running = true;
    T.endAt = Date.now() + T.remaining * 1000;
    if (!T.startedAt) { T.startedAt = new Date().toISOString(); if (T.mode === 'focus') nextFocusQuote(); }
    if (T.mode === 'focus') askNotifyPermission();
    save();
    ensureTick();
    renderTimer();
  }
  function pauseTimer() {
    T.remaining = remainingSec();
    T.running = false;
    T.endAt = null;
    save();
    renderTimer();
  }
  function ensureTick() {
    if (tickHandle) return;
    tickHandle = setInterval(() => {
      if (!T.running) { clearInterval(tickHandle); tickHandle = null; return; }
      if (remainingSec() <= 0) completeSession();
      else renderTimer();
    }, 1000);
  }

  function completeSession(finishedAt = Date.now(), quiet = false) {
    const mode = T.mode;
    const fullSec = modeSeconds(mode);
    if (mode === 'focus') {
      const task = T.task.trim();
      state.log.push({
        id: uid(), kind: 'focus', minutes: Math.round(fullSec / 60),
        title: task || 'Foco sem descrição', at: new Date(finishedAt).toISOString(),
      });
      T.cycle += 1;
      const next = T.cycle % S.every === 0 ? 'long' : 'short';
      if (!quiet) announce('Foco concluído', `${task ? task + '. ' : ''}Hora de uma ${next === 'long' ? 'pausa longa' : 'pausa curta'}.`);
      setMode(next, { keepRunning: S.autoBreak && !quiet });
    } else {
      if (!quiet) announce('Pausa terminada', T.task ? `De volta para: ${T.task}` : 'Hora de voltar ao foco.');
      setMode('focus', { keepRunning: S.autoFocus && !quiet });
    }
    render();
  }

  function announce(title, body) {
    toast({ html: `<strong>${esc(title)}</strong>${esc(body)}` }, null, null, 'alert');
    if (navigator.vibrate) navigator.vibrate([250, 100, 250]);
    if (S.sound) chime();
    systemNotify(title, body, 'meu-dia-foco');
  }

  function unlockAudio() {
    if (!S.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) { audioCtx = null; }
  }
  function chime() {
    unlockAudio();
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const s = t0 + i * 0.18;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.25, s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 1.1);
      o.connect(g).connect(audioCtx.destination);
      o.start(s);
      o.stop(s + 1.2);
    });
  }

  function renderTimer() {
    const sec = remainingSec();
    const total = modeSeconds(T.mode);
    const isBreak = T.mode !== 'focus';
    const started = T.running || sec !== total;

    // título da aba mostra o tempo enquanto roda
    document.title = T.running ? `${mmss(sec)} · ${MODE_LABEL[T.mode]}` : 'Meu dia';

    // mini timer na home
    const mini = $('#mini-timer');
    if (mini) {
      mini.hidden = !started;
      mini.className = `mini-timer${T.running ? ' running' : ''}${isBreak ? ' is-break' : ''}`;
      mini.innerHTML = `<span class="dot"></span><span class="t">${mmss(sec)}</span><span>${T.running ? '' : 'pausado · '}${isBreak ? MODE_LABEL[T.mode].toLowerCase() : (T.task ? esc(T.task) : 'foco')}</span>`;
    }

    if (currentView !== 'foco') return;
    $('#timer-time').textContent = mmss(sec);
    $('#dial').classList.toggle('is-break', isBreak);
    $('#dial-fill').style.strokeDashoffset = String(Math.round((1 - sec / total) * 1000));
    document.querySelectorAll('.mode').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === T.mode)));
    let label;
    if (T.mode === 'focus') label = T.running ? (T.task ? T.task : 'Focando') : (started ? 'Pausado' : 'Pronto para focar');
    else label = T.running ? 'Respire, levante, beba água' : (started ? 'Pausa pausada' : 'Hora de descansar');
    $('#timer-label').textContent = label;
    if (T.quote === undefined || T.quote === null || !QUOTES[T.quote]) nextFocusQuote();
    $('#focus-quote').textContent = QUOTES[T.quote];
    const main = $('#timer-main');
    main.textContent = T.running ? 'Pausar' : started ? 'Continuar' : (isBreak ? 'Começar pausa' : 'Começar');
    $('#timer-skip').hidden = !started;
    $('#timer-reset').hidden = !started;
    const inCycle = T.cycle % S.every;
    $('#cycle').innerHTML = Array.from({ length: S.every }, (_, i) => `<span class="pip${i < inCycle ? ' full' : ''}"></span>`).join('')
      + `<span>${inCycle} de ${S.every} até a pausa longa</span>`;
  }

  function renderFoco() {
    const today = ymd(new Date());
    const focusToday = state.log.filter((l) => l.kind === 'focus' && ymd(new Date(l.at)) === today).sort((a, b) => b.at.localeCompare(a.at));
    const mins = focusToday.reduce((n, l) => n + (l.minutes || 0), 0);
    $('#foco-summary').textContent = focusToday.length
      ? `${focusToday.length} ${focusToday.length === 1 ? 'foco' : 'focos'} hoje, ${mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60 ? (mins % 60) + ' min' : ''}` : mins + ' min'} de trabalho concentrado.`
      : 'Escolha no que vai trabalhar e comece um foco de ' + S.focus + ' minutos.';
    $('#focus-today').innerHTML = focusToday.length
      ? focusToday.map((l) => `<li><span class="t">${hm(new Date(l.at))}</span><span class="what">${esc(l.title)}<small>${l.minutes} min de foco</small></span><button class="del" data-del-log="${l.id}" aria-label="Apagar registro ${esc(l.title)}">${ICON_X}</button></li>`).join('')
      : '<li class="muted" style="display:block;border:0;color:var(--ink-3)">Cada foco concluído aparece aqui e na tela Feito.</li>';

    // sugestões: pendências de hoje + tarefas já focadas
    const sugg = new Set(itemsOn(today).filter((i) => !isDone(i, today)).map((i) => i.title));
    state.log.filter((l) => l.kind === 'focus').slice(-20).forEach((l) => sugg.add(l.title));
    sugg.delete('Foco sem descrição');
    $('#focus-suggestions').innerHTML = [...sugg].map((t) => `<option value="${esc(t)}"></option>`).join('');
    const taskInput = $('#focus-task');
    if (document.activeElement !== taskInput) taskInput.value = T.task;

    // próximo compromisso
    const now = new Date();
    const nowHM = hm(now);
    const next = itemsOn(today).find((i) => i.time && i.time >= nowHM && !isDone(i, today));
    if (next) {
      const diff = Math.round((at(today, next.time) - now) / 60000);
      const inTxt = diff < 1 ? 'agora' : diff < 60 ? `em ${diff} min` : `em ${Math.floor(diff / 60)} h ${diff % 60 ? diff % 60 + ' min' : ''}`.trim();
      const fits = Math.floor(diff / (S.focus + S.short));
      $('#focus-next').innerHTML = `<p>Próximo compromisso: <strong>${esc(next.title)}</strong> às <span class="tnum">${next.time}</span>, ${inTxt}.${diff > 0 ? ` Dá para ${fits === 0 ? 'nenhum foco completo antes dele' : fits === 1 ? 'mais 1 foco antes dele' : `mais ${fits} focos antes dele`}.` : ''}</p>`;
    } else {
      $('#focus-next').innerHTML = '<p>Nenhum compromisso pela frente hoje. Tempo livre para focar.</p>';
    }

    // configurações
    $('#s-focus').value = S.focus; $('#s-short').value = S.short; $('#s-long').value = S.long;
    $('#s-every').value = String(S.every);
    $('#s-auto-break').checked = S.autoBreak; $('#s-auto-focus').checked = S.autoFocus; $('#s-sound').checked = S.sound;
    renderTimer();
  }

  $('#timer-main').addEventListener('click', () => (T.running ? pauseTimer() : startTimer()));
  $('#timer-skip').addEventListener('click', () => {
    if (T.mode === 'focus') { setMode(T.cycle % S.every === S.every - 1 ? 'long' : 'short'); T.cycle += 1; save(); }
    else setMode('focus');
    renderTimer();
  });
  $('#timer-reset').addEventListener('click', () => setMode(T.mode));
  $('#focus-quote').addEventListener('click', () => { nextFocusQuote(); save(); renderTimer(); });
  document.querySelectorAll('.mode').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.mode === T.mode) return;
    setMode(b.dataset.mode);
  }));
  $('#focus-task').addEventListener('input', (e) => { T.task = e.target.value; save(); renderTimer(); });
  const numSetting = (id, key, min, max) => $(id).addEventListener('change', (e) => {
    const v = Math.min(max, Math.max(min, parseInt(e.target.value, 10) || S[key]));
    S[key] = v; e.target.value = v;
    if (!T.running && (T.startedAt === null)) T.remaining = modeSeconds(T.mode);
    save(); renderFoco();
  });
  numSetting('#s-focus', 'focus', 1, 120);
  numSetting('#s-short', 'short', 1, 60);
  numSetting('#s-long', 'long', 1, 60);
  $('#s-every').addEventListener('change', (e) => { S.every = Number(e.target.value); save(); renderTimer(); });
  $('#s-auto-break').addEventListener('change', (e) => { S.autoBreak = e.target.checked; save(); });
  $('#s-auto-focus').addEventListener('change', (e) => { S.autoFocus = e.target.checked; save(); });
  $('#s-sound').addEventListener('change', (e) => { S.sound = e.target.checked; save(); if (S.sound) chime(); });

  // Se a sessão terminou com o app fechado, registra sem tocar alarme
  function resumeTimer() {
    if (T.running && T.endAt <= Date.now()) completeSession(T.endAt, true);
    else if (T.running) ensureTick();
  }

  // ---------- Arte: o céu do dia ----------
  function renderSky(now = new Date()) {
    const el = $('#sky');
    if (!el) return;
    const h = now.getHours() + now.getMinutes() / 60;
    const isDay = h >= 6 && h < 18;
    const p = isDay ? (h - 6) / 12 : ((h - 18 + 24) % 24) / 12;
    const q = 0.1 + 0.8 * p; // mantém o sol e a lua acima das colinas
    const cx = 200 - 160 * Math.cos(Math.PI * q);
    const cy = 180 - 140 * Math.sin(Math.PI * q);
    let top, bottom, phase;
    if (h < 5 || h >= 20) { top = '#430b57'; bottom = '#8d31b0'; phase = 'night'; }
    else if (h < 8 || h >= 17) { top = '#8d31b0'; bottom = '#eec5fd'; phase = 'dusk'; }
    else { top = '#eec5fd'; bottom = '#FFF7FF'; phase = 'day'; }
    const stars = phase === 'day' ? '' : [[40, 40], [92, 70], [150, 28], [228, 52], [300, 30], [352, 74], [270, 96], [120, 110], [330, 128], [60, 120]]
      .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 === 0 ? 2.2 : 1.4}" fill="#fff" opacity="${phase === 'night' ? 0.9 : 0.45}"/>`).join('');
    const body = isDay
      ? `<circle cx="${cx}" cy="${cy}" r="34" fill="#fff" opacity=".35"/><circle cx="${cx}" cy="${cy}" r="22" fill="${phase === 'day' ? '#fff' : '#FCEBFF'}"/>`
      : `<mask id="moon-cut"><rect width="400" height="230" fill="#fff"/><circle cx="${cx + 9}" cy="${cy - 6}" r="17" fill="#000"/></mask>
         <circle cx="${cx}" cy="${cy}" r="30" fill="#eec5fd" opacity=".18"/><circle cx="${cx}" cy="${cy}" r="18" fill="#eec5fd" mask="url(#moon-cut)"/>`;
    el.innerHTML = `<svg viewBox="0 0 400 230" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${isDay ? 'Sol' : 'Lua'} no céu às ${hm(now)}">
      <defs><linearGradient id="sky-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>
      <rect width="400" height="230" fill="url(#sky-g)"/>
      ${stars}
      <path d="M40 180 A160 140 0 0 1 360 180" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.5" stroke-dasharray="2 7" stroke-linecap="round"/>
      ${body}
      <path d="M0 170 C60 140 120 150 170 165 S280 135 400 150 V230 H0Z" fill="#c47fe3"/>
      <path d="M0 192 C70 170 130 182 200 196 S320 172 400 186 V230 H0Z" fill="#8d31b0"/>
      <path d="M0 212 C80 200 160 214 240 208 S350 198 400 206 V230 H0Z" fill="#430b57"/>
    </svg>`;
  }

  // ---------- Backup ----------
  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `meu-dia-backup-${ymd(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Backup exportado');
  }
  $('#import-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.items) || !Array.isArray(data.log)) throw new Error('formato');
      const ids = new Set(state.items.map((i) => i.id));
      const logIds = new Set(state.log.map((l) => l.id));
      const newItems = data.items.filter((i) => i && i.id && i.title && !ids.has(i.id));
      const newLog = data.log.filter((l) => l && l.id && l.title && !logIds.has(l.id));
      state.items.push(...newItems);
      state.log.push(...newLog);
      save();
      render();
      toast(`Backup importado: ${newItems.length} compromissos e ${newLog.length} registros novos`);
    } catch (err) {
      toast('Esse arquivo não é um backup do Meu dia. Escolha o .json exportado por aqui.');
    }
  });

  // ---------- Eventos globais ----------
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-view],[data-action],[data-edit],[data-del-log]');
    if (!t) return;
    if (t.dataset.view) show(t.dataset.view);
    else if (t.dataset.edit) openForm(t.dataset.edit);
    else if (t.dataset.delLog) {
      const idx = state.log.findIndex((l) => l.id === t.dataset.delLog);
      if (idx < 0) return;
      const [removed] = state.log.splice(idx, 1);
      if (removed.itemId) {
        const item = state.items.find((i) => i.id === removed.itemId);
        if (item) item.done = (item.done || []).filter((d) => d !== removed.forDate);
      }
      save(); render();
      toast('Registro apagado', 'Desfazer', () => {
        state.log.push(removed);
        if (removed.itemId) {
          const item = state.items.find((i) => i.id === removed.itemId);
          if (item && !isDone(item, removed.forDate)) item.done.push(removed.forDate);
        }
        save(); render();
      });
    } else {
      const a = t.dataset.action;
      if (a === 'new') openForm();
      else if (a === 'enable-notify') askNotifyPermission();
      else if (a === 'export') exportData();
      else if (a === 'pick-bg') openBgPicker();
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-toggle]')) toggleDone(e.target.dataset.toggle);
  });
  $('#log-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#log-input');
    const v = input.value.trim();
    if (!v) return;
    addLog(v);
    input.value = '';
    toast(`Registrado: ${v}`);
  });

  // Atualiza relógio e régua a cada minuto cheio; checa lembretes a cada 5 s
  let lastMinute = hm(new Date());
  setInterval(() => {
    const m = hm(new Date());
    if (m !== lastMinute) {
      lastMinute = m;
      if (!dlg.open && (currentView === 'hoje' || currentView === 'foco')) render();
    }
    checkReminders();
  }, 5000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { checkReminders(); if (!dlg.open) render(); }
  });
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    const fresh = load();
    state.items = fresh.items; state.log = fresh.log; state.notified = fresh.notified;
    Object.assign(state.settings, fresh.settings);
    Object.assign(state.timer, fresh.timer);
    if (state.timer.running) ensureTick();
    render();
  });

  // Escolher fundo
  const bgDlg = $('#bg-dialog');
  function renderBgOptions() {
    const cur = window.MeuDiaBg ? window.MeuDiaBg.current() : 'estrelas';
    $('#bg-options').innerHTML = (window.MeuDiaBg ? window.MeuDiaBg.scenes : []).map((b) => `
      <button class="bg-option" role="radio" aria-checked="${b.id === cur}" data-bg="${b.id}">
        <span class="bg-swatch" style="background:${b.preview}"></span>
        <span>${esc(b.name)}</span>
      </button>`).join('');
  }
  function openBgPicker() { renderBgOptions(); bgDlg.showModal(); }
  $('#bg-options').addEventListener('click', (e) => {
    const b = e.target.closest('[data-bg]');
    if (!b || !window.MeuDiaBg) return;
    window.MeuDiaBg.set(b.dataset.bg);
    renderBgOptions();
    $(`[data-bg="${b.dataset.bg}"]`).focus();
  });
  $('#bg-close').addEventListener('click', () => bgDlg.close());
  bgDlg.addEventListener('click', (e) => { if (e.target === bgDlg) bgDlg.close(); });

  // Menu lateral: esconder e mostrar (fica lembrado)
  const railBtn = $('#rail-toggle');
  function syncRailBtn() {
    const collapsed = document.documentElement.classList.contains('rail-collapsed');
    railBtn.setAttribute('aria-expanded', String(!collapsed));
    railBtn.setAttribute('aria-label', collapsed ? 'Mostrar menu' : 'Esconder menu');
    railBtn.title = railBtn.getAttribute('aria-label');
  }
  railBtn.addEventListener('click', () => {
    const collapsed = document.documentElement.classList.toggle('rail-collapsed');
    try { localStorage.setItem('meu-dia.rail', collapsed ? 'collapsed' : 'open'); } catch (e) { /* sem storage */ }
    syncRailBtn();
  });
  syncRailBtn();

  // Início
  const initial = location.hash.slice(1);
  show(['hoje', 'foco', 'proximos', 'feito'].includes(initial) ? initial : 'hoje');
  checkReminders();
  resumeTimer();
})();
