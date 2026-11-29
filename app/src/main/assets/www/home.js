/*
 * P4G Save Tool - home screen: the save at a glance and a way into every tool.
 * app.js hands over its helpers.
 */
window.P4GHome = function (ui) {
  'use strict';
  const { h, t, card, pips, DB, CAT, PK, personaName, protagName, metrics, ELEM_NAMES } = ui;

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
    return card(t('hm_progress'), meter('comp', 'comp'), meter('links', 'world'), meter('slots', 'slots'));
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
      return h('button', { class: 'item col mate', onclick: () => ui.openMember(m.member, m.slot) },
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
    const find = h('button', { class: 'findbar', onclick: ui.search, html: ui.icon('search') });
    find.append(h('span', null, t('search_all_ph')));
    return h('div', null, find, hero, team(S),
      h('h2', { class: 'group' }, t('hm_group_save')), ui.toolGrid(['card', 'gallery', 'doctor', 'goals', 'time', 'more']),
      progress(), health(S));
  }

  return { tab };
};
