/*
 * P4G Save Tool - home screen: the save at a glance and a way into every tool.
 * app.js hands over its helpers.
 */
window.P4GHome = function (ui) {
  'use strict';
  const { h, t, card, pips, DB, CAT, PK, personaName, protagName, metrics, ELEM_NAMES } = ui;
  const icon = (paths) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths + '</svg>';
  const ICONS = {
    planner: '<path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6-4.4-4.2 6-.8z"/>',
    fusion: '<circle cx="8.5" cy="12" r="6"/><circle cx="15.5" cy="12" r="6"/>',
    dex: '<path d="M12 6c-2-1.6-5-2-8-1.5v14c3-.5 6-.1 8 1.5 2-1.6 5-2 8-1.5v-14c-3-.5-6-.1-8 1.5zM12 6v14"/>',
    shadows: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    team: '<path d="M12 3l8 3v6c0 5-3.500 7.800-8 9-4.500-1.200-8-4-8-9V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
    card: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M8 3l4 5 4-5"/>',
    doctor: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
    goals: '<path d="M5 21V4h13l-3 4.500 3 4.500H5"/>',
    more: '<circle cx="5" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="19" cy="12" r="1.500"/>',
    schedule: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    ready: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
    locks: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    duel: '<path d="M12 4v16M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z"/>',
    advisor: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5.500a3 3 0 010 5.500M17.500 14.500c2.200.700 3.500 2.600 3.500 5.500"/>',
    cards: '<rect x="8" y="3" width="12" height="16" rx="2"/><path d="M5 7H4v13a1 1 0 001 1h10v-1"/>',
    gallery: '<path d="M3 6h6l2 3h10v11H3z"/>',
  };

  function paintHero(el, S) {
    const phase = DB.phases[S.dayPhase] || '?';
    el.replaceChildren(
      h('div', { class: 'who' }, h('h2', null, protagName()), h('span', { class: 'lvbadge' }, 'Lv ' + S.mcLevel)),
      h('div', { class: 'when' }, h('span', null, t('hm_day', { day: S.day, phase })), h('b', null, '¥ ' + S.yen.toLocaleString(ui.locale()))),
      h('div', { class: 'ranks' }, CAT.statNames.map((name, i) => {
        const lv = P4G.pointsToLevel(i, S.socialStats[i]);
        return [h('span', null, name), pips(lv, 5).el, h('span', null, CAT.statLevels[i][lv - 1] || '')];
      })));
  }

  function progress() {
    const M = metrics();
    const meter = (key, to) => {
      const value = M[key].get(), max = M[key].max;
      return h('button', { class: 'meter', onclick: () => ui.go(to) },
        h('span', null, t(M[key].label), h('b', null, value + ' / ' + max)),
        h('i', { class: 'bar' }, h('i', { style: 'width:' + Math.min(100, Math.round(value * 100 / (max || 1))) + '%' })));
    };
    return card(t('hm_progress'), meter('comp', 'comp'), meter('links', 'social'), meter('slots', 'stats'));
  }

  function health(S) {
    const issues = P4G.diagnose(S, DB, CAT);
    const count = (sev) => issues.filter((x) => x.sev === sev).length;
    const warn = count('warn'), info = count('info');
    return h('div', { class: 'card health' },
      h('p', { class: warn ? 'warn' : info ? null : 'ok' }, warn ? t('hm_health_warn', { n: warn }) : info ? t('hm_health_info', { n: info }) : t('hm_health_ok')),
      issues.length ? h('button', { class: 'btn small', onclick: ui.openDoctor }, t('hm_health_open')) : null);
  }

  function team(S) {
    const filled = S.mcSlots.map((p, i) => ({ p, i })).filter((x) => x.p.id);
    const lead = filled.some((x) => x.i === ui.slot()) ? ui.slot() : (filled.length ? filled[0].i : 0);
    return card(t('hm_team'), ui.team(lead).map((m) => {
      const p = m.p && m.p.id ? m.p : null;
      const cells = p ? PK.affinities(p.id, p.skills) : null;
      const weak = cells ? cells.map((c, i) => (c.code === 'w' ? ELEM_NAMES[i] : '')).filter(Boolean) : [];
      return h('button', { class: 'item col mate', onclick: () => ui.go('stats', m.member, m.slot) },
        h('div', { class: 'line' }, h('b', null, m.who), p ? h('span', null, 'Lv ' + p.level) : null),
        h('small', null, p ? personaName(p.id) : t('hm_no_persona')),
        !p ? null : h('small', { class: weak.length ? 'warn' : cells ? 'ok' : null },
          !cells ? t('hm_weak_unknown') : weak.length ? t('hm_weak', { els: weak.join(', ') }) : t('hm_weak_none')));
    }));
  }

  function tab() {
    const S = ui.state();
    const hero = h('section', { class: 'hero' });
    paintHero(hero, S);
    return h('div', null, hero,
      ui.toolGroups().map(([title, tools]) => [h('h2', { class: 'group' }, t(title)),
        h('div', { class: 'tiles', role: 'group', 'aria-label': t(title) }, tools.map(([key, label, open]) => {
          const tile = h('button', { class: 'tile', 'data-tool': key, onclick: open, html: icon(ICONS[key]) });
          tile.append(h('span', null, t(label)));
          return tile;
        }))]),
      progress(), health(S), team(S),
      ui.dateAndName(() => paintHero(hero, S)));
  }

  return { tab };
};
