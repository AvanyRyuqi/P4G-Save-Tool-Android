/*
 * P4G Save Tool - play helpers computed from a parsed save: what can be fused right now, which Personas
 * are still locked, which party suits a dungeon, and where the skill cards come from.
 * Nothing here writes to the save. Runs unchanged in the Android WebView and in Node (see /tests).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.P4GGuide = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Social link ids (see the catalog in p4g-core.js) that count for each unlock condition.
  const LINKS = {
    Fool: [1], Magician: [7], Priestess: [5, 6], Empress: [20], Emperor: [10], Hierophant: [8], Lovers: [3, 4],
    Chariot: [11, 12], Justice: [2], Hermit: [13], Fortune: [14, 15], Strength: [16, 17], Hanged: [18], Death: [19],
    Temperance: [29], Devil: [9], Tower: [23], Star: [24], Moon: [21, 22], Sun: [25, 26, 27, 28], Judgement: [30],
    Aeon: [33, 34], Jester: [31, 32],
  };
  // party members who can fight, as indexes into the save's member list (Rise, 4, is the navigator)
  const FIGHTERS = [1, 2, 3, 5, 6, 7];
  const ELEMENT_CODES = ['phy', 'fir', 'ice', 'ele', 'win', 'lig', 'dar', 'alm'];
  const GUARDS = 'snrd';
  // names the skill data spells differently from the save database (same table as tools/gen_persona_data.py)
  const SPELLING = {
    'okuninushi': 'oukuninushi', 'hitokoto-nushi': 'hitokotonusi', 'seiryu': 'seiryuu', 'yomotsu-ikusa': 'ikusa',
    'yamata-no-orochi': 'yamatano-orochi', 'andras': 'andra', 'kushinada-hime': 'kushinada', 'lakshmi': 'laksmi',
  };

  /** data = persona-data.js, PK = P4GPersona instance, db = db.js, cat = P4G.buildCatalog(db) */
  function create(data, PK, db, cat) {
    // ------------------------------------------------------------- unlocks
    /** null when the Persona has no condition. open: true/false, or null when the save cannot tell. */
    function unlockState(save, id) {
      const text = PK.unlock(id);
      if (!text) return null;
      const m = /^(\w+) Rank (\d+)$/.exec(text);
      if (!m || !LINKS[m[1]]) return { text, arcana: null, need: 0, have: 0, open: null };
      const need = Number(m[2]);
      const have = save.socialLinks.reduce((best, l) => (LINKS[m[1]].includes(l.id) ? Math.max(best, l.level) : best), 0);
      return { text, arcana: m[1], need, have, open: have >= need };
    }
    /** Every Persona with a condition: open ones that are not registered yet come first. */
    function locks(save) {
      const registered = new Set(save.compendium.map((p) => p.id));
      const order = (x) => (x.open === true ? (x.registered ? 3 : 0) : x.open === false ? 1 : 2);
      return Object.keys(data.unlock).map(Number).filter((id) => PK.canFuse(id))
        .map((id) => Object.assign({ id, registered: registered.has(id) }, unlockState(save, id)))
        .sort((a, b) => order(a) - order(b) || b.have - a.have || PK.base(a.id).lvl - PK.base(b.id).lvl);
    }

    // ------------------------------------------------------------- fusion
    /** Where each fusable Persona the save holds sits: 'slot' wins over 'comp'. */
    function holdings(save) {
      const held = new Map();
      save.compendium.forEach((p) => { if (PK.canFuse(p.id)) held.set(p.id, 'comp'); });
      save.mcSlots.forEach((p) => { if (PK.canFuse(p.id)) held.set(p.id, 'slot'); });
      return held;
    }

    /** Personas the save does not hold yet that can be fused from the ones it does. A generator, because
     *  looking through the three-Persona recipes takes a while: it yields the number of targets checked and
     *  returns [{id, from: [ids], level, tooHigh, unlock}], usable ones first, then by level. */
    function* readySearch(save, opts) {
      const held = holdings(save);
      const mine = [...held.keys()].sort((a, b) => a - b);
      const best = new Map(); // result -> recipe
      // fewer Personas to summon from the Compendium first, then fewer ingredients, then lower levels
      const cost = (ids) => [ids.filter((x) => held.get(x) !== 'slot').length, ids.length, ids.reduce((n, x) => n + PK.base(x).lvl, 0)];
      const better = (a, b) => { const x = cost(a), y = cost(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
      const offer = (id, ids) => { if (!held.has(id) && (!best.has(id) || better(ids, best.get(id)) < 0)) best.set(id, ids); };

      for (let i = 0; i < mine.length; i++) {
        for (let j = i + 1; j < mine.length; j++) {
          const r = PK.fusePair(mine[i], mine[j]);
          if (r) offer(r, [mine[i], mine[j]]);
        }
      }
      const targets = PK.registrable().filter((id) => !held.has(id));
      const special = data.special;
      targets.forEach((id) => { if (special[id] && special[id].every((x) => held.has(x))) offer(id, special[id].slice()); });

      if (opts && opts.triple && mine.length >= 3) {
        let n = 0;
        for (const id of targets) {
          if (!best.has(id) && !special[id]) {
            for (const ids of PK.recipes(id, { triple: true }).triples) if (ids.every((x) => held.has(x))) offer(id, ids);
          }
          yield ++n;
        }
      }
      return [...best].map(([id, from]) => {
        const level = PK.base(id).lvl;
        return { id, from, level, tooHigh: level > save.mcLevel, unlock: unlockState(save, id) };
      }).sort((a, b) => blocked(a) - blocked(b) || a.level - b.level || a.id - b.id);
    }
    const blocked = (x) => (x.tooHigh || (x.unlock && x.unlock.open === false) ? 1 : 0);
    function ready(save, opts) {
      const search = readySearch(save, opts);
      let step;
      do { step = search.next(); } while (!step.done);
      return step.value;
    }

    // ------------------------------------------------------------- party
    function choose(list, k, from, picked, out) {
      if (picked.length === k) { out.push(picked.slice()); return out; }
      for (let i = from; i <= list.length - (k - picked.length); i++) {
        picked.push(list[i]); choose(list, k, i + 1, picked, out); picked.pop();
      }
      return out;
    }
    /** Elements a Persona record can attack with, from its skills. */
    function attacksOf(p) {
      const out = new Set();
      (p.skills || []).forEach((s) => {
        const info = data.skills[s];
        const i = info ? ELEMENT_CODES.indexOf(info[0]) : -1;
        if (i >= 0) out.add(i);
      });
      return out;
    }
    const fighters = (save) => FIGHTERS.filter((i) => save.memberPersona[i] && save.memberPersona[i].id);

    const profile = (m) => Object.assign(m, { attacks: attacksOf(m.p), cells: PK.affinities(m.p.id, m.p.skills) });
    /** Every set of up to three members that may be picked (default: all with a Persona), with their profiles. */
    function parties(save, members) {
      const allowed = fighters(save).filter((i) => !members || members.includes(i));
      const party = new Map(allowed.map((i) => [i, profile({ member: i, slot: 0, p: save.memberPersona[i] })]));
      return choose(allowed, Math.min(3, allowed.length), 0, [], []).map((picks) => ({ members: picks, team: picks.map((i) => party.get(i)) }));
    }
    /** Judges a team (profiles) against a list of shadows:
     *  score = share of shadows whose weakness the team can hit (0..100)
     *          - 50 x average share of shadows attacking a team member's weakness
     *          + 10 x average share of shadows attacking something a member guards against.
     *  Only Persona skills count; normal attacks and items do not. */
    function scorer(shadows) {
      const attackers = ELEMENT_CODES.map((e, i) => shadows.filter((s) => s.t.includes(i)).length / shadows.length);
      const counted = new Map(); // bit mask of attack elements -> number of shadows weak to one of them
      const coveredBy = (elements) => {
        let mask = 0;
        elements.forEach((i) => { mask |= 1 << i; });
        if (!counted.has(mask)) counted.set(mask, shadows.filter((s) => [...elements].some((i) => s.x[i] === 'w')).length);
        return counted.get(mask);
      };
      return (team) => {
        const elements = new Set();
        team.forEach((m) => m.attacks.forEach((i) => elements.add(i)));
        const covered = coveredBy(elements);
        let danger = 0, guard = 0;
        const risks = [];
        team.forEach((m) => {
          (m.cells || []).forEach((c, i) => {
            if (!attackers[i]) return;
            if (c.code === 'w') { danger += attackers[i]; risks.push({ member: m.member, element: i, share: attackers[i] }); }
            else if (GUARDS.includes(c.code)) guard += attackers[i];
          });
        });
        return {
          covered, total: shadows.length,
          score: 100 * covered / shadows.length - 50 * danger / team.length + 10 * guard / team.length,
          elements: [...elements].filter((i) => shadows.some((s) => s.x[i] === 'w')).sort((a, b) => a - b),
          risks: risks.sort((a, b) => b.share - a.share || a.member - b.member),
          unknown: team.filter((m) => !m.cells).map((m) => m.member),
        };
      };
    }

    /** Ranks line-ups (one protagonist Persona + up to three members) against a list of shadows, see scorer().
     *  opts.members: member indexes that may be picked. */
    function advise(save, shadows, opts) {
      const groups = parties(save, opts && opts.members);
      const seen = new Set();
      const leads = [];
      save.mcSlots.forEach((p, slot) => {
        const key = p.id + ':' + p.skills.join();
        if (p.id && !seen.has(key)) { seen.add(key); leads.push(profile({ member: 0, slot, p })); }
      });
      if (!leads.length || !shadows.length) return [];
      const judge = scorer(shadows);
      const results = [];
      for (const lead of leads) {
        for (const g of groups) results.push(Object.assign({ slot: lead.slot, members: g.members.slice() }, judge([lead].concat(g.team))));
      }
      results.sort((a, b) => b.score - a.score || b.covered - a.covered || a.slot - b.slot);
      // three different parties, so the suggestions are real alternatives
      const out = [], parts = new Set();
      for (const r of results) {
        const key = r.members.join();
        if (parts.has(key)) continue;
        parts.add(key); out.push(r);
        if (out.length === 3) break;
      }
      return out;
    }

    // ------------------------------------------------------------- skill cards
    const cardSection = cat.sections.find((s) => s.name === 'Skill Cards').items.filter((x) => x.name && x.name !== 'Blank');
    const skillByName = new Map();
    cat.skills.forEach((s) => { if (s.id && !skillByName.has(s.name)) skillByName.set(s.name, s.id); });
    const personaByName = new Map();
    PK.registrable().forEach((id) => personaByName.set(String(db.personae[id]).toLowerCase(), id));

    /** One row per skill card item: {item, name, skill, count, source, sourceId, haveSource}.
     *  info = skill-info.js, whose `k` names the Persona a card comes from. */
    function cards(save, info) {
      const held = holdings(save);
      return cardSection.map((c) => {
        const skill = skillByName.get(c.name) || 0;
        const source = (skill && info[skill] && info[skill].k) || '';
        const key = source.toLowerCase();
        const sourceId = personaByName.get(SPELLING[key] || key) || 0;
        return { item: c.id, name: c.name, skill, count: save.inventory[c.id] || 0, source: sourceId ? String(db.personae[sourceId]) : source, sourceId, haveSource: held.has(sourceId) };
      });
    }

    return { unlockState, locks, holdings, ready, readySearch, advise, parties, profile, scorer, fighters, cards };
  }

  return { create, LINKS, FIGHTERS };
});
