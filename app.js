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
        return s;
      }
    } catch (e) { /* dados inválidos: começa do zero */ }
    return { items: [], log: [], notified: {} };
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
      ? logToday.map((l) => `<li><span class="t">${hm(new Date(l.at))}</span><span class="what">${esc(l.title)}</span></li>`).join('')
      : '<li class="muted">Quando você marcar algo como feito, aparece aqui.</li>';

    updateNotifyHint();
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
        <span class="what">${esc(l.title)}${l.itemId ? '<small>da agenda</small>' : ''}</span>
        <button class="del" data-del-log="${l.id}" aria-label="Apagar registro ${esc(l.title)}">${ICON_X}</button></li>`).join('');
      html += '</ul></section>';
    }
    $('#log-days').innerHTML = html;
  }

  function render() {
    if (currentView === 'hoje') renderHoje();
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

    if (notifySupported() && Notification.permission === 'granted') {
      const opts = { body: when, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: `${item.id}|${ds}`, renotify: true };
      if (swReg && swReg.showNotification) swReg.showNotification(item.title, opts).catch(() => {});
      else { try { new Notification(item.title, opts); } catch (e) { /* sem suporte */ } }
    }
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
      if (currentView === 'hoje' && !dlg.open) renderHoje();
    }
    checkReminders();
  }, 5000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { checkReminders(); if (!dlg.open) render(); }
  });
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) { Object.assign(state, load()); render(); }
  });

  // Início
  const initial = location.hash.slice(1);
  show(['hoje', 'proximos', 'feito'].includes(initial) ? initial : 'hoje');
  checkReminders();
})();
