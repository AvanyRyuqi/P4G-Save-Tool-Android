/*
 * P4G Save Tool - the Fusion Room and the fusion tree. Neither changes the save. app.js hands over its helpers.
 */
window.P4GRoomScreens = function (ui) {
  'use strict';
  const { h, t, openSheet, pick, DB, PK, personaName, skillName } = ui;
  const metaData = window.P4G_PERSONA_DATA;
  const ROOM = P4GRoom.create(metaData, PK, P4GPlanner.create(metaData, PK), P4GPlanner.slotsFor);
  const hint = (text, cls) => h('p', { class: 'hint' + (cls ? ' ' + cls : '') }, text);
  const heading = (text) => h('h5', { class: 'sub' }, text);
  const raceLevel = (id) => PK.base(id).race + ' · Lv ' + PK.base(id).lvl;

  // ================================================================ Fusion Room
  const picked = [null, null]; // keys of the records on the table
  /** The fusable Persona records of the save: slots first, then the Compendium. */
  function owned(S) {
    const out = [];
    S.mcSlots.forEach((p, i) => { if (PK.canFuse(p.id)) out.push({ key: 's' + i, p, where: t('slot_n', { n: i + 1 }) }); });
    S.compendium.forEach((p) => { if (PK.canFuse(p.id)) out.push({ key: 'c' + p.id, p, where: t('tab_comp') }); });
    return out;
  }
  /** A key 'n<id>' stands for a Persona the save does not have, with its base skills. */
  function record(S, key) {
    if (!key) return null;
    if (key[0] !== 'n') return owned(S).find((x) => x.key === key) || null;
    return { key, p: fresh(Number(key.slice(1))), where: t('rm_not_owned') };
  }
  /** A Persona as it comes out of a fusion or the wild: base level, base stats, base skills. */
  function fresh(id) {
    const d = PK.defaults(id);
    return { id, level: d.level, skills: d.skills, st: d.st, ma: d.ma, de: d.de, ag: d.ag, lu: d.lu };
  }
  let table = null; // the save the cards on the table belong to

  /** preset: two record keys ('s<slot>' or 'c<id>') to put on the table. */
  function showRoom(preset) {
    const S = ui.state();
    if (!S) return null;
    if (table !== S) { table = S; picked[0] = picked[1] = null; }
    if (preset) { picked[0] = preset[0]; picked[1] = preset[1]; }
    let handle, shown = '';
    async function choose(side) {
      const mine = owned(S);
      // owned records get negative option ids, so that a number typed in the search only matches Persona ids
      const options = mine.map((x, i) => ({ id: -1 - i, name: personaName(x.p.id), sub: x.where, desc: raceLevel(x.p.id) }))
        .concat(PK.targets().map((id) => ({ id, name: personaName(id), sub: t('rm_not_owned'), desc: raceLevel(id) })));
      const got = await pick(t('rm_pick'), options);
      if (got === undefined) return;
      picked[side] = got < 0 ? mine[-1 - got].key : 'n' + got;
      handle.refresh();
    }
    function build() {
      const sides = picked.map((key) => record(S, key));
      const slot = (side) => h('div', { class: 'ritual-slot' },
        ui.personaCard(sides[side] && sides[side].p, { label: sides[side] ? sides[side].where : t(side ? 'rm_second' : 'rm_first'), empty: t('rm_tap'), onclick: () => choose(side) }));
      const out = ROOM.fuse(sides[0] && sides[0].p, sides[1] && sides[1].p);
      const el = h('div', null, h('div', { class: 'ritual' }, slot(0), h('span', { 'aria-hidden': 'true' }, '+'), slot(1)));
      if (sides[0] && sides[1]) {
        if (!out) el.append(h('p', { class: 'empty' }, t('rm_nothing')));
        else {
          const d = fresh(out.id);
          const card = ui.personaCard(d, { big: true, label: t('rm_result') });
          const key = picked.join();
          if (key !== shown) { card.classList.add('reveal'); shown = key; }
          const skillList = (ids) => h('div', { class: 'skillchips' }, ids.map((s) => h('button', { class: 'chip', onclick: () => ui.showSkillInfo(s) }, skillName(s))));
          el.append(card);
          if (d.level > S.mcLevel) el.append(hint(t('fu_level', { lv: S.mcLevel }), 'warn'));
          const note = ui.unlockNote(out.id);
          if (note) el.append(note);
          if (S.mcSlots.some((p) => p.id === out.id)) el.append(hint(t('pl_held', { name: personaName(out.id) }), 'warn'));
          el.append(heading(t('rm_innate')), skillList(out.innate),
            heading(t('rm_inherit', { n: out.slots })), out.pool.length ? skillList(out.pool) : hint(t('pl_inherit_none')),
            h('div', { class: 'toolbar', style: 'flex-wrap:wrap;margin-top:12px' },
              h('button', { class: 'btn accent', onclick: () => ui.showPlanner(out.id) }, t('pl_for_this')),
              h('button', { class: 'btn', onclick: () => ui.showFusion(out.id) }, t('fu_for_this')),
              h('button', { class: 'btn', onclick: () => ui.showDexEntry(out.id) }, t('rm_dex'))));
          if (out.pool.length) el.append(hint(t('pl_rule_note')));
        }
      } else if (sides[0] || sides[1]) {
        const side = sides[0] ? 0 : 1;
        const list = ROOM.partners(sides[side].p, owned(S).filter((x) => x.key !== picked[side]).map((x) => ({ id: x.p.id, key: x.key, where: x.where })));
        el.append(heading(t('rm_partners', { name: personaName(sides[side].p.id) })),
          list.length ? h('div', { class: 'list' }, list.map((x) => h('button', { class: 'item col', onclick: () => { picked[1 - side] = x.partner.key; handle.refresh(); } },
            h('div', { class: 'line' }, h('b', null, personaName(x.id)), h('span', { class: 'tag' }, 'Lv ' + PK.base(x.id).lvl)),
            h('small', null, '+ ' + personaName(x.partner.id) + ' · ' + x.partner.where)))) : hint(t('rm_no_partner')));
      } else el.append(hint(t('rm_intro')));
      if (sides[0] || sides[1]) el.append(h('button', { class: 'btn wide', onclick: () => { picked[0] = picked[1] = null; handle.refresh(); } }, t('rm_clear')));
      el.append(hint(t('rm_note')));
      return el;
    }
    handle = openSheet(t('rm_title'), null, { full: true, build });
    return handle;
  }

  // ================================================================ fusion tree
  const TICKS = 'p4g-tree';
  const readTicks = () => { try { const x = JSON.parse(localStorage.getItem(TICKS) || '{}'); return x && typeof x === 'object' ? x : {}; } catch (e) { return {}; } };
  /** Keeps the ticks of the 12 routes touched last. */
  function writeTicks(key, done) {
    try {
      const all = readTicks();
      delete all[key];
      if (done.size) all[key] = [...done];
      const keys = Object.keys(all);
      keys.slice(0, Math.max(0, keys.length - 12)).forEach((k) => delete all[k]);
      localStorage.setItem(TICKS, JSON.stringify(all));
    } catch (e) { /* storage unavailable: ticks last until the page closes */ }
  }
  const SOURCE = { slot: 'pl_src_slot', comp: 'pl_src_comp', new: 'pl_src_new' };

  function showTree(result) {
    const steps = result.steps;
    const key = P4GRoom.signature(steps);
    const saved = readTicks()[key];
    let done = new Set(Array.isArray(saved) ? saved.filter((i) => Number.isInteger(i) && i >= 0 && i < steps.length) : []);
    let zoom = 1;

    const view = h('div', { class: 'treeview', tabindex: '0', role: 'group', 'aria-label': t('ft_title') });
    const canvas = h('div', { class: 'treecanvas' });
    const progress = h('p', { class: 'treeprogress', 'aria-live': 'polite' });
    view.append(canvas);

    const setZoom = (value) => {
      const next = Math.max(0.4, Math.min(1.6, value));
      // keep the middle of the view in place
      const cx = (view.scrollLeft + view.clientWidth / 2) / zoom, cy = (view.scrollTop + view.clientHeight / 2) / zoom;
      zoom = next;
      canvas.style.zoom = String(zoom);
      view.scrollLeft = cx * zoom - view.clientWidth / 2; view.scrollTop = cy * zoom - view.clientHeight / 2;
    };
    const centre = () => { view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2; view.scrollTop = 0; };
    const fit = () => {
      canvas.style.zoom = '1'; zoom = 1;
      setZoom(view.clientWidth / Math.max(1, canvas.scrollWidth));
      if (zoom > 1) setZoom(1);
      centre();
    };

    function nodeView(node) {
      const s = node.step, ticked = done.has(node.index);
      const kind = s.type === 'fuse' ? t('ft_fuse') : s.type === 'level' ? t('ft_level') : t(SOURCE[s.src]);
      const detail = s.type === 'fuse' && s.inherit.length ? t('pl_inherit', { skills: s.inherit.map(skillName).join(', ') })
        : s.type === 'level' ? t('pl_learns', { skills: s.learn.map(skillName).join(', ') })
          : s.type === 'get' && s.has.length ? t('pl_carries', { skills: s.has.map(skillName).join(', ') }) : '';
      const level = s.type === 'get' && s.src === 'new' ? PK.base(s.id).lvl : s.level;
      const box = h('button', { class: 'node ' + s.type + (ticked ? ' done' : ''), 'aria-pressed': String(ticked), 'data-step': String(node.index), onclick: () => {
        done = P4GRoom.toggle(steps, done, node.index); writeTicks(key, done); paint();
      } }, h('b', null, (ticked ? '✓ ' : '') + personaName(s.id)), h('small', null, 'Lv ' + level + ' · ' + kind), detail ? h('small', null, detail) : null);
      return h('li', null, box, node.children.length ? h('ul', null, node.children.map(nodeView)) : null);
    }
    function paint() {
      const x = view.scrollLeft, y = view.scrollTop;
      canvas.replaceChildren(h('ul', { class: 'tree' }, nodeView(P4GRoom.tree(steps))));
      progress.textContent = t('ft_progress', { a: done.size, b: steps.length });
      view.scrollLeft = x; view.scrollTop = y;
    }

    // two fingers zoom; one finger scrolls as usual
    let span = 0;
    const gap = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    view.addEventListener('touchstart', (e) => { span = e.touches.length === 2 ? gap(e) : 0; }, { passive: true });
    view.addEventListener('touchmove', (e) => {
      if (e.touches.length !== 2 || !span) return;
      e.preventDefault();
      const now = gap(e); setZoom(zoom * now / span); span = now;
    }, { passive: false });

    const tool = (label, aria, onclick) => h('button', { class: 'btn small', 'aria-label': aria, onclick }, label);
    paint();
    openSheet(t('ft_title'), h('div', { class: 'treepage' },
      h('div', { class: 'toolbar' }, tool('−', t('ft_zoom_out'), () => setZoom(zoom / 1.25)), tool('+', t('ft_zoom_in'), () => setZoom(zoom * 1.25)),
        tool(t('ft_fit'), t('ft_fit'), fit), tool(t('ft_reset'), t('ft_reset'), () => { done = new Set(); writeTicks(key, done); paint(); })),
      progress, view, hint(t('ft_hint'))), { full: true });
    // start with as much of the tree in view as stays readable
    setZoom(Math.max(0.75, Math.min(1, view.clientWidth / Math.max(1, canvas.scrollWidth))));
    centre();
  }

  return { showRoom, showTree };
};
