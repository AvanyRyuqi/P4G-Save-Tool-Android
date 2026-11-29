/*
 * P4G Save Tool - Team Brain: for one dungeon, the best protagonist Persona and party at three levels of
 * effort: with what is in the slots, after summoning from the Compendium, or after one fusion (with the
 * skills to inherit). Nothing here writes to the save. Runs unchanged in the Android WebView and in Node.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.P4GBrain = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const KINDS = ['slot', 'comp', 'fuse'];
  const RECIPES = 10; // recipes looked at per fusion result, after merging the ones that offer the same

  /** data = persona-data.js, PK = P4GPersona, PL = P4GPlanner, slotsFor = P4GPlanner.slotsFor, GUIDE = P4GGuide */
  function create(data, PK, PL, slotsFor, GUIDE) {
    const filled = (skills) => skills.filter((s) => s && data.skills[s]);

    /** The Persona records a fusion may use: what is in the slots, then Compendium entries not in a slot. */
    function ingredients(save) {
      const held = new Map();
      save.mcSlots.forEach((p, slot) => { if (p.id && PK.canFuse(p.id) && !held.has(p.id)) held.set(p.id, { p, src: 'slot', slot }); });
      save.compendium.forEach((p) => { if (p.id && PK.canFuse(p.id) && !held.has(p.id)) held.set(p.id, { p, src: 'comp' }); });
      return held;
    }

    /** What a fusion of these records could take over: only skills that matter in a fight against the
     *  elements (one attack per new element, and passives that change what the result resists). */
    function offer(id, records) {
      const innate = filled(PK.defaults(id).skills);
      const known = records.map((r) => [...new Set(filled(r.p.skills))]);
      const all = [...new Set([].concat(...known))];
      const pool = all.filter((s) => !innate.includes(s) && PL.canInherit(id, s));
      const distinct = Math.max(all.length, ...known.map((k) => k.length));
      const slots = Math.max(0, Math.min(slotsFor(distinct), pool.length, 8 - innate.length));
      const plain = PK.affinities(id, innate);
      const elements = new Set(GUIDE.profile({ p: { id, skills: innate } }).attacks);
      const useful = [], taken = new Map(); // element -> skill
      pool.slice().sort((a, b) => a - b).forEach((s) => {
        const attack = [...GUIDE.profile({ p: { id, skills: [s] } }).attacks][0];
        if (attack != null) {
          if (!elements.has(attack) && !taken.has(attack)) { taken.set(attack, s); useful.push(s); }
        } else {
          const cells = PK.affinities(id, innate.concat(s));
          if (plain && cells && cells.some((c, i) => c.code !== plain[i].code)) useful.push(s);
        }
      });
      // two offers are as good as each other when they reach the same elements and passives
      const sign = slots + ':' + [...taken.keys()].sort().join('') + ':' + useful.filter((s) => ![...taken.values()].includes(s)).join(',');
      return { id, innate, useful: slots ? useful : [], slots, from: records, sign };
    }

    /** One Persona per way of getting it: {slot: [...], comp: [...], fuse: [...]}. */
    function candidates(save) {
      const out = { slot: [], comp: [], fuse: [] };
      const inSlots = new Set(), seen = new Set();
      save.mcSlots.forEach((p, slot) => {
        if (!p.id) return;
        inSlots.add(p.id);
        const key = p.id + ':' + p.skills.join();
        if (!seen.has(key)) { seen.add(key); out.slot.push({ kind: 'slot', slot, p }); }
      });
      save.compendium.forEach((p) => { if (p.id && !inSlots.has(p.id)) out.comp.push({ kind: 'comp', p }); });

      const held = ingredients(save);
      const ids = [...held.keys()].sort((a, b) => a - b);
      const results = new Map(); // result -> offers by signature
      // fewer Compendium summons first, then lower ingredient levels
      const cost = (o) => o.from.filter((r) => r.src !== 'slot').length * 1000 + o.from.reduce((n, r) => n + PK.base(r.p.id).lvl, 0);
      const add = (id, records) => {
        if (held.has(id) || PK.base(id).lvl > save.mcLevel) return;
        const lock = GUIDE.unlockState(save, id);
        if (lock && lock.open === false) return;
        const o = offer(id, records);
        if (!results.has(id)) results.set(id, new Map());
        const same = results.get(id).get(o.sign);
        if (!same || cost(o) < cost(same)) results.get(id).set(o.sign, o);
      };
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const id = PK.fusePair(ids[i], ids[j]);
          if (id) add(id, [held.get(ids[i]), held.get(ids[j])]);
        }
      }
      Object.keys(data.special).map(Number).forEach((id) => {
        if (PK.canFuse(id) && data.special[id].every((x) => held.has(x))) add(id, data.special[id].map((x) => held.get(x)));
      });
      [...results.keys()].sort((a, b) => a - b).forEach((id) => {
        [...results.get(id).values()]
          .sort((a, b) => b.slots - a.slots || b.useful.length - a.useful.length || cost(a) - cost(b))
          .slice(0, RECIPES)
          .forEach((o) => {
            const d = PK.defaults(id);
            out.fuse.push({ kind: 'fuse', p: { id, level: d.level, skills: o.innate }, offer: o, cost: cost(o) });
          });
      });
      return out;
    }

    /** The best team around one candidate. A fused Persona takes, one at a time, the skill that helps most. */
    function best(candidate, groups, judge) {
      let top = null;
      const profiles = new Map();
      const lead = (inherit) => {
        const key = inherit.join();
        if (!profiles.has(key)) profiles.set(key, GUIDE.profile({ member: 0, p: { id: candidate.p.id, skills: candidate.p.skills.concat(inherit) } }));
        return profiles.get(key);
      };
      for (const g of groups) {
        let inherit = [];
        let result = judge([lead(inherit)].concat(g.team));
        const offered = candidate.offer;
        while (offered && inherit.length < offered.slots) {
          let pick = null;
          for (const s of offered.useful) {
            if (inherit.includes(s)) continue;
            const next = judge([lead(inherit.concat(s))].concat(g.team));
            if (next.score > (pick ? pick.result.score : result.score) + 1e-9) pick = { s, result: next };
          }
          if (!pick) break;
          inherit = inherit.concat(pick.s); result = pick.result;
        }
        if (!top || result.score > top.score + 1e-9 || (result.score > top.score - 1e-9 && inherit.length < top.inherit.length)) {
          top = Object.assign({ inherit, members: g.members.slice() }, result);
        }
      }
      return top && Object.assign({ candidate }, top);
    }

    /** A generator, as there can be many fusions to try: yields the number of candidates judged and returns
     *  {plans: [plan], tried}. `plans` goes from least to most effort and only lists a step that scores
     *  higher than the ones before it. A plan is {kind, candidate, members, inherit, score, covered, total,
     *  elements, risks, unknown, missed: [shadow]}. */
    function* search(save, shadows, opts) {
      const empty = { plans: [], tried: 0 };
      if (!shadows.length) return empty;
      const groups = GUIDE.parties(save, opts && opts.members);
      const judge = GUIDE.scorer(shadows);
      const all = candidates(save);
      const plans = [];
      let tried = 0;
      for (const kind of KINDS) {
        let top = null;
        for (const c of all[kind]) {
          const r = best(c, groups, judge);
          // equal scores: the one that needs less is kept
          if (r && (!top || r.score > top.score + 1e-9 || (r.score > top.score - 1e-9 && (c.cost || 0) < (top.candidate.cost || 0)))) top = r;
          yield ++tried;
        }
        const last = plans[plans.length - 1];
        if (top && (!last || top.score > last.score + 1e-9)) {
          const team = new Set(top.elements);
          plans.push(Object.assign({ kind, missed: shadows.filter((s) => ![...team].some((i) => s.x[i] === 'w')) }, top));
        }
      }
      return { plans, tried };
    }
    function plan(save, shadows, opts) {
      const run = search(save, shadows, opts);
      let step;
      do { step = run.next(); } while (!step.done);
      return step.value;
    }

    return { candidates, search, plan };
  }

  return { create, KINDS };
});
