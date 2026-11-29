/*
 * P4G Save Tool - the pages behind the bottom menu (Team, Persona, Items, World), the Persona cards and the
 * detail pages they open. app.js hands over its helpers and the editors.
 */
window.P4GPages = function (ui) {
  'use strict';
  const { h, t, openSheet, DB, CAT, PK, personaName, protagName, memberName, ELEM_NAMES } = ui;
  const metaData = window.P4G_PERSONA_DATA;
  const RACES = metaData.chart.races.concat('World');
  const STATS = [['ST', 'st'], ['MA', 'ma'], ['DE', 'de'], ['AG', 'ag'], ['LU', 'lu']];
  const FIGHTERS = [1, 2, 3, 5, 6, 7];

  // ================================================================ tool buttons
  const ICONS = {
    planner: '<path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6-4.4-4.2 6-.8z"/>',
    fusion: '<circle cx="8.5" cy="12" r="6"/><circle cx="15.5" cy="12" r="6"/>',
    dex: '<path d="M12 6c-2-1.600-5-2-8-1.500v14c3-.5 6-.1 8 1.500 2-1.600 5-2 8-1.500v-14c-3-.5-6-.1-8 1.500zM12 6v14"/>',
    shadows: '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    team: '<path d="M12 3l8 3v6c0 5-3.500 7.800-8 9-4.500-1.200-8-4-8-9V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
    card: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M8 3l4 5 4-5"/>',
    doctor: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
    goals: '<path d="M5 21V4h13l-3 4.500 3 4.500H5"/>',
    more: '<circle cx="5" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="19" cy="12" r="1.500"/>',
    schedule: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    ready: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
    locks: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    duel: '<path d="M12 4v16M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z"/>',
    advisor: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5.500a3 3 0 010 5.500M17.500 14.500c2.200.7 3.500 2.600 3.500 5.500"/>',
    cards: '<rect x="8" y="3" width="12" height="16" rx="2"/><path d="M5 7H4v13a1 1 0 001 1h10v-1"/>',
    gallery: '<path d="M3 6h6l2 3h10v11H3z"/>',
    room: '<rect x="2.500" y="6" width="8" height="12" rx="1.500"/><rect x="13.500" y="6" width="8" height="12" rx="1.500"/><path d="M12 3v18"/>',
    brain: '<path d="M9 18h6M10 21h4M8.500 15a6.500 6.500 0 117 0c-.8.700-1 1.400-1 3h-5c0-1.600-.2-2.300-1-3z"/>',
    time: '<path d="M4 12a8 8 0 108-8 8 8 0 00-6.200 3M5 3v4.500h4.500M12 8v4.500l3 2"/>',
    search: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/>',
  };
  const icon = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || ICONS.more) + '</svg>';
  /** Buttons for the tools in `keys`; tools that are not available here are skipped. */
  function toolGrid(keys) {
    const all = ui.tools();
    return h('div', { class: 'tiles', role: 'group', 'aria-label': t('hm_tools') }, keys.filter((k) => all[k]).map((key) => {
      const [label, open] = all[key];
      const tile = h('button', { class: 'tile', 'data-tool': key, onclick: () => open(), html: icon(key) });
      tile.append(h('span', null, t(label)));
      return tile;
    }));
  }

  // ================================================================ Persona cards
  const raceOf = (id) => { const d = metaData.personas[id]; return d ? d.r : ''; };
  /** A colour per Arcana, spread over the wheel; unknown ones are grey. */
  const hue = (race) => { const i = RACES.indexOf(race); return i < 0 ? null : Math.round((i * 137.5) % 360); };

  /** A card for one Persona record. opts: {label, onclick, big, empty, mark} */
  function personaCard(p, opts) {
    const o = opts || {};
    const tag = o.onclick ? 'button' : 'div';
    if (!p || !p.id) {
      return h(tag, { class: 'pcard empty-card' + (o.big ? ' big' : ''), onclick: o.onclick, type: o.onclick ? 'button' : null },
        h('span', { class: 'band' }, h('span', null, o.label || '')), h('b', null, o.empty || t('pc_empty')));
    }
    const race = raceOf(p.id);
    const tone = hue(race);
    const cells = PK.affinities(p.id, p.skills);
    const weak = cells ? cells.map((c, i) => (c.code === 'w' ? ELEM_NAMES[i] : '')).filter(Boolean) : [];
    const top = P4GDex.scaleFor(STATS.map(([, k]) => p[k])); // the same round scale as the star chart
    const el = h(tag, { class: 'pcard' + (o.big ? ' big' : ''), onclick: o.onclick, type: o.onclick ? 'button' : null },
      h('span', { class: 'band' }, h('span', null, race || t('pc_unknown')), h('span', null, 'Lv ' + p.level)),
      h('b', null, personaName(p.id)),
      o.label ? h('small', { class: 'where' }, o.label, o.mark ? h('em', null, o.mark) : null) : null,
      h('span', { class: 'mini' }, STATS.map(([name, k]) => [h('i', null, name),
        h('span', { class: 'track' }, h('span', { style: 'width:' + Math.min(100, Math.round(p[k] * 100 / top)) + '%' })), h('i', null, String(p[k]))])),
      cells ? h('span', { class: 'weak' + (weak.length ? '' : ' none') }, weak.length ? t('hm_weak', { els: weak.join(', ') }) : t('hm_weak_none')) : null);
    if (tone != null) el.style.setProperty('--tone', 'hsl(' + tone + ' 75% 68%)');
    return el;
  }

  // ------------------------------------------------------------ detail page
  /** The records a card can be swiped through: the protagonist's slots, the party, or the Compendium. */
  function series(kind) {
    const S = ui.state();
    if (kind === 'slot') return S.mcSlots.map((p, i) => ({ key: i, p, label: t('slot_n', { n: i + 1 }) }));
    if (kind === 'member') return S.memberPersona.map((p, i) => ({ key: i, p, label: memberName(i) })).slice(1);
    return S.compendium.map((p) => ({ key: p.id, p, label: t('tab_comp') }));
  }

  /** Detail page of one Persona. kind: 'slot' (key = slot), 'member' (key = member) or 'comp' (key = id). */
  function openPersona(kind, key) {
    let current = key, handle;
    const find = () => { const list = series(kind); const i = list.findIndex((x) => x.key === current); return { list, i, entry: list[i] }; };
    const step = (by) => {
      const { list, i } = find();
      if (!list.length) return;
      current = list[(i + by + list.length) % list.length].key;
      if (kind === 'slot') ui.pickSlot(current);
      handle.refresh(); handle.top();
    };
    function build() {
      const { list, i, entry } = find();
      if (!entry) return h('p', { class: 'empty' }, t('comp_empty'));
      if (kind === 'slot') ui.pickSlot(current);
      const face = personaCard(entry.p, { big: true, label: entry.label });
      let from = null;
      face.addEventListener('pointerdown', (e) => { from = e.clientX; });
      face.addEventListener('pointerup', (e) => { if (from != null && Math.abs(e.clientX - from) > 50) step(e.clientX < from ? 1 : -1); from = null; });
      const near = (by) => list[(i + by + list.length) % list.length];
      const arrow = (by, text) => h('button', { class: 'btn small', 'aria-label': t(by < 0 ? 'pc_prev' : 'pc_next', { name: near(by).p.id ? personaName(near(by).p.id) : near(by).label }), onclick: () => step(by) }, text);
      const el = h('div', null,
        face,
        list.length > 1 ? h('div', { class: 'pager' }, arrow(-1, '‹'), h('span', null, (i + 1) + ' / ' + list.length), arrow(1, '›')) : null,
        ui.card(t('persona'), ui.personaEditor(entry.p, {
          idPicker: kind !== 'comp', onIdChange: ui.render,
        })));
      if (kind === 'member') el.append(ui.equipmentCard(current));
      if (kind === 'comp') {
        el.append(h('button', { class: 'btn danger wide', onclick: () => {
          const S = ui.state();
          S.compendium.splice(S.compendium.indexOf(entry.p), 1); ui.markDirty(); handle.close();
        } }, t('comp_remove')));
      }
      return el;
    }
    const title = () => {
      const { entry } = find();
      if (!entry) return t('persona');
      if (kind === 'member') return entry.label;
      return entry.p.id ? personaName(entry.p.id) : entry.label;
    };
    handle = openSheet(title, null, { full: true, build, onClose: ui.render });
    return handle;
  }

  function openProtagonist() {
    return openSheet(protagName, null, {
      full: true, onClose: ui.render,
      build: () => h('div', null, ui.protagonistCard(), ui.equipmentCard(0), ui.socialStatsCard(), ui.nameCard()),
    });
  }

  // ================================================================ tabs
  const segmented = (options, current, onPick) => h('div', { class: 'segmented', role: 'tablist' }, options.map(([value, label]) =>
    h('button', { role: 'tab', 'aria-selected': String(value === current), class: value === current ? 'on' : null, onclick: () => onPick(value) }, label)));

  function teamTab() {
    const S = ui.state();
    const active = new Set(S.party.map((v) => v - 1));
    const mc = h('button', { class: 'item col lead', onclick: openProtagonist },
      h('div', { class: 'line' }, h('b', null, protagName()), h('span', null, 'Lv ' + S.mcLevel)),
      h('small', null, '¥ ' + S.yen.toLocaleString(ui.locale()) + ' · ' + t('tm_edit_hero')));
    const members = series('member').sort((a, b) => (active.has(b.key) - active.has(a.key)) || a.key - b.key);
    return h('div', null,
      toolGrid(['advisor', 'brain', 'team']),
      h('h2', { class: 'group' }, t('protagonist')), mc,
      ui.partyCard(),
      h('h2', { class: 'group' }, t('tm_members')),
      h('div', { class: 'pgrid' }, members.map((m) => personaCard(m.p, {
        label: m.label.split(' ')[0] || m.label, mark: active.has(m.key) && FIGHTERS.includes(m.key) ? t('tm_active') : null,
        onclick: () => openPersona('member', m.key),
      }))));
  }

  let personaView = 'slots';
  function personaTab() {
    return h('div', null,
      toolGrid(['room', 'fusion', 'planner', 'ready', 'dex', 'duel', 'locks']),
      segmented([['slots', t('ps_slots')], ['comp', t('tab_comp')]], personaView, (v) => { personaView = v; ui.render(); }),
      personaView === 'slots'
        ? h('div', { class: 'pgrid' }, series('slot').map((s) => personaCard(s.p, { label: s.label, onclick: () => openPersona('slot', s.key) })))
        : ui.compendium());
  }

  const itemsTab = () => h('div', null, toolGrid(['cards']), ui.inventory());
  const worldTab = () => h('div', null, toolGrid(['schedule', 'shadows']),
    h('h2', { class: 'group' }, t('tab_social')), ui.socialLinks(), ui.dateCard());

  return {
    icon, toolGrid, personaCard, openPersona, openProtagonist, teamTab, personaTab, itemsTab, worldTab,
    showView: (v) => { personaView = v; },
  };
};
