/*
 * P4G Save Tool - play helper screens: fuse now, locked Personas, party advice, Team Brain, Persona duel,
 * the skill card book and the Social Link schedule. Only "use this party" writes to the save, after asking.
 * app.js hands over its helpers.
 */
window.P4GGuides = function (ui) {
  'use strict';
  const { h, t, openSheet, pick, confirm, DB, PK, GUIDE, ELEM_NAMES, personaName, skillName, affCell, memberName } = ui;
  const metaData = window.P4G_PERSONA_DATA;
  const SH = P4GShadows.create(window.P4G_SHADOW_DATA);
  const BRAIN = P4GBrain.create(metaData, PK, P4GPlanner.create(metaData, PK), P4GPlanner.slotsFor, GUIDE);
  const hint = (text, cls) => h('p', { class: 'hint' + (cls ? ' ' + cls : '') }, text);
  const heading = (text) => h('h5', { class: 'sub' }, text);
  const chips = (options, current, onPick, cls) => h('div', { class: 'chips' + (cls ? ' ' + cls : '') },
    options.map(([value, label]) => h('button', { class: 'chip' + (value === current ? ' on' : ''), 'aria-pressed': String(value === current), onclick: () => onPick(value) }, label)));
  const selector = (label, onclick) => h('button', { class: 'select', type: 'button', onclick }, h('span', { class: 'v' }, label));
  const raceLevel = (id) => { const d = metaData.personas[id]; return d.r + ' · ' + (d.l == null ? t('dx_party') : 'Lv ' + d.l); };

  // ================================================================ fuse now
  const fuse = { triple: false, usableOnly: false };
  function showReady() {
    const S = ui.state();
    if (!S) return;
    const held = GUIDE.holdings(S);
    const body = h('div', { class: 'list', 'aria-live': 'polite' });
    let job = 0, closed = false, found = [], limit = 30;
    const usable = (x) => !x.tooHigh && !(x.unlock && x.unlock.open === false);
    function row(x) {
      return h('button', { class: 'item shadow ready', onclick: () => ui.showDexEntry(x.id) },
        h('span', { class: 'line' }, h('b', null, personaName(x.id)), h('small', null, raceLevel(x.id))),
        h('span', { class: 'from' }, x.from.map((id) => (held.get(id) === 'slot' ? '● ' : '◆ ') + personaName(id)).join('  +  ')),
        x.tooHigh ? h('small', { class: 'warn' }, t('rd_too_high', { lv: S.mcLevel })) : null,
        ui.unlockNote(x.id));
    }
    function paint() {
      const list = fuse.usableOnly ? found.filter(usable) : found;
      body.replaceChildren(hint(t('rd_count', { n: list.length })), ...list.slice(0, limit).map(row));
      if (list.length > limit) body.append(h('button', { class: 'btn', onclick: () => { limit += 30; paint(); } }, t('show_more', { n: list.length - limit })));
      if (!list.length) body.append(h('p', { class: 'empty' }, t(held.size < 2 ? 'rd_need' : 'rd_none')));
    }
    function run() {
      const mine = ++job;
      limit = 30;
      const search = GUIDE.readySearch(S, { triple: fuse.triple });
      const progress = hint(t('pl_searching'));
      body.replaceChildren(progress);
      const total = PK.registrable().length - held.size;
      const slice = () => {
        if (closed || mine !== job) return;
        const until = Date.now() + 40;
        let x;
        do { x = search.next(); } while (!x.done && Date.now() < until);
        if (!x.done) { progress.textContent = t('rd_checking', { n: x.value, total }); setTimeout(slice, 0); return; }
        found = x.value;
        paint();
      };
      setTimeout(slice, 20);
    }
    const check = (label, key, after) => {
      const box = h('input', { type: 'checkbox' });
      box.checked = fuse[key];
      box.addEventListener('change', () => { fuse[key] = box.checked; after(); });
      return h('label', { class: 'check' }, box, label);
    };
    const head = h('div', null, h('p', { class: 'hint', style: 'margin-top:0' }, t('rd_intro')),
      check(t('rd_triple'), 'triple', run), check(t('rd_usable'), 'usableOnly', () => { limit = 30; paint(); }));
    openSheet(t('rd_title'), h('div', null, head, body), { full: true, onClose: () => { closed = true; } });
    run();
  }

  // ================================================================ locked Personas
  function showLocks() {
    const S = ui.state();
    if (!S) return;
    const list = GUIDE.locks(S);
    const open = list.filter((x) => x.open === true).length;
    const rows = list.map((x) => {
      const state = x.open === true ? (x.registered ? 'done' : 'open') : x.open === false ? 'closed' : 'unknown';
      return h('button', { class: 'item col lock ' + state, onclick: () => ui.showDexEntry(x.id) },
        h('div', { class: 'line' }, h('b', null, personaName(x.id)), h('span', { class: 'tag' }, t('lk_state_' + state))),
        h('small', null, raceLevel(x.id)),
        h('small', null, x.open === null ? t('fu_unlock', { c: x.text }) : t('lk_progress', { arcana: x.arcana, have: x.have, need: x.need })),
        x.open === null ? null : h('i', { class: 'bar' }, h('i', { style: 'width:' + Math.min(100, x.have * 100 / x.need) + '%' })));
    });
    openSheet(t('lk_title'), h('div', { class: 'list' }, h('p', { class: 'hint', style: 'margin-top:0' }, t('lk_intro', { n: open, total: list.length })), rows), { full: true });
  }

  // ================================================================ party advice
  const plan = { dungeon: 0, members: null };
  const first = (i) => memberName(i).split(' ')[0];
  async function useParty(S, members, handle) {
    const names = members.map(first).join(', ');
    if (!(await confirm(t('ad_use_q', { names })))) return;
    // the party byte is one more than the member's index in the save
    S.party = [0, 1, 2].map((n) => (members[n] == null ? 0 : members[n] + 1));
    ui.changed(); handle.close(); ui.toast(t('ad_used', { names }));
  }
  /** Dungeon and member choice, shared by the advisor and Team Brain. */
  function planForm(available, repaint) {
    return [
      selector(plan.dungeon == null ? t('sh_all') : SH.dungeons[plan.dungeon], async () => {
        const options = [{ id: -1, name: t('sh_all'), sub: '' }].concat(SH.dungeons.map((d, i) => ({ id: i, name: d, sub: String(SH.find({ dungeon: i }).length) })));
        const id = await pick(t('sh_dungeon'), options, plan.dungeon == null ? -1 : plan.dungeon);
        if (id !== undefined) { plan.dungeon = id < 0 ? null : id; repaint(); }
      }),
      hint(t('ad_members')),
      h('div', { class: 'chips wrap' }, available.map((i) => {
        const on = plan.members.includes(i);
        return h('button', { class: 'chip' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { plan.members = on ? plan.members.filter((x) => x !== i) : plan.members.concat(i); repaint(); } }, first(i));
      })),
    ];
  }
  function showAdvisor() {
    const S = ui.state();
    if (!S) return;
    const available = GUIDE.fighters(S);
    if (!plan.members) plan.members = available.slice();
    const head = h('div'), body = h('div', { class: 'list' });
    let handle;
    function card(r, n) {
      const lead = S.mcSlots[r.slot];
      const who = (m) => (m ? first(m) : ui.protagName());
      return h('div', { class: 'card team-option' },
        h('h3', null, t('ad_option', { n: n + 1 })),
        h('p', { class: 'lineup' }, r.members.map(first).join(', ') || t('ad_alone')),
        h('p', { class: 'hint' }, t('ad_lead', { name: personaName(lead.id), n: r.slot + 1 })),
        h('p', { style: 'margin:10px 0 5px;font-weight:700' }, t('ad_covered', { n: r.covered, total: r.total })),
        h('div', { class: 'bar' }, h('i', { style: 'width:' + Math.round(r.covered * 100 / r.total) + '%' })),
        hint(r.elements.length ? t('ad_with', { els: r.elements.map((i) => ELEM_NAMES[i]).join(', ') }) : t('ad_with_none')),
        r.risks.slice(0, 3).map((k) => hint(t('ad_risk', { who: who(k.member), el: ELEM_NAMES[k.element], pct: Math.round(k.share * 100) }), 'warn')),
        r.risks.length ? null : h('p', { class: 'hint ok' }, t('ad_safe')),
        r.unknown.length ? hint(t('sh_unknown', { who: r.unknown.map(who).join(', ') }), 'warn') : null,
        h('button', { class: 'btn accent wide', onclick: () => useParty(S, r.members, handle) }, t('ad_use')));
    }
    function paint() {
      head.replaceChildren(h('p', { class: 'hint', style: 'margin-top:0' }, t('ad_intro')), ...planForm(available, paint));
      const results = GUIDE.advise(S, SH.find({ dungeon: plan.dungeon }), { members: plan.members });
      body.replaceChildren(...results.map(card));
      if (!results.length) body.append(h('p', { class: 'empty' }, t('ad_none')));
      else body.append(hint(t('ad_note')));
    }
    paint();
    handle = openSheet(t('ad_title'), h('div', null, head, body), { full: true });
  }

  // ================================================================ Team Brain
  const STEP = { slot: 'br_step_slot', comp: 'br_step_comp', fuse: 'br_step_fuse' };
  function showBrain() {
    const S = ui.state();
    if (!S) return;
    const available = GUIDE.fighters(S);
    if (!plan.members) plan.members = available.slice();
    const head = h('div'), body = h('div', { class: 'list', 'aria-live': 'polite' });
    let job = 0, closed = false, handle;

    function planCard(r, previous) {
      const c = r.candidate, lead = c.p, offered = c.offer;
      const who = (m) => (m ? first(m) : ui.protagName());
      const shown = offered ? Object.assign(PK.defaults(lead.id), { id: lead.id, skills: lead.skills.concat(r.inherit) }) : lead;
      const where = (x) => (x.src === 'slot' ? t('slot_n', { n: x.slot + 1 }) : t('tab_comp'));
      const el = h('div', { class: 'card brain-plan' }, h('h3', null, t(STEP[r.kind])),
        h('p', { class: 'covered' }, h('b', null, r.covered + ' / ' + r.total), ' ' + t('br_covered')),
        h('div', { class: 'bar' }, h('i', { style: 'width:' + Math.round(r.covered * 100 / r.total) + '%' })));
      if (previous) {
        const gain = r.covered - previous.covered;
        el.append(h('p', { class: 'hint ok' }, gain > 0 ? t('br_gain', { n: gain }) : t('br_safer')));
      }
      el.append(ui.personaCard(shown, { label: r.kind === 'slot' ? t('slot_n', { n: c.slot + 1 }) : t(r.kind === 'comp' ? 'br_summon' : 'br_result'), onclick: () => ui.showDexEntry(lead.id) }));
      if (r.kind !== 'slot' && PK.base(lead.id).lvl > S.mcLevel) el.append(hint(t('fu_level', { lv: S.mcLevel }), 'warn'));
      if (offered) {
        el.append(h('p', null, t('br_fuse', { from: offered.from.map((x) => personaName(x.p.id) + ' (' + where(x) + ')').join(' + ') })),
          h('p', null, r.inherit.length ? t('pl_inherit', { skills: r.inherit.map(skillName).join(', ') }) : t('br_no_inherit')));
        const note = ui.unlockNote(lead.id);
        if (note) el.append(note);
      }
      el.append(h('p', { class: 'lineup' }, r.members.map(first).join(', ') || t('ad_alone')),
        hint(r.elements.length ? t('ad_with', { els: r.elements.map((i) => ELEM_NAMES[i]).join(', ') }) : t('ad_with_none')));
      r.risks.slice(0, 3).forEach((k) => el.append(hint(t('ad_risk', { who: who(k.member), el: ELEM_NAMES[k.element], pct: Math.round(k.share * 100) }), 'warn')));
      if (!r.risks.length) el.append(h('p', { class: 'hint ok' }, t('ad_safe')));
      if (r.unknown.length) el.append(hint(t('sh_unknown', { who: r.unknown.map(who).join(', ') }), 'warn'));
      if (r.missed.length) {
        const names = r.missed.slice(0, 6).map((x) => x.n).join(', ');
        const more = r.missed.length > 6 ? ' ' + t('br_more', { n: r.missed.length - 6 }) : '';
        const would = ELEM_NAMES.map((name, i) => ({ name, n: r.missed.filter((x) => x.x[i] === 'w').length })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 3);
        el.append(hint(t('br_missed', { names: names + more })));
        if (would.length) el.append(hint(t('br_would', { els: would.map((x) => x.name + ' (' + x.n + ')').join(', ') })));
      }
      if (offered) {
        const keys = offered.from.map((x) => (x.src === 'slot' ? 's' + x.slot : 'c' + x.p.id));
        el.append(keys.length === 2
          ? h('button', { class: 'btn wide', onclick: () => ui.showRoom(keys) }, t('br_room'))
          : h('button', { class: 'btn wide', onclick: () => ui.showFusion(lead.id) }, t('fu_for_this')));
      }
      el.append(h('button', { class: 'btn accent wide', onclick: () => useParty(S, r.members, handle) }, t('ad_use')));
      return el;
    }
    function run() {
      const mine = ++job;
      const search = BRAIN.search(S, SH.find({ dungeon: plan.dungeon }), { members: plan.members });
      const progress = hint(t('pl_searching'));
      body.replaceChildren(progress);
      const slice = () => {
        if (closed || mine !== job) return;
        const until = Date.now() + 40;
        let x;
        do { x = search.next(); } while (!x.done && Date.now() < until);
        if (!x.done) { progress.textContent = t('br_trying', { n: x.value }); setTimeout(slice, 0); return; }
        show(x.value);
      };
      setTimeout(slice, 30);
    }
    function show(result) {
      const { plans, tried } = result;
      body.replaceChildren();
      if (!plans.length) { body.append(h('p', { class: 'empty' }, t('br_none'))); return; }
      body.append(hint(t('br_tried', { n: tried })));
      plans.forEach((r, i) => body.append(planCard(r, plans[i - 1])));
      if (plans.length === 1 && plans[0].kind === 'slot') body.append(h('p', { class: 'hint ok' }, t('br_slot_best')));
      body.append(hint(t('br_note')));
    }
    function paint() {
      head.replaceChildren(h('p', { class: 'hint', style: 'margin-top:0' }, t('br_intro')), ...planForm(available, paint));
      run();
    }
    paint();
    handle = openSheet(t('br_title'), h('div', null, head, body), { full: true, onClose: () => { closed = true; } });
  }

  // ================================================================ duel
  const duel = { picks: [] }; // up to three keys: "s3" slot, "m2" member, "c17" compendium index, "d5" base data
  const SERIES = ['a', 'b', 'c'];
  /** Everything that can be put into the duel: what the save holds, then every Persona's base data. */
  function contenders(S) {
    const out = [];
    const saved = (key, p, where) => {
      if (p && p.id) out.push({ key, id: p.id, where, level: p.level, stats: [p.st, p.ma, p.de, p.ag, p.lu], skills: p.skills.filter(Boolean) });
    };
    S.mcSlots.forEach((p, i) => saved('s' + i, p, t('slot_n', { n: i + 1 })));
    S.memberPersona.forEach((p, i) => saved('m' + i, p, i ? memberName(i) : ''));
    S.compendium.forEach((p, i) => saved('c' + i, p, t('sa_in_comp')));
    Object.keys(metaData.personas).map(Number).forEach((id) => {
      const d = metaData.personas[id];
      if (d.a || d.l == null) return;
      out.push({ key: 'd' + id, id, where: t('du_base'), level: d.l, stats: d.s, skills: d.k.filter((k) => k[1] <= d.l).map((k) => k[0]).slice(-8) });
    });
    return out;
  }
  function showDuel() {
    const S = ui.state();
    if (!S) return;
    const all = contenders(S);
    const byKey = new Map(all.map((c) => [c.key, c]));
    // keys from an earlier visit may point at records that are gone
    duel.picks = duel.picks.filter((k) => byKey.has(k));
    const body = h('div');
    async function choose(n) {
      const options = all.map((c, i) => ({ id: i, name: personaName(c.id), sub: c.where + ' · Lv ' + c.level }));
      const i = await pick(t('du_pick'), options, all.findIndex((c) => c.key === duel.picks[n]));
      if (i !== undefined) { duel.picks[n] = all[i].key; paint(); }
    }
    function paint() {
      const chosen = duel.picks.map((k) => byKey.get(k));
      body.replaceChildren(h('p', { class: 'hint', style: 'margin-top:0' }, t('du_intro')));
      chosen.forEach((c, n) => body.append(h('div', { class: 'duelist ' + SERIES[n] },
        selector(personaName(c.id), () => choose(n)),
        h('button', { class: 'iconbtn', 'aria-label': t('pl_remove', { skill: personaName(c.id) }), onclick: () => { duel.picks.splice(n, 1); paint(); } }, '✕'),
        h('small', null, c.where + ' · Lv ' + c.level))));
      if (chosen.length < 3) body.append(h('button', { class: 'btn wide', onclick: () => choose(chosen.length) }, t('du_add')));
      if (chosen.length < 2) { body.append(h('p', { class: 'empty' }, t('du_need'))); return; }

      const head = () => h('tr', null, h('th'), chosen.map((c, n) => h('th', { class: SERIES[n] }, personaName(c.id))));
      const best = (values) => { const top = Math.max(...values), low = Math.min(...values); return values.map((v) => v === top && top !== low); };
      const numbers = (label, values) => { const win = best(values); return h('tr', null, h('th', null, label), values.map((v, i) => h('td', { class: win[i] ? 'win' : null }, String(v)))); };
      body.append(ui.radar(chosen.map((c, n) => ({ values: c.stats, cls: SERIES[n], name: personaName(c.id) }))),
        h('table', { class: 'sum duel' }, head(), numbers('Lv', chosen.map((c) => c.level)),
          ['ST', 'MA', 'DE', 'AG', 'LU'].map((label, i) => numbers(label, chosen.map((c) => c.stats[i]))),
          numbers(t('du_total'), chosen.map((c) => c.stats.reduce((a, b) => a + b, 0)))),
        heading(t('du_elements')));
      const cells = chosen.map((c) => PK.affinities(c.id, c.skills));
      body.append(h('table', { class: 'sum duel' }, head(), ELEM_NAMES.map((name, e) => h('tr', null, h('th', null, e === 7 ? 'Alm.' : name),
        cells.map((x) => h('td', null, x ? affCell(x[e]) : '?'))))));
      const everywhere = (s) => chosen.every((c) => c.skills.includes(s));
      body.append(heading(t('du_skills')), hint(t('du_shared')),
        h('div', { class: 'duelskills', style: 'grid-template-columns:repeat(' + chosen.length + ',minmax(0,1fr))' },
          chosen.map((c, n) => h('div', { class: SERIES[n] }, h('b', null, personaName(c.id)),
            c.skills.map((s) => h('button', { class: everywhere(s) ? 'shared' : null, onclick: () => ui.showSkillInfo(s) }, skillName(s)))))));
    }
    paint();
    openSheet(t('du_title'), body, { full: true });
  }

  // ================================================================ skill cards
  const book = { filter: 'all', query: '' };
  function showCards() {
    const S = ui.state();
    if (!S) return;
    const all = GUIDE.cards(S, window.P4G_SKILL_INFO);
    const owned = all.filter((c) => c.count > 0).length;
    const head = h('div'), body = h('div', { class: 'list' });
    let limit = 40;
    const search = h('input', { type: 'text', class: 'search', placeholder: t('sc_search'), value: book.query, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false' });
    search.addEventListener('input', () => { book.query = search.value; limit = 40; paint(); });
    function row(c) {
      return h('div', { class: 'item col card-row' + (c.count ? ' have' : '') },
        h('div', { class: 'line' }, h('b', null, c.name), h('span', { class: 'tag' }, c.count ? '×' + c.count : t('sc_missing'))),
        c.skill ? h('small', null, ui.skillSummary(c.skill)) : null,
        h('div', { class: 'acts' },
          c.sourceId ? h('button', { class: 'btn small', onclick: () => ui.showDexEntry(c.sourceId) }, t('sc_from', { name: c.source }) + (c.haveSource ? ' ✓' : ''))
            : h('small', null, c.source ? t('sc_from', { name: c.source }) : t('sc_no_source')),
          c.skill && window.P4G_SKILL_INFO[c.skill] ? h('button', { class: 'btn small', 'aria-label': t('sk_info', { name: c.name }), onclick: () => ui.showSkillInfo(c.skill) }, 'ⓘ') : null));
    }
    function paintHead() {
      head.replaceChildren(h('p', { style: 'margin:0 0 6px;font-weight:700' }, t('sc_progress', { a: owned, b: all.length })),
        h('div', { class: 'bar', style: 'margin-bottom:10px' }, h('i', { style: 'width:' + Math.round(owned * 100 / all.length) + '%' })),
        search,
        chips([['all', t('sc_all')], ['have', t('sc_have')], ['miss', t('sc_missing')], ['reach', t('sc_reach')]], book.filter, (v) => { book.filter = v; limit = 40; paintHead(); paint(); }, 'wrap'));
    }
    function paint() {
      const words = book.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const keep = { all: () => true, have: (c) => c.count > 0, miss: (c) => !c.count, reach: (c) => !c.count && c.haveSource };
      const hit = all.filter((c) => keep[book.filter](c) && words.every((w) => (c.name + ' ' + c.source).toLowerCase().includes(w)));
      body.replaceChildren(hint(t('sc_count', { n: hit.length })), ...hit.slice(0, limit).map(row));
      if (hit.length > limit) body.append(h('button', { class: 'btn', onclick: () => { limit += 40; paint(); } }, t('show_more', { n: hit.length - limit })));
      if (!hit.length) body.append(h('p', { class: 'empty' }, t('no_results')));
    }
    paintHead(); paint();
    openSheet(t('sc_title'), h('div', null, head, body), { full: true });
  }

  // ================================================================ Social Link schedule
  const SCHED = ui.SCHED;
  const slinkData = window.P4G_SLINK_DATA;
  const sched = { day: null, time: null };
  const stored = (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const store = (key, value) => { try { localStorage.setItem(key, value); } catch (e) { /* storage unavailable */ } };
  const weekdays = () => t('sl_days').split(',');
  const routeName = (r) => ({ romance: t('sl_route_romance'), friendship: t('sl_route_friendship'), accomplice: t('sl_route_accomplice'), normal: t('sl_route_normal'), falseRomance: t('sl_route_false') }[r] || r);
  const daysText = (days) => (days.length === 7 ? t('sl_every_day') : days.map((d) => weekdays()[d]).join(', '));
  const slotText = (slots) => slots.map(([time, days]) => t('sl_' + time) + ': ' + daysText(days)).join(' · ');

  function showLesson(s) {
    const S = ui.state();
    const entry = s.entry;
    const body = h('div', { class: 'lesson' }, hint(entry.place + ' · ' + entry.avail));
    if (!s.started) body.append(h('p', null, h('b', null, t('sl_start') + ' '), entry.unlock));
    if (s.matching.length) body.append(h('p', { class: 'ok' }, t('sl_match', { names: s.matching.map(personaName).join(', ') })));
    else if (!entry.story) body.append(hint(t('sl_no_match', { arcana: s.race })));
    const parts = SCHED.lesson(s.key, s.next, s.romance);
    if (!parts.length) body.append(h('p', { class: 'empty' }, t('sl_no_rank')));
    parts.forEach((part) => {
      body.append(heading(t('sl_rank', { n: s.next }) + (part.route ? ' (' + routeName(part.route) + ')' : '')));
      if (part.req) body.append(h('p', null, part.req));
      const wanted = SCHED.request(S, part.req);
      if (wanted) {
        body.append(h('button', { class: 'btn small', onclick: () => ui.showDexEntry(wanted.persona) }, personaName(wanted.persona) + ' + ' + skillName(wanted.skill)),
          h('p', { class: wanted.state === 'ready' ? 'ok' : 'warn' }, t('sl_req_' + wanted.state)));
      }
      if (!part.choices.length) body.append(hint(t('sl_no_choice')));
      part.choices.forEach((c) => body.append(h('div', { class: 'choice' },
        h('p', { class: 'ask' }, c.prompt + (c.route ? ' (' + routeName(c.route) + ')' : '')),
        c.answers.map((a) => h('div', { class: 'answer' + (a.effect ? ' bad' : '') }, h('span', null, a.text),
          h('b', null, a.effect ? t('sl_effect_' + a.effect) : a.route ? routeName(a.route) : '+' + a.points))))));
      if (part.gets.length) body.append(hint(t('sl_gets', { list: part.gets.join(', ') })));
    });
    body.append(heading(t('sl_source')), hint(t('sl_license')), hint(slinkData.wiki + entry.page, 'url'));
    openSheet(entry.name, body, { full: true });
  }

  function showSchedule() {
    const S = ui.state();
    if (!S) return;
    if (sched.day == null) { const d = Number(stored('p4g-weekday')); sched.day = d >= 0 && d < 7 ? d : 0; }
    // the save knows the time of day; the phases after school ends are the night ones
    sched.time = DB.phases[S.dayPhase] === 'Evening' ? 'night' : 'day';
    const head = h('div'), body = h('div', { class: 'list', 'aria-live': 'polite' });
    const open = new Set();
    function row(s) {
      const state = !s.next ? t('sl_max') : s.started ? t('sl_progress', { a: s.level, b: s.next }) : t('sl_not_started');
      const when = s.slots && !['now', 'fresh'].includes(s.group) ? slotText(s.slots) : '';
      return h(s.next ? 'button' : 'div', { class: 'item col slink ' + s.group, onclick: s.next ? () => showLesson(s) : null },
        h('div', { class: 'line' }, h('b', null, s.entry.name), h('span', { class: 'tag' }, state)),
        h('small', null, s.entry.arcana + ' · ' + s.entry.place),
        when ? h('small', null, when) : null,
        s.group === 'rain' ? h('small', { class: 'warn' }, s.entry.avail) : null,
        s.group === 'fresh' ? h('small', null, s.entry.unlock) : null,
        s.group === 'closed' ? h('small', null, t('sl_closed_by', { name: slinkData.links[s.blockedBy].name })) : null,
        s.matching.length && s.next && s.group !== 'story' ? h('small', { class: 'ok' }, t('sl_match_short')) : null);
    }
    function paintHead() {
      head.replaceChildren(
        h('p', { class: 'hint', style: 'margin-top:0' }, t('sl_intro')),
        chips(weekdays().map((name, d) => [d, name]), sched.day, (d) => { sched.day = d; store('p4g-weekday', String(d)); paintHead(); paint(); }, 'wrap days'),
        chips(P4GSchedule.TIMES.map((x) => [x, t('sl_' + x)]), sched.time, (x) => { sched.time = x; paintHead(); paint(); }, 'wrap'));
    }
    function paint() {
      const groups = SCHED.today(S, sched);
      body.replaceChildren();
      const add = (name, collapsed) => {
        const list = groups[name].map((s) => Object.assign(s, { group: name }));
        if (name !== 'now' && !list.length) return;
        const title = t('sl_group_' + name) + ' (' + list.length + ')';
        const rows = list.length ? list.map(row) : [h('p', { class: 'empty' }, t('sl_nobody'))];
        if (!collapsed) { body.append(heading(title), ...rows); return; }
        const box = h('details', { class: 'fold' }, h('summary', null, title), h('div', { class: 'list' }, rows));
        box.open = open.has(name);
        box.addEventListener('toggle', () => { if (box.open) open.add(name); else open.delete(name); });
        body.append(box);
      };
      add('now'); add('fresh'); add('rain');
      ['other', 'story', 'done', 'closed'].forEach((name) => add(name, true));
      body.append(hint(t('sl_limits')), hint(t('sl_license')));
    }
    paintHead(); paint();
    openSheet(t('sl_title'), h('div', null, head, body), { full: true });
  }

  return { showReady, showLocks, showAdvisor, showBrain, showDuel, showCards, showSchedule };
};
