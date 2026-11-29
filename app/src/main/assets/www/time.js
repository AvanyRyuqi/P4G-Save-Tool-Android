/*
 * P4G Save Tool - the Time Machine pages: older copies of the open save on a timeline, what differs, and
 * taking chosen parts back. app.js hands over its helpers.
 */
window.P4GTimeScreens = function (ui) {
  'use strict';
  const { h, t, openSheet, confirm, toast, DB, personaName, diffLines } = ui;
  const T = window.P4GTime;
  const hint = (text, cls) => h('p', { class: 'hint' + (cls ? ' ' + cls : '') }, text);
  const nameOf = (save) => (save.firstname + ' ' + save.surname).trim() || 'Protagonist';
  const facts = (save) => [t('hm_day', { day: save.day, phase: DB.phases[save.dayPhase] || '?' }), '¥ ' + save.yen.toLocaleString(ui.locale()), t('wk_comp', { n: save.compendium.length })].join(' · ');
  const LINES = 60;

  /** One older copy: {name, save}. */
  function showMoment(moment) {
    if (!ui.state()) return null;
    const picked = new Set();
    let handle;
    function details(S, key) {
      if (key === 'comp') {
        const c = T.compendium(S, moment.save);
        return [['added', 'd_added'], ['removed', 'd_removed'], ['changed', 'd_changed']].filter(([k]) => c[k].length)
          .map(([k, label]) => t(label) + ': ' + c[k].map(personaName).join(', '));
      }
      const merged = T.apply(JSON.parse(JSON.stringify(S)), moment.save, [key]);
      return diffLines(S, merged);
    }
    function build() {
      const S = ui.state(), past = moment.save;
      const parts = T.changed(S, past);
      [...picked].forEach((k) => { if (!parts.includes(k)) picked.delete(k); });
      const take = h('button', { class: 'btn accent wide', onclick: async () => {
        const keys = parts.filter((k) => picked.has(k));
        if (!(await confirm(t('wk_take_q', { parts: keys.map((k) => t('wk_part_' + k)).join(', ') })))) return;
        picked.clear(); ui.take(past, keys); toast(t('wk_taken'));
      } });
      const count = () => { take.disabled = !picked.size; take.textContent = t('wk_take', { n: picked.size }); };
      const boxes = [];
      const rows = parts.map((key) => {
        const box = h('input', { type: 'checkbox', 'data-part': key });
        box.checked = picked.has(key);
        box.addEventListener('change', () => { if (box.checked) picked.add(key); else picked.delete(key); count(); });
        boxes.push([key, box]);
        const lines = details(S, key);
        return h('div', { class: 'item col timepart' },
          h('label', { class: 'check' }, box, h('b', null, t('wk_part_' + key))),
          h('details', { class: 'fold' }, h('summary', null, lines.length ? t('wk_lines', { n: lines.length }) : t('wk_hidden')),
            h('div', { class: 'changes' }, lines.length ? lines.slice(0, LINES).map((x) => h('div', null, x)) : h('div', null, t('wk_hidden_note')),
              lines.length > LINES ? h('div', { class: 'hint' }, t('review_more', { n: lines.length - LINES })) : null)));
      });
      count();
      const el = h('div', null,
        h('div', { class: 'card' }, h('h3', null, nameOf(past) + ' · Lv ' + past.mcLevel), hint(facts(past))));
      if (nameOf(past) !== nameOf(S)) el.append(hint(t('wk_other_name', { then: nameOf(past), now: nameOf(S) }), 'warn'));
      if (!parts.length) { el.append(h('p', { class: 'empty' }, t('wk_same'))); return el; }
      el.append(hint(t('wk_detail_intro')),
        h('div', { class: 'toolbar' },
          h('button', { class: 'btn small', onclick: () => { boxes.forEach(([k, b]) => { b.checked = true; picked.add(k); }); count(); } }, t('wk_all')),
          h('button', { class: 'btn small', onclick: () => { boxes.forEach(([, b]) => { b.checked = false; }); picked.clear(); count(); } }, t('wk_none'))),
        h('div', { class: 'list' }, rows), take, hint(t('wk_take_note')));
      return el;
    }
    handle = openSheet(moment.name, null, { full: true, build });
    return handle;
  }

  function showTime() {
    if (!ui.state()) return null;
    const read = new Map(); // backup name -> parsed save, or null when unreadable
    let limit = 20;
    let handle;
    function parsed(b) {
      if (!read.has(b.name)) read.set(b.name, ui.readBackup(b.name));
      return read.get(b.name);
    }
    function stop(title, save, note) {
      if (!save) return h('li', null, h('div', { class: 'item col' }, h('b', null, title), h('small', { class: 'warn' }, t('wk_unreadable'))));
      const parts = T.changed(ui.state(), save);
      return h('li', null, h('button', { class: 'item col moment', onclick: () => showMoment({ name: title, save }) },
        h('div', { class: 'line' }, h('b', null, title), h('span', null, 'Lv ' + save.mcLevel)),
        h('small', null, facts(save)),
        note ? h('small', null, note) : null,
        h('small', { class: parts.length ? 'differs' : 'ok' }, parts.length ? t('wk_differs', { parts: parts.map((k) => t('wk_part_' + k)).join(', ') }) : t('wk_same_short'))));
    }
    function build() {
      const list = ui.backups();
      const stops = [];
      const opened = ui.opened();
      if (opened && T.changed(ui.state(), opened).length) stops.push(stop(t('wk_opened'), opened, t('wk_opened_note')));
      (list || []).slice(0, limit).forEach((b) => stops.push(stop(b.when, parsed(b), b.locked ? t('bk_locked') : '')));
      const el = h('div', null, hint(t('wk_intro')),
        h('button', { class: 'btn wide', onclick: ui.pickOther }, t('wk_pick')));
      if (stops.length) el.append(h('ol', { class: 'timeline' }, stops));
      if (list && list.length > limit) el.append(h('button', { class: 'btn wide', onclick: () => { limit += 20; handle.refresh(); } }, t('show_more', { n: list.length - limit })));
      if (!list) el.append(hint(t('wk_no_backups_here')));
      else if (!list.length) el.append(h('p', { class: 'empty' }, t('backups_none')));
      return el;
    }
    handle = openSheet(t('wk_title'), null, { full: true, build });
    return handle;
  }

  return { showTime, showMoment };
};
