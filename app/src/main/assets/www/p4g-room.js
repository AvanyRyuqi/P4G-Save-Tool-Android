/*
 * P4G Save Tool - logic of the Fusion Room (two Personas in, the result and what it can inherit) and of the
 * fusion tree drawn from a planner route. Runs unchanged in the Android WebView and in Node (see /tests).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.P4GRoom = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** data = persona-data.js, PK = P4GPersona instance, PL = P4GPlanner instance, slotsFor = P4GPlanner.slotsFor */
  function create(data, PK, PL, slotsFor) {
    /** What fusing the two Persona records gives, or null.
     *  {id, innate: [skill], pool: [skill], slots, distinct}: `pool` are the skills of the two that the result
     *  could receive, `slots` how many of them it takes. */
    function fuse(a, b) {
      if (!a || !b || !PK.canFuse(a.id) || !PK.canFuse(b.id)) return null;
      const id = PK.fusePair(a.id, b.id);
      if (!id) return null;
      const innate = (PK.defaults(id).skills || []).filter(Boolean);
      const known = [a, b].map((p) => [...new Set(p.skills.filter((s) => s && data.skills[s]))]);
      const all = [...new Set(known[0].concat(known[1]))];
      const pool = all.filter((s) => !innate.includes(s) && PL.canInherit(id, s));
      const distinct = Math.max(all.length, known[0].length, known[1].length);
      return { id, innate, pool, distinct, slots: Math.min(slotsFor(distinct), pool.length, 8 - innate.length) };
    }

    /** Every fusion `first` can take part in with the records in `others`: [{partner, id}], by result level. */
    function partners(first, others) {
      if (!first || !PK.canFuse(first.id)) return [];
      return others.map((partner) => ({ partner, id: PK.canFuse(partner.id) ? PK.fusePair(first.id, partner.id) : null }))
        .filter((x) => x.id)
        .sort((x, y) => PK.base(x.id).lvl - PK.base(y.id).lvl || x.id - y.id);
    }

    return { fuse, partners };
  }

  // ----------------------------------------------------------------- tree of a planner route
  /** Nests the planner's step list: the last step is the root, `children` are what it is made from. */
  function tree(steps) {
    const node = (i) => {
      const s = steps[i];
      const from = s.type === 'fuse' ? s.from : s.type === 'level' ? [s.from] : [];
      return { index: i, step: s, children: from.map(node) };
    };
    return steps.length ? node(steps.length - 1) : null;
  }
  /** Indexes of a step and everything it is made from. */
  function below(steps, index) {
    const s = steps[index];
    const from = s.type === 'fuse' ? s.from : s.type === 'level' ? [s.from] : [];
    return from.reduce((all, i) => all.concat(below(steps, i)), [index]);
  }
  /** Ticking a step ticks what it needs; unticking it also unticks what was built from it. */
  function toggle(steps, done, index) {
    const next = new Set(done);
    if (!next.has(index)) {
      below(steps, index).forEach((i) => next.add(i));
    } else {
      steps.forEach((s, i) => { if (below(steps, i).includes(index)) next.delete(i); });
    }
    return next;
  }
  /** Text that changes whenever the route does, so saved ticks never land on another route. */
  const signature = (steps) => steps.map((s) => [s.type, s.id, s.level, s.has.join('.'), s.from == null ? '' : [].concat(s.from).join('.')].join(':')).join('|');

  return { create, tree, below, toggle, signature };
});
