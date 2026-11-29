/*
 * P4G Save Tool - Persona encyclopedia: filtering the Persona data and the geometry of the stat chart.
 * Runs unchanged in the Android WebView and in Node (see /tests).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.P4GDex = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // resistance codes that mean the Persona takes less than normal damage
  const GUARDS = 'snrd';
  const ELEMENT_CODES = ['phy', 'fir', 'ice', 'ele', 'win', 'lig', 'dar', 'alm'];

  /** data = persona-data.js, db = db.js */
  function create(data, db) {
    // every Persona with data; the second Magatsu-Izanagi id is the same Persona
    const ids = Object.keys(data.personas).map(Number).filter((id) => !data.personas[id].a);
    const arcanaList = data.chart.races.concat('World');
    const order = (id) => { const i = arcanaList.indexOf(data.personas[id].r); return i < 0 ? arcanaList.length : i; };
    // evolved party Personas come without level, stats or skills
    const level = (id) => (data.personas[id].l == null ? Infinity : data.personas[id].l);

    /** Level at which the Persona has the skill: 0 = from the start, null = never. */
    function learns(id, sid) {
      const k = (data.personas[id].k || []).find((x) => x[0] === sid && x[1] < 100);
      return k ? k[1] : null;
    }

    /** All filters are optional: query (name words), arcana, guard (element index it resists or better),
     *  skill (id it learns), only (Set of ids), sort ('arcana' | 'level' | 'name'). */
    function list(f) {
      const q = f || {};
      const words = String(q.query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
      const name = (id) => String(db.personae[id]);
      const hit = ids.filter((id) => {
        const d = data.personas[id];
        return (!q.arcana || d.r === q.arcana)
          && (q.guard == null || GUARDS.includes(d.x[q.guard]))
          && (!q.skill || learns(id, q.skill) != null)
          && (!q.only || q.only.has(id))
          && words.every((w) => name(id).toLowerCase().includes(w));
      });
      const byName = (a, b) => name(a).localeCompare(name(b));
      const by = {
        name: byName,
        level: (a, b) => (level(a) === level(b) ? byName(a, b) : level(a) - level(b)),
        arcana: (a, b) => order(a) - order(b) || (level(a) === level(b) ? byName(a, b) : level(a) - level(b)),
      };
      if (q.skill && q.sort === 'learned') return hit.sort((a, b) => learns(a, q.skill) - learns(b, q.skill) || by.level(a, b));
      return hit.sort(by[q.sort] || by.arcana);
    }

    /** Learned skills in the order they arrive: [{skill, level}]. Special unlock codes are left out. */
    function skills(id) {
      return (data.personas[id].k || []).filter((k) => k[1] < 100).map(([skill, lv]) => ({ skill, level: lv }));
    }

    /** Elements whose attack skills can never be passed on to this Persona, or null if it cannot be fused. */
    function forbidden(id) {
      const d = data.personas[id];
      if (!d || !d.i) return null;
      return ELEMENT_CODES.concat('ail', 'rec', 'sup').filter((e) => !data.inherit[d.i].includes(e));
    }

    return { ids, list, learns, skills, forbidden, arcana: arcanaList.filter((a) => ids.some((id) => data.personas[id].r === a)) };
  }

  // ----------------------------------------------------------------- chart
  /** A round upper end for the chart: at least 20, in steps of 10. */
  const scaleFor = (values) => Math.max(20, Math.ceil(Math.max(0, ...values) / 10) * 10);
  /** Corner `i` of a regular polygon with `n` corners at `radius`, starting at the top. */
  function point(i, n, radius, cx, cy) {
    const a = -Math.PI / 2 + i * 2 * Math.PI / n;
    return [Math.round((cx + radius * Math.cos(a)) * 10) / 10, Math.round((cy + radius * Math.sin(a)) * 10) / 10];
  }
  /** SVG "points" attribute of the shape described by the values on a 0..max scale. */
  function polygon(values, max, radius, cx, cy) {
    return values.map((v, i) => point(i, values.length, radius * Math.max(0, Math.min(1, v / max)), cx, cy).join()).join(' ');
  }

  return { create, scaleFor, point, polygon };
});
