/*
 * P4G Save Tool - Social Link schedule: who can be met on a given weekday, and what the next rank asks for.
 * Read-only. Runs unchanged in the Android WebView and in Node (see /tests).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.P4GSchedule = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_RANK = 10;
  // a club is a one-time choice: starting one of a pair closes the other
  const RIVALS = {
    'strength-basketball': 'strength-soccer', 'strength-soccer': 'strength-basketball',
    'sun-drama': 'sun-band', 'sun-band': 'sun-drama',
  };
  const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
  const TIMES = ['day', 'night'];

  /** data = slink-data.js, personas = persona-data.js "personas", db = db.js, cat = P4G.buildCatalog(db),
   *  arcanaIds = P4GGuide.LINKS (arcana name used by the Persona data -> Social Link ids) */
  function create(data, personas, db, cat, arcanaIds) {
    const keys = Object.keys(data.links);
    const raceOf = (entry) => Object.keys(arcanaIds).find((a) => arcanaIds[a].includes(entry.ids[0])) || '';
    const personaByName = new Map();
    Object.keys(personas).forEach((id) => {
      const name = String(db.personae[id]).toLowerCase();
      if (!personaByName.has(name)) personaByName.set(name, Number(id));
    });
    const skillByName = new Map();
    cat.skills.forEach((s) => { if (s.id && !skillByName.has(s.name.toLowerCase())) skillByName.set(s.name.toLowerCase(), s.id); });

    const recordOf = (save, entry) => save.socialLinks.find((l) => entry.ids.includes(l.id)) || null;

    /** Where one Social Link stands in this save. */
    function status(save, key) {
      const entry = data.links[key];
      const record = recordOf(save, entry);
      const level = record ? record.level : 0;
      const race = raceOf(entry);
      const rival = RIVALS[key];
      return {
        key, entry, level, race,
        started: !!record,
        romance: !!record && data.romance.includes(record.id),
        next: level >= MAX_RANK ? 0 : level + 1,
        blockedBy: !record && rival && recordOf(save, data.links[rival]) ? rival : null,
        // Social Link points come faster with a Persona of the same arcana among the protagonist's
        matching: save.mcSlots.filter((p) => p.id && personas[p.id] && personas[p.id].r === race).map((p) => p.id),
      };
    }

    /** [[time, weekdays]] for the next rank, or null when the story moves it. Weekday 0 = Monday. */
    function slots(entry, next) {
      if (entry.story) return null;
      if (entry.byRank) return entry.byRank[next] ? [[entry.byRank[next], EVERY_DAY]] : null;
      return entry.when;
    }

    /** Groups every Social Link for a weekday (0 = Monday) and a time ('day' | 'night'):
     *  now    - started and on the schedule
     *  fresh  - on the schedule but not started in this save
     *  rain   - not on the schedule, but the source mentions rainy days
     *  other  - another day or time
     *  story  - ranks up by itself
     *  done   - rank 10
     *  closed - the rival club was chosen */
    function today(save, when) {
      const out = { now: [], fresh: [], rain: [], other: [], story: [], done: [], closed: [] };
      keys.forEach((key) => {
        const s = status(save, key);
        if (!s.next) { out.done.push(s); return; }
        if (s.blockedBy) { out.closed.push(s); return; }
        s.slots = slots(s.entry, s.next);
        if (!s.slots) { out.story.push(s); return; }
        const fits = s.slots.some(([time, days]) => time === when.time && days.includes(when.day));
        const group = fits ? (s.started ? 'now' : 'fresh') : s.entry.rain ? 'rain' : 'other';
        out[group].push(s);
      });
      // the ones closest to their last rank first
      ['now', 'rain', 'other', 'story'].forEach((g) => out[g].sort((a, b) => b.level - a.level));
      return out;
    }

    /** What reaching `rank` involves: [{req, gets, route, choices}]. A romance record leaves out the friendship
     *  route; every other route is returned, labelled. */
    function lesson(key, rank, romance) {
      const wanted = (route) => !(romance && route === 'friendship');
      return data.links[key].ranks.filter((r) => r.n === rank && wanted(r.route)).map((r) => ({
        req: r.req || '', gets: r.gets || [], route: r.route || '',
        choices: (r.c || []).filter((c) => wanted(c.route)).map((c) => ({
          prompt: c.q, route: c.route || '',
          answers: c.a.filter((a) => wanted(a[2]))
            .map(([text, points, flag, effect]) => ({ text, points, route: flag || '', effect: effect || '' }))
            .sort((a, b) => (a.effect ? 1 : 0) - (b.effect ? 1 : 0) || b.points - a.points),
        })).filter((c) => c.answers.length),
      }));
    }

    /** Margaret asks for "Bring <Persona> with <skill>." Returns null for other requirements, else
     *  {persona, skill, state: 'ready' | 'skill' (Persona without the skill) | 'missing'}. */
    function request(save, req) {
      const m = /^Bring (.+) with (.+)\.$/.exec(req || '');
      if (!m) return null;
      const persona = personaByName.get(m[1].toLowerCase()) || 0;
      const skill = skillByName.get(m[2].toLowerCase()) || 0;
      if (!persona || !skill) return null;
      const mine = save.mcSlots.filter((p) => p.id === persona);
      const state = mine.some((p) => p.skills.includes(skill)) ? 'ready' : mine.length ? 'skill' : 'missing';
      return { persona, skill, state };
    }

    return { keys, status, slots, today, lesson, request };
  }

  return { create, RIVALS, TIMES, MAX_RANK };
});
