/*
 * P4G Save Tool - Time Machine: compares an older copy of a save with the open one part by part, and takes
 * chosen parts back. Runs unchanged in the Android WebView and in Node (see /tests).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.P4GTime = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SPECIAL_ITEM = 1792; // not a counted item (the editor never shows or changes it)
  // every field of a parsed save belongs to exactly one part
  const PARTS = {
    money: ['yen'], hero: ['mcLevel', 'mcXp'], stats: ['socialStats'], links: ['socialLinks'],
    slots: ['mcSlots'], members: ['memberPersona'], comp: ['compendium'], party: ['party'],
    equip: ['equip'], items: ['inventory'], date: ['day', 'dayPhase', 'nextDay', 'nextDayPhase'], name: ['firstname', 'surname'],
  };
  const KEYS = Object.keys(PARTS);
  const copy = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
  const view = (save, field) => JSON.stringify(field === 'inventory' ? save.inventory.map((c, id) => (id === SPECIAL_ITEM ? 0 : c)) : save[field]);

  /** The parts in which the two saves differ. */
  const changed = (current, past) => KEYS.filter((k) => PARTS[k].some((f) => view(current, f) !== view(past, f)));

  /** Copies the chosen parts of `past` into `target` (changed in place and returned). */
  function apply(target, past, keys) {
    keys.forEach((k) => (PARTS[k] || []).forEach((f) => {
      const value = copy(past[f]);
      if (f === 'inventory' && value.length > SPECIAL_ITEM) value[SPECIAL_ITEM] = target.inventory[SPECIAL_ITEM];
      target[f] = value;
    }));
    return target;
  }

  /** Compendium entries that taking `past` would add, remove or change, as Persona ids. */
  function compendium(current, past) {
    const now = new Map(current.compendium.map((p) => [p.id, JSON.stringify(p)]));
    const then = new Map(past.compendium.map((p) => [p.id, JSON.stringify(p)]));
    const ids = (map, keep) => [...map.keys()].filter(keep).sort((a, b) => a - b);
    return {
      added: ids(then, (id) => !now.has(id)),
      removed: ids(now, (id) => !then.has(id)),
      changed: ids(then, (id) => now.has(id) && now.get(id) !== then.get(id)),
    };
  }

  return { PARTS, KEYS, changed, apply, compendium };
});
