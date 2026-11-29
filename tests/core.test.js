'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const P4G = require('../app/src/main/assets/www/p4g-core.js');
const db = JSON.parse(fs.readFileSync(path.join(__dirname, 'db.json'), 'utf8'));
const { OFF, _internal: I } = P4G;

function rnd(n, seed) { let x = seed >>> 0; const b = new Uint8Array(n); for (let i = 0; i < n; i++) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; b[i] = x >>> 24; } return b; }
function fakeSave() {
  const b = new Uint8Array(30000);
  const dv = new DataView(b.buffer);
  I.writePString(b, OFF.pSurname, 'Narukami'); I.writePString(b, OFF.pFirstname, 'Yu');
  dv.setUint32(OFF.yen, 123456, true);
  b[92] = 2; b[94] = 3; b[96] = 8;
  b[OFF.inventory + 5] = 7; b[OFF.inventory + 1300] = 99;
  I.writePersona(b, OFF.mcPersonas, { exists: true, unknown0: 0, id: 1, level: 50, totalxp: 777777, skills: [1, 2, 3, 4, 5, 6, 7, 8], st: 10, ma: 20, de: 30, ag: 40, lu: 50 });
  I.writePersona(b, OFF.memberBlock + 132 + 8, { exists: true, unknown0: 0, id: 9, level: 22, totalxp: 1000, skills: [9, 0, 0, 0, 0, 0, 0, 0], st: 1, ma: 2, de: 3, ag: 4, lu: 5 });
  dv.setUint16(OFF.mcEquip, 3, true); dv.setUint16(OFF.memberBlock + 132 * 4 + 2, 260, true);
  b[OFF.mcLevel] = 42; dv.setUint32(OFF.mcXp, 99999, true);
  [20, 100, 5, 90, 60].forEach((v, i) => dv.setUint16(OFF.socialStats + i * 2, v, true));
  b[OFF.day] = 10; b[OFF.dayPhase] = 2; b[OFF.nextDay] = 11; b[OFF.nextDayPhase] = 3;
  [[7, 4, 33, 1], [11, 2, 10, 0]].forEach(([id, lv, pr, fl], i) => { const p = OFF.socialLinks + i * 16; b[p] = id; b[p + 2] = lv; b[p + 4] = pr; b[p + 12] = fl; });
  I.writePersona(b, OFF.compendium + 48 * 0, { exists: true, unknown0: 0, id: 1, level: 5, totalxp: 10, skills: [0, 0, 0, 0, 0, 0, 0, 0], st: 1, ma: 1, de: 1, ag: 1, lu: 1 });
  I.writePersona(b, OFF.compendium + 48 * 99, { exists: true, unknown0: 0, id: 100, level: 60, totalxp: 5, skills: [0, 0, 0, 0, 0, 0, 0, 0], st: 9, ma: 9, de: 9, ag: 9, lu: 9 });
  return P4G.serialize(P4G.parse(b), b); // canonical form (also fills the Japanese-style name copy)
}

test('parse reads documented offsets', () => {
  const s = P4G.parse(fakeSave());
  assert.strictEqual(s.surname, 'Narukami'); assert.strictEqual(s.firstname, 'Yu');
  assert.strictEqual(s.yen, 123456); assert.deepStrictEqual(s.party, [2, 3, 8]);
  assert.strictEqual(s.inventory[5], 7); assert.strictEqual(s.inventory[1300], 99);
  assert.strictEqual(s.mcSlots[0].id, 1); assert.strictEqual(s.mcSlots[0].level, 50);
  assert.strictEqual(s.mcSlots[0].totalxp, 777777); assert.deepStrictEqual(s.mcSlots[0].skills, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepStrictEqual([s.mcSlots[0].st, s.mcSlots[0].lu], [10, 50]);
  assert.strictEqual(s.memberPersona[2].id, 9); assert.strictEqual(s.memberPersona[2].level, 22);
  assert.strictEqual(s.equip.weapon[0], 3); assert.strictEqual(s.equip.armor[5], 260);
  assert.strictEqual(s.mcLevel, 42); assert.strictEqual(s.mcXp, 99999);
  assert.deepStrictEqual(s.socialStats, [20, 100, 5, 90, 60]);
  assert.deepStrictEqual([s.day, s.dayPhase, s.nextDay, s.nextDayPhase], [10, 2, 11, 3]);
  assert.deepStrictEqual(s.socialLinks, [{ id: 7, level: 4, progress: 33, flag: 1 }, { id: 11, level: 2, progress: 10, flag: 0 }]);
  assert.deepStrictEqual(s.compendium.map((p) => p.id), [1, 100]);
});

test('serialize(parse(x)) is stable and only touches known regions', () => {
  const orig = fakeSave();
  const out = P4G.serialize(P4G.parse(orig), orig);
  assert.strictEqual(out.length, orig.length);
  assert.deepStrictEqual(Buffer.from(out), Buffer.from(orig));
  // random garbage in unknown areas must survive
  const noisy = rnd(30000, 1); noisy.set(orig.subarray(0, 100), 0);
  const base = P4G.serialize(P4G.parse(fakeSave()), noisy);
  const again = P4G.serialize(P4G.parse(base), base);
  assert.deepStrictEqual(Buffer.from(again), Buffer.from(base));
});

test('edits land in the right place and nothing else changes', () => {
  const orig = fakeSave();
  const s = P4G.parse(orig);
  s.yen = 999999; s.mcSlots[3] = P4G.newPersona(20); s.inventory[44] = 3; s.firstname = 'Rei';
  s.socialLinks.push({ id: 20, level: 1, progress: 0, flag: 0 });
  s.compendium.push(P4G.newPersona(249));
  s.equip.armor[5] = 261;
  const out = P4G.serialize(s, orig);
  const s2 = P4G.parse(out);
  assert.strictEqual(s2.yen, 999999); assert.strictEqual(s2.mcSlots[3].id, 20);
  assert.strictEqual(s2.inventory[44], 3); assert.strictEqual(s2.firstname, 'Rei');
  assert.strictEqual(s2.socialLinks.length, 3); assert.strictEqual(s2.compendium.at(-1).id, 249);
  assert.strictEqual(s2.equip.armor[5], 261);
  const diffs = []; for (let i = 0; i < orig.length; i++) if (orig[i] !== out[i]) diffs.push(i);
  const inRange = (i) => [[16, 52], [88, 92], [118, 136], [OFF.inventory, OFF.inventory + 2559], [OFF.mcPersonas, OFF.mcPersonas + 48 * 12],
    [OFF.memberBlock, OFF.memberBlock + 132 * 7], [OFF.socialLinks, OFF.socialLinks + 368], [OFF.compendium, OFF.compendium + 11937]].some(([a, c]) => i >= a && i < c);
  assert.ok(diffs.every(inRange), 'unexpected diff at ' + diffs.filter((i) => !inRange(i)));
});

test('strings', () => {
  const b = new Uint8Array(64);
  for (const n of ['Yu', 'Narukami', 'ABC xyz!?', 'Zz09']) {
    I.writePString(b, 0, n);
    assert.strictEqual(I.readPString(b, 0), n.replace(/ /g, ''), n); // space (0x20) is < '!' => dropped, same as original
  }
  I.writeJString(b, 20, 'Yu'); assert.strictEqual(b[21], 'Y'.charCodeAt(0) + 0x60); assert.strictEqual(b[20], 0x80); assert.strictEqual(b[24], 0);
});

test('social stat thresholds match original', () => {
  const orig = { 0: [15, 16, 39, 40, 79, 80, 139, 140], 1: [29, 30, 79, 80, 149, 150, 239, 240], 4: [12, 13, 32, 33, 52, 53, 84, 85] };
  orig[2] = orig[3] = orig[0];
  for (const st of [0, 1, 2, 3, 4]) {
    const t = orig[st];
    [[0, 1], [t[0], 1], [t[1], 2], [t[2], 2], [t[3], 3], [t[4], 3], [t[5], 4], [t[6], 4], [t[7], 5], [1000, 5]].forEach(([pts, lv]) => assert.strictEqual(P4G.pointsToLevel(st, pts), lv));
    [t[0], t[1], t[3], t[5], t[7]].forEach((pts, i) => assert.strictEqual(P4G.levelToPoints(st, i + 1), pts));
  }
});

test('xp formula', () => {
  assert.strictEqual(P4G.xpForLevel(1), 0);        // (1+4+53-58)/10
  assert.strictEqual(P4G.xpForLevel(99), Math.trunc((99 ** 4 + 4 * 99 ** 3 + 53 * 99 ** 2 - 58 * 99) / 10));
});

test('catalog is consistent with database', () => {
  const c = P4G.buildCatalog(db);
  assert.strictEqual(c.skills.length, 255 + 42 + 46 + 13 + 151);
  assert.strictEqual(c.personae.length, 1 + 42 + 8 + 127 + 32 + 26);
  assert.strictEqual(c.sections.length, 15);
  assert.ok(c.sections.every((s) => s.items.every((i) => typeof i.name === 'string' && i.id >= 0 && i.id < 2560)));
  assert.ok(c.skills.every((s) => typeof s.name === 'string') && c.personae.every((s) => typeof s.name === 'string'));
  assert.strictEqual(c.weaponsByMember[4], undefined);
  assert.strictEqual(c.socialLinkIDs.length, 35);
  assert.strictEqual(c.socialLinkIDs[3].arcana, 'Lovers');
});

test('rejects tiny files', () => assert.throws(() => P4G.parse(new Uint8Array(100))));

test('md5 matches node crypto (various lengths)', () => {
  const crypto = require('crypto');
  for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000, 217937]) {
    const d = rnd(n, n + 7);
    assert.strictEqual(Buffer.from(P4G.md5(d)).toString('hex'), crypto.createHash('md5').update(d).digest('hex'), 'len ' + n);
  }
});

test('patchBinslot updates md5 and Lv text only', () => {
  const crypto = require('crypto');
  const bin = fakeSave(); bin[OFF.mcLevel] = 57;
  const slot = new Uint8Array(884);
  slot.set(Buffer.from('SAVE0001')); slot.set(rnd(16, 4), 24);
  slot.set(Buffer.from('Yu Narukami Lv:1'), 44); slot.set(Buffer.from('04/10:Noche:RESERVE'), 108);
  const out = P4G.patchBinslot(slot, bin);
  assert.strictEqual(Buffer.from(out.subarray(24, 40)).toString('hex'), crypto.createHash('md5').update(bin).digest('hex'));
  assert.strictEqual(Buffer.from(out.subarray(44, 70)).toString().replace(/\0+$/, ''), 'Yu Narukami Lv:57');
  assert.deepStrictEqual(Buffer.from(out.subarray(108)), Buffer.from(slot.subarray(108)));
  // second MD5 over the slot data (offset 8) must follow the changed title
  const tail = Buffer.concat([Buffer.from(out.subarray(0x28)), Buffer.from('P4GOLDEN')]);
  assert.strictEqual(Buffer.from(out.subarray(8, 24)).toString('hex'), crypto.createHash('md5').update(tail).digest('hex'));
  assert.throws(() => P4G.patchBinslot(new Uint8Array(100), bin));
  assert.ok(P4G.verifySlot(out, bin));
  const bad = new Uint8Array(out); bad[30] ^= 1;
  assert.ok(!P4G.verifySlot(bad, bin));
  const bin2 = new Uint8Array(bin); bin2[5] ^= 1;
  assert.ok(!P4G.verifySlot(out, bin2));
});

test('i18n: both languages have identical keys/placeholders and app.js only uses existing keys', () => {
  const win = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../app/src/main/assets/www/i18n.js'), 'utf8'))(win);
  const { id, en } = win.P4G_I18N;
  assert.deepStrictEqual(Object.keys(id).sort(), Object.keys(en).sort());
  const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const k of Object.keys(id)) assert.strictEqual(ph(id[k]), ph(en[k]), 'placeholders differ: ' + k);
  const ui = ['app.js', 'screens.js', 'guides.js', 'home.js', 'pages.js', 'room.js', 'time.js'].map((f) => fs.readFileSync(path.join(__dirname, '../app/src/main/assets/www', f), 'utf8')).join('\n');
  const used = new Set([...ui.matchAll(/\bt\('([a-z_0-9]+)'[,)]/g)].map((m) => m[1]));
  ['tab_home', 'tab_team', 'tab_persona', 'tab_inv', 'tab_world', 'tab_comp'].forEach((k) => used.add(k)); // used via TABS
  for (const k of used) assert.ok(k in en, 'missing i18n key: ' + k);
  // error codes thrown by the core / sent by Kotlin need an err_* text
  for (const c of ['too_small', 'not_binslot', 'open_fail', 'save_fail', 'slot_save_fail', 'slot_not_saved', 'invalid_data', 'perm_denied', 'scan_fail']) assert.ok(('err_' + c) in en, c);
});

test('i18n: no key is written twice in one language', () => {
  const src = fs.readFileSync(path.join(__dirname, '../app/src/main/assets/www/i18n.js'), 'utf8');
  const parts = src.split(/\n  en: \{/);
  assert.strictEqual(parts.length, 2);
  const win = {}; new Function('window', src)(win);
  parts.forEach((part, i) => {
    const bare = part.replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, '""'); // so that text inside strings is not read as keys
    const keys = [...bare.matchAll(/(?:^\s*|,\s*)([A-Za-z_]\w*)\s*:/gm)].map((m) => m[1]).filter((k) => k !== 'id' && k !== 'en');
    assert.deepStrictEqual(keys.filter((k, n) => keys.indexOf(k) !== n), [], 'language ' + i);
    assert.ok(keys.length >= Object.keys(win.P4G_I18N[i ? 'en' : 'id']).length, 'keys read: ' + keys.length);
  });
});

test('validate: flags risky values and is quiet for sane saves', () => {
  const s = P4G.parse(fakeSave());
  assert.deepStrictEqual(P4G.validate(s), []);
  s.mcLevel = 150; s.yen = 99999999; s.inventory[5] = 200; s.mcSlots[0].level = 120; s.party = [2, 2, 3]; s.firstname = ''; s.surname = '';
  const codes = P4G.validate(s).map((w) => w.code);
  for (const c of ['mc_level_over_99', 'yen_over_max', 'item_over_99', 'persona_level_over_99', 'party_duplicate', 'name_empty']) assert.ok(codes.includes(c), c);
});

test('doctor: finds corrupted data and fixes it completely', () => {
  const s = P4G.parse(fakeSave());
  const cat = P4G.buildCatalog(db);
  s.mcSlots[1].exists = true; s.mcSlots[1].id = 0;
  s.mcSlots[0].skills[2] = 60000; s.mcSlots[0].level = 0;
  s.socialLinks.push({ id: s.socialLinks[0].id, level: 40, progress: 0, flag: 0 });
  s.party = [2, 2, 3]; s.yen = 2e9; s.inventory[2000] = 250; s.firstname = ''; s.surname = '';
  const codes = P4G.diagnose(s, db, cat).map((x) => x.code);
  for (const c of ['dr_persona_flag', 'dr_skill_unknown', 'dr_level0', 'dr_link_dup', 'dr_party_dup', 'dr_yen', 'dr_item99', 'dr_name']) assert.ok(codes.includes(c), c);
  for (const c of codes) P4G.applyFix(s, c, db, cat);
  assert.deepStrictEqual(P4G.diagnose(s, db, cat).filter((x) => x.sev === 'warn'), []);
  assert.ok(P4G.serialize(s, fakeSave()).length >= 21625);
});

// ---- bytes the editor does not understand must survive a save ------------------------------

/** A save whose every social link / compendium byte is non-zero noise, with a few real records on top. */
function noisySave(size = 30000) {
  const b = new Uint8Array(size); b.set(fakeSave().subarray(0, OFF.socialLinks));
  const noise = (from, to) => { for (let i = from; i < Math.min(to, size); i++) b[i] = (i % 251) + 1; };
  noise(OFF.socialLinks, OFF.socialLinks + 368);
  noise(OFF.compendium, size);
  // social links in records 0, 1 and 3; record 2 is a gap
  [7, 11, 0, 20].forEach((id, i) => { b[OFF.socialLinks + i * 16] = id; });
  for (let i = 4; i < 23; i++) b[OFF.socialLinks + i * 16] = 0;
  // compendium: ids 1, 100 and 249 registered, every other record has id 0 but leftover bytes
  for (let i = 0; i < 249; i++) {
    const p = OFF.compendium + 48 * i, id = [0, 99, 248].includes(i) ? i + 1 : 0;
    b[p + 2] = id; b[p + 3] = 0;
  }
  return b;
}
const slice = (b, from, len) => Buffer.from(b.subarray(from, from + len));
const link = (b, i) => slice(b, OFF.socialLinks + i * 16, 16);
const comp = (b, id) => slice(b, OFF.compendium + 48 * (id - 1), 48);

test('saving without edits changes nothing, even in unknown bytes', () => {
  for (const size of [30000, P4G.MIN_FILE_SIZE]) {
    const orig = noisySave(size);
    assert.deepStrictEqual(Buffer.from(P4G.serialize(P4G.parse(orig), orig)), Buffer.from(orig), 'size ' + size);
  }
  // names the decoder cannot represent exactly, plus the Japanese-style copy
  const odd = noisySave(); I.writePString(odd, OFF.pFirstname, 'Yu'); odd[OFF.pFirstname + 5] = 5; odd.fill(0x5a, OFF.jSurname, OFF.jSurname + 36);
  assert.deepStrictEqual(Buffer.from(P4G.serialize(P4G.parse(odd), odd)), Buffer.from(odd));
});

test('editing a record keeps its unknown bytes', () => {
  const orig = noisySave(), s = P4G.parse(orig);
  s.socialLinks[1].level = 9; s.compendium.find((p) => p.id === 100).level = 77;
  const out = P4G.serialize(s, orig);
  const diffs = []; for (let i = 0; i < orig.length; i++) if (orig[i] !== out[i]) diffs.push(i);
  assert.deepStrictEqual(diffs, [OFF.socialLinks + 16 + 2, OFF.compendium + 48 * 99 + 4]);
});

test('removing and adding records moves unknown bytes with their owner', () => {
  const orig = noisySave(), s = P4G.parse(orig);
  s.socialLinks.shift();
  s.socialLinks.push({ id: 33, level: 1, progress: 0, flag: 0 });
  s.compendium = s.compendium.filter((p) => p.id !== 100);
  s.compendium.push(P4G.newPersona(50));
  const out = P4G.serialize(s, orig);
  assert.deepStrictEqual(link(out, 0), link(orig, 1)); // id 11 moved up, bytes intact
  assert.deepStrictEqual(link(out, 1), link(orig, 3)); // id 20 moved up, bytes intact
  assert.strictEqual(out[OFF.socialLinks + 32], 33);
  assert.strictEqual(out[OFF.socialLinks + 32 + 8], 0); // a new link starts clean
  assert.deepStrictEqual(link(out, 3), Buffer.alloc(16)); // vacated record is cleared
  assert.deepStrictEqual(link(out, 4), link(orig, 4)); // never used: untouched
  assert.deepStrictEqual(comp(out, 100), Buffer.alloc(48));
  assert.strictEqual(P4G.parse(out).compendium.map((p) => p.id).join(), '1,50,249');
  assert.strictEqual(out[OFF.compendium + 48 * 49 + 40], 0);
  for (const id of [1, 51, 249]) assert.deepStrictEqual(comp(out, id), comp(orig, id));
});

test('a misplaced compendium record is relocated whole', () => {
  const orig = noisySave(); orig[OFF.compendium + 48 * 99 + 2] = 120; // record 100 holds persona 120
  const out = P4G.serialize(P4G.parse(orig), orig);
  const expected = comp(orig, 100);
  assert.deepStrictEqual(comp(out, 120), expected);
  assert.deepStrictEqual(comp(out, 100), Buffer.alloc(48));
});

test('skill info covers every selectable skill and matches by id', () => {
  const win = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../app/src/main/assets/www/skill-info.js'), 'utf8'))(win);
  const info = win.P4G_SKILL_INFO;
  const selectable = P4G.buildCatalog(db).skills.filter((s) => s.name !== 'Blank');
  assert.deepStrictEqual(selectable.filter((s) => !info[s.id]).map((s) => s.id), []);
  // names may only differ by a duplicate suffix ("Mudo B") or the source's wording for Panic
  const norm = (n) => n.replace(/ [B-J]$/, '').replace('Confuse', 'Panic');
  assert.deepStrictEqual(selectable.filter((s) => norm(info[s.id].n) !== s.name).map((s) => s.id), []);
  assert.deepStrictEqual([info[1].c, info[1].d, info[120].c], ['4 SP', '√40 pwr', '6% HP']);
  assert.ok(Object.values(info).every((v) => !/\$\d/.test(v.d || '')));
});

// ------------------------------------------------------------ Persona data, affinities, fusion
function personaKit() {
  const www = path.join(__dirname, '../app/src/main/assets/www/');
  const win = {};
  for (const f of ['db.js', 'persona-data.js']) new Function('window', fs.readFileSync(www + f, 'utf8'))(win);
  const full = win.P4G_DB, data = win.P4G_PERSONA_DATA;
  const PK = require(www + 'p4g-persona.js').create(data, full, P4G.xpForLevel);
  const pid = (n) => { const i = full.personae.lastIndexOf(n); assert.ok(i > 0, 'Persona ' + n); return i; };
  const sid = (n) => { const i = full.allSkills.indexOf(n); assert.ok(i > 0, 'skill ' + n); return i; };
  return { PK, data, full, pid, sid };
}

test('Persona data covers the selectable Personas and uses known skill ids', () => {
  const { data, full } = personaKit();
  const noData = P4G.buildCatalog(db).personae.filter((x) => x.id !== 0 && !data.personas[x.id]).map((x) => x.name);
  // placeholders and enemy-only entries the source does not describe
  assert.deepStrictEqual(noData.filter((n) => !/^(Black Izanami|Okami)$/.test(n) && /^[A-Za-z]/.test(n)), []);
  for (const d of Object.values(data.personas)) {
    assert.match(d.x, /^[w\-Ssnrd]{8}$/);
    if (d.k) { assert.strictEqual(d.s.length, 5); for (const [s] of d.k) assert.ok(full.allSkills[s], 'skill id ' + s); }
  }
});

test('default level, stats and skills follow the requested level', () => {
  const { PK, pid, sid } = personaKit();
  const base = PK.defaults(pid('Izanagi'));
  assert.deepStrictEqual([base.level, base.totalxp, base.st, base.ma, base.de, base.ag, base.lu], [1, 0, 3, 2, 2, 3, 2]);
  assert.deepStrictEqual(base.skills, [sid('Zio'), sid('Cleave'), sid('Rakukaja'), 0, 0, 0, 0, 0]);
  assert.deepStrictEqual(PK.defaults(pid('Izanagi'), 5).skills.slice(3, 6), [sid('Rakunda'), sid('Tarukaja'), 0]);
  // never below the base level
  assert.strictEqual(PK.defaults(pid('Magatsu-Izanagi'), 1).level, 77);
  // only the latest eight skills fit
  const late = PK.defaults(pid('Jiraiya'), 99);
  assert.strictEqual(late.skills.length, 8); assert.ok(!late.skills.includes(sid('Garu'))); assert.strictEqual(late.skills[7], sid('Wind Amp'));
  // evolved party Personas and unknown ids have no defaults and are left alone
  const p = P4G.newPersona(pid('Susano-O'));
  assert.strictEqual(PK.applyDefaults(p, p.id), false);
  assert.deepStrictEqual(p, P4G.newPersona(pid('Susano-O')));
});

test('defaults survive a save round trip', () => {
  const { PK, pid } = personaKit();
  const orig = fakeSave(), s = P4G.parse(orig);
  assert.ok(PK.applyDefaults(s.mcSlots[3], pid('Pixie')));
  const again = P4G.parse(P4G.serialize(s, orig)).mcSlots[3];
  assert.deepStrictEqual(again, s.mcSlots[3]);
});

test('affinities combine base data with passive skills', () => {
  const { PK, pid, sid } = personaKit();
  const codes = (c) => c.map((x) => x.code).join('');
  assert.strictEqual(codes(PK.affinities(pid('Izanagi'), [])), '---swSn-');
  assert.strictEqual(codes(PK.affinities(pid('Izanagi'), [sid('Null Wind'), sid('Resist Dark'), sid('Absorb Fire')])), '-d-snSn-');
  assert.strictEqual(codes(PK.affinities(pid('Susano-O'), [])), '-s-wn---');
  assert.strictEqual(PK.affinities(60000, []), null);
  const sum = PK.teamSummary([PK.affinities(pid('Izanagi'), []), PK.affinities(pid('Jiraiya'), []), null]);
  assert.deepStrictEqual(sum[4], { elem: 'win', weak: 1, guard: 1 });
  assert.deepStrictEqual(sum[3], { elem: 'ele', weak: 1, guard: 1 });
});

test('fusion recipes: special, two and three Persona', () => {
  const { PK, data, pid } = personaKit();
  assert.deepStrictEqual(PK.recipes(pid('Alice'), { triple: true }), { special: [pid('Belial'), pid('Nebiros')], pairs: [], triples: [] });
  assert.strictEqual(PK.recipes(pid('Jiraiya')), null);
  assert.strictEqual(PK.recipes(206), null);
  const races = data.chart.races, idx = (id) => races.indexOf(data.personas[id].r);
  const specialPairs = new Set(Object.values(data.special).filter((v) => v.length === 2).map((v) => v.slice().sort().join()));
  let total = 0;
  for (const target of PK.targets()) {
    const r = PK.recipes(target);
    total += r.pairs.length;
    for (const [a, b] of r.pairs) {
      assert.ok(a && b && a !== b && a !== target && b !== target, 'ingredients of ' + target);
      assert.ok(!specialPairs.has([a, b].sort().join()), 'special pair offered for ' + target);
      assert.strictEqual(PK.fusePair(b, a), target);
      // two different arcana must give the result's arcana in the chart (upper triangle)
      const i = Math.min(idx(a), idx(b)), j = Math.max(idx(a), idx(b));
      if (i !== j) assert.strictEqual(data.chart.table[i][j], data.personas[target].r);
      else assert.strictEqual(data.personas[a].r, data.personas[target].r);
    }
  }
  assert.ok(total > 19000, 'two-Persona recipes: ' + total);
  // a result equal to an ingredient moves up to the next Persona of that arcana
  assert.strictEqual(PK.fusePair(pid('Ares'), pid('Gurr')), pid('Triglav'));
  assert.strictEqual(PK.fusePair(pid('Rangda'), pid('Barong')), pid('Shiva'));
  const t = PK.recipes(pid('Pixie'), { triple: true });
  assert.ok(t.triples.every((x) => new Set(x).size === 3 && !x.includes(pid('Pixie'))));
  const ranked = PK.rank([[pid('Pixie'), pid('Izanagi')], [pid('Alice'), pid('Belial')]], new Set([pid('Alice'), pid('Belial')]));
  assert.deepStrictEqual(ranked.map((x) => x.missing), [0, 2]);
});

// ---------------------------------------------------------------- planner and bestiary
const P4GPlanner = require('../app/src/main/assets/www/p4g-planner.js');
const P4GShadows = require('../app/src/main/assets/www/p4g-shadows.js');
function shadowKit() {
  const w = global.window || (global.window = {});
  require('../app/src/main/assets/www/shadow-data.js');
  return P4GShadows.create(w.P4G_SHADOW_DATA);
}
/** Replays a route step by step against the fusion and inheritance rules. */
function checkRoute(kit, request, result) {
  const { PK, PL, data } = kit;
  const built = [];
  result.steps.forEach((s, i) => {
    let state;
    if (s.type === 'get') {
      if (s.src === 'new') {
        assert.ok(request.allowNew && s.id !== request.target);
        state = { id: s.id, level: PK.base(s.id).lvl, skills: PK.defaults(s.id).skills.filter(Boolean) };
      } else {
        assert.ok(request.owned.includes(s.own) && s.own.id === s.id);
        state = { id: s.id, level: s.own.level, skills: s.own.skills.filter(Boolean) };
      }
      state.count = state.skills.length;
    } else if (s.type === 'level') {
      const from = built[s.from];
      assert.ok(s.from < i && from.id === s.id && s.level > from.level && s.level <= 99);
      const gained = data.personas[s.id].k.filter((k) => k[1] > from.level && k[1] <= s.level).map((k) => k[0]);
      s.learn.forEach((x) => assert.ok(gained.includes(x), 'learned by that level'));
      const skills = [...new Set(from.skills.concat(gained))];
      while (skills.length > 8) skills.splice(Math.max(0, skills.findIndex((x) => !request.skills.includes(x))), 1);
      state = { id: s.id, level: s.level, skills, count: Math.min(8, from.count + gained.length) };
    } else {
      const parts = s.from.map((f) => { assert.ok(f < i); return built[f]; });
      const ids = parts.map((p) => p.id), key = ids.slice().sort((a, b) => a - b).join();
      assert.strictEqual(new Set(ids).size, ids.length);
      assert.ok(!ids.includes(s.id));
      if (data.special[s.id]) assert.strictEqual(key, data.special[s.id].slice().sort((a, b) => a - b).join());
      else if (ids.length === 2) assert.strictEqual(PK.fusePair(ids[0], ids[1]), s.id);
      else {
        assert.strictEqual(s.id, request.target, 'three-Persona fusion only as the last step');
        assert.ok(PK.recipes(s.id, { triple: true }).triples.some((t) => t.slice().sort((a, b) => a - b).join() === key));
      }
      if (request.maxLevel) assert.ok(PK.base(s.id).lvl <= request.maxLevel);
      const pool = [...new Set(parts.flatMap((p) => p.skills))];
      assert.strictEqual(s.distinct, Math.max(pool.length, ...parts.map((p) => p.count)));
      assert.strictEqual(s.slots, P4GPlanner.slotsFor(s.distinct));
      assert.ok(s.inherit.length <= s.slots);
      s.inherit.forEach((x) => assert.ok(pool.includes(x) && PL.canInherit(s.id, x), 'inheritable and carried'));
      const d = data.personas[s.id];
      const innate = d.k.filter((k) => k[1] <= d.l).map((k) => k[0]);
      const eligible = pool.filter((x) => !innate.includes(x) && PL.canInherit(s.id, x)).length;
      state = { id: s.id, level: d.l, skills: [...new Set(innate.concat(s.inherit))], count: Math.min(8, innate.length + Math.min(s.slots, eligible)) };
    }
    built.push(state);
  });
  const end = built[built.length - 1];
  assert.strictEqual(end.id, request.target);
  request.skills.forEach((x) => assert.ok(end.skills.includes(x), 'final Persona holds ' + x));
}
function plannerKit() {
  const kit = personaKit();
  const PL = P4GPlanner.create(kit.data, kit.PK);
  const own = (name, level) => { const id = kit.pid(name), d = kit.PK.defaults(id, level); return { id, level: d.level, skills: d.skills, src: 'slot' }; };
  const owned = ['Izanagi', 'Pixie', 'Apsaras', 'Forneus', 'Angel', 'Slime', 'Orobas', 'Senri', 'Eligor'].map((n) => own(n));
  return Object.assign(kit, { PL, own, owned });
}

test('inherit slots follow the thresholds', () => {
  assert.deepStrictEqual([0, 1, 5, 6, 8, 9, 11, 12, 23, 24, 40].map(P4GPlanner.slotsFor), [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
});

test('planner refuses skills the target can never hold', () => {
  const { PL, pid, sid, owned } = plannerKit();
  const r = PL.plan({ target: pid('Jack Frost'), skills: [sid('Agi'), sid('Debilitate'), sid('Bufu')], owned, allowNew: true });
  assert.strictEqual(r.status, 'blocked');
  assert.deepStrictEqual(r.blocked, [{ skill: sid('Agi'), why: 'element' }, { skill: sid('Debilitate'), why: 'exclusive' }]);
});

test('planner reports an owned match and a level limit', () => {
  const { PL, pid, sid, owned } = plannerKit();
  assert.strictEqual(PL.plan({ target: pid('Pixie'), skills: [sid('Dia')], owned }).status, 'owned');
  const r = PL.plan({ target: pid('Yoshitsune'), skills: [sid('Apt Pupil')], owned, allowNew: true, maxLevel: 20 });
  assert.deepStrictEqual([r.status, r.level], ['none', 75]);
});

test('planner routes obey the fusion and inheritance rules', () => {
  const kit = plannerKit();
  const { PL, pid, sid, owned } = kit;
  const requests = [
    { target: pid('Pixie'), skills: [sid('Absorb Physical'), sid('Mind Charge')], allowNew: true, maxLevel: 0 },
    { target: pid('Yoshitsune'), skills: ['Brave Blade', 'Power Charge', 'Apt Pupil', 'Null Wind'].map(sid), allowNew: true, maxLevel: 99 },
    { target: pid('Lucifer'), skills: ['Megidolaon', 'Mediarahan', 'Victory Cry', 'Mind Charge', 'Salvation', 'Spell Master'].map(sid), allowNew: true, maxLevel: 99 },
  ];
  for (const q of requests) {
    q.owned = owned;
    const r = PL.plan(q);
    assert.strictEqual(r.status, 'ok', JSON.stringify(q.skills));
    checkRoute(kit, q, r);
  }
});

test('planner can work from owned Personas only', () => {
  const kit = plannerKit();
  const { PL, PK, pid, own } = kit;
  const owned = [own('Izanagi'), own('Pixie'), own('Apsaras'), own('Forneus'), own('Angel'), own('Slime')];
  let checked = 0;
  for (const target of PK.targets()) {
    // every skill the first two owned Personas start with, one at a time
    for (const skill of owned[0].skills.concat(owned[1].skills).filter(Boolean)) {
      if (PL.blocker(target, skill, owned) || PL.learnLevel(target, skill) != null || PK.base(target).lvl > 15) continue;
      const q = { target, skills: [skill], owned, allowNew: false, maxLevel: 0 };
      const r = PL.plan(q);
      if (r.status !== 'ok') continue;
      assert.ok(r.steps.every((s) => s.src !== 'new'));
      checkRoute(kit, q, r); checked++;
    }
  }
  assert.ok(checked > 20, 'routes checked: ' + checked);
});

test('bestiary data and filters', () => {
  const SH = shadowKit();
  assert.strictEqual(SH.all.length, 266);
  assert.strictEqual(SH.dungeons.length, 10);
  assert.ok(SH.all.every((e) => /^[w\-snrd]{8}$/.test(e.x) && e.g.length && Array.isArray(e.k)));
  SH.dungeons.forEach((d, i) => assert.ok(SH.find({ dungeon: i }).length > 0, d));
  const castle = SH.find({ dungeon: 0, weakTo: 1 });
  assert.ok(castle.length && castle.every((e) => e.x[1] === 'w' && e.w.includes("Yukiko's Castle")));
  assert.deepStrictEqual(SH.find({ query: 'hablerie lying' }).map((e) => e.n), ['Lying Hablerie', 'Lying Hablerie A']);
  const found = SH.drops('iolite');
  assert.ok(found.length === 1 && found[0].sources.every((s, i, a) => !i || a[i - 1].odds >= s.odds));
});

test('bestiary summary, advice and team threats', () => {
  const SH = shadowKit();
  const mk = (x, t) => ({ x, t });
  const list = [mk('-w--r---', [1, 3]), mk('-w--n---', [1]), mk('--w-d---', [])];
  const sum = SH.summary(list);
  assert.deepStrictEqual([sum[1].weak, sum[1].attackers, sum[4].block, sum[4].back], [2, 2, 3, 2]);
  const adv = SH.advice(list);
  assert.deepStrictEqual([adv.best.map((r) => r.i), adv.risky.map((r) => r.i)], [[1, 2], [4]]);
  const team = [{ who: 'A', codes: '-w------'.split('') }, { who: 'B', codes: '---w----'.split('') }, { who: 'C', codes: null }];
  assert.deepStrictEqual(SH.threats(list, team), [{ i: 1, attackers: 2, weak: ['A'] }, { i: 3, attackers: 1, weak: ['B'] }]);
});

test('planner ignores unknown and duplicated skills of an edited save', () => {
  const kit = plannerKit();
  const { PL, pid, sid } = kit;
  const bare = (name, level, skills) => ({ id: pid(name), level, skills, src: 'slot' });
  const junk = [60000, 61000, 62000, 63000, 64000, 65535];
  const owned = [bare('Jack Frost', 255, [sid('Dia'), sid('Dia')].concat(junk)), bare('Orobas', 0, junk.concat(sid('Dia')))];
  const r = PL.plan({ target: pid('Pixie'), skills: [sid('Dia')], owned, allowNew: false });
  assert.strictEqual(r.status, 'ok');
  const fusion = r.steps[r.steps.length - 1];
  assert.deepStrictEqual([fusion.distinct, fusion.slots], [1, 1]);
  r.steps.filter((s) => s.type === 'get').forEach((s) => assert.ok(s.level >= 1 && s.level <= 99));
});

test('planner never lists a special-fusion Persona as something to go and find', () => {
  const kit = plannerKit();
  const { PL, data, pid, sid, owned } = kit;
  const q = { target: pid('Lucifer'), skills: ['Megidolaon', 'Mind Charge'].map(sid), owned, allowNew: true, maxLevel: 0 };
  const r = PL.plan(q);
  assert.strictEqual(r.status, 'ok');
  assert.ok(r.steps.every((s) => s.src !== 'new' || !data.special[s.id]));
  checkRoute(kit, q, r);
});

test('only real fusion Personas count for the Compendium', () => {
  const { PK, data, full, pid } = personaKit();
  const ids = PK.registrable();
  assert.strictEqual(ids.length, 205);
  assert.ok(ids.every((id, i) => id <= P4G.COMPENDIUM_COUNT && (!i || ids[i - 1] < id) && !data.personas[id].p));
  assert.ok(ids.includes(pid('Izanagi')) && ids.includes(249) && !ids.includes(206));
  for (const name of ['02B', '0D6', 'Jiraiya']) assert.ok(!ids.includes(full.personae.indexOf(name)), name);
});

const P4GDex = require('../app/src/main/assets/www/p4g-dex.js');
function dexKit() {
  const kit = personaKit();
  const DEX = P4GDex.create(kit.data, kit.full);
  const sid = (n) => { const i = kit.full.allSkills.indexOf(n); assert.ok(i > 0, n); return i; };
  return Object.assign(kit, { DEX, sid, names: (ids) => ids.map((id) => kit.full.personae[id]) });
}

test('encyclopedia lists each Persona once and combines its filters', () => {
  const { DEX, data, pid, sid, names } = dexKit();
  const all = DEX.list();
  assert.strictEqual(all.length, DEX.ids.length);
  assert.strictEqual(new Set(all).size, all.length);
  assert.ok(all.every((id) => !data.personas[id].a));
  assert.strictEqual(data.personas[all[0]].r, 'Fool');
  assert.deepStrictEqual(names(DEX.list({ query: '  frost JACK ' })), ['Jack Frost']);
  assert.deepStrictEqual(DEX.list({ query: 'zzzz' }), []);

  const fool = DEX.list({ arcana: 'Fool', sort: 'level' });
  assert.ok(fool.length > 3 && fool.every((id) => data.personas[id].r === 'Fool'));
  assert.ok(DEX.arcana.every((a) => DEX.list({ arcana: a }).length));
  assert.strictEqual(DEX.arcana.reduce((n, a) => n + DEX.list({ arcana: a }).length, 0), all.length);

  const guards = DEX.list({ guard: 1 }); // Fire
  assert.ok(guards.length && guards.every((id) => 'snrd'.includes(data.personas[id].x[1])));
  const mine = DEX.list({ only: new Set([pid('Izanagi'), pid('Pixie'), 60000]), arcana: 'Fool' });
  assert.deepStrictEqual(names(mine), ['Izanagi']);

  // evolved party Personas have no level and go last
  const byLevel = DEX.list({ sort: 'level' });
  assert.strictEqual(data.personas[byLevel[byLevel.length - 1]].l, undefined);
  const levels = byLevel.map((id) => data.personas[id].l).filter((l) => l != null);
  assert.deepStrictEqual(levels, levels.slice().sort((a, b) => a - b));
  const byName = names(DEX.list({ sort: 'name' }));
  assert.deepStrictEqual(byName, byName.slice().sort((a, b) => a.localeCompare(b)));
});

test('encyclopedia finds who learns a skill, soonest first, and what cannot be inherited', () => {
  const { DEX, data, pid, sid } = dexKit();
  const dia = sid('Dia');
  const hit = DEX.list({ skill: dia, sort: 'learned' });
  assert.ok(hit.includes(pid('Pixie')));
  const when = hit.map((id) => DEX.learns(id, dia));
  assert.ok(when.every((l) => l != null && l < 100));
  assert.deepStrictEqual(when, when.slice().sort((a, b) => a - b));
  assert.strictEqual(DEX.learns(pid('Izanagi'), sid('Dia')), null);
  assert.strictEqual(DEX.learns(pid('Izanagi'), sid('Zio')), 0);
  assert.ok(DEX.ids.every((id) => DEX.skills(id).every((k) => k.level < 100)));
  assert.deepStrictEqual(DEX.forbidden(pid('Izanagi')), ['win']); // an electric Persona never inherits wind
  const evolved = DEX.ids.find((id) => data.personas[id].l == null);
  assert.deepStrictEqual(DEX.skills(evolved), []);
  assert.strictEqual(DEX.forbidden(evolved), null);
});

test('stat chart geometry stays inside its frame', () => {
  assert.strictEqual(P4GDex.scaleFor([0, 0, 0, 0, 0]), 20);
  assert.strictEqual(P4GDex.scaleFor([21, 3, 4, 5, 6]), 30);
  assert.strictEqual(P4GDex.scaleFor([99, 3, 4, 5, 6]), 100);
  assert.strictEqual(P4GDex.scaleFor([255, 3, 4, 5, 6]), 260);
  assert.deepStrictEqual(P4GDex.point(0, 5, 50, 100, 100), [100, 50]);
  assert.strictEqual(P4GDex.polygon([0, 0, 0, 0, 0], 20, 50, 10, 10), Array(5).fill('10,10').join(' '));
  assert.strictEqual(P4GDex.polygon([40, 20, 20, 20, 20], 20, 50, 100, 100).split(' ')[0], '100,50'); // clamped
});

const P4GGuide = require('../app/src/main/assets/www/p4g-guide.js');
function guideKit() {
  const kit = personaKit();
  const cat = P4G.buildCatalog(kit.full);
  const G = P4GGuide.create(kit.data, kit.PK, kit.full, cat);
  const info = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../app/src/main/assets/www/skill-info.js'), 'utf8'))(info);
  const blank = () => {
    const s = P4G.parse(new Uint8Array(30000));
    s.mcLevel = 99;
    return s;
  };
  const per = (name, skills) => Object.assign(P4G.newPersona(kit.pid(name)), { level: 50, skills: (skills || []).map(kit.sid).concat([0, 0, 0, 0, 0, 0, 0, 0]).slice(0, 8) });
  return Object.assign(kit, { G, cat, blank, per, info: info.P4G_SKILL_INFO });
}

test('social link ids used for unlocks match the catalog arcana', () => {
  const { cat, data, full } = guideKit();
  const used = Object.values(P4GGuide.LINKS).flat();
  assert.strictEqual(new Set(used).size, used.length);
  for (const [arcana, ids] of Object.entries(P4GGuide.LINKS)) {
    for (const id of ids) assert.ok(cat.socialLinkIDs.some((l) => l.id === id), arcana + ' ' + id);
  }
  for (const text of Object.values(data.unlock)) {
    const m = /^(\w+) Rank 10$/.exec(text);
    if (m) assert.ok(P4GGuide.LINKS[m[1]], text); else assert.strictEqual(text, 'Clear True Ending');
  }
  const named = (id) => cat.socialLinkIDs.find((l) => l.id === id).name;
  assert.deepStrictEqual(['Magician', 'Devil', 'Tower', 'Temperance', 'Star', 'Judgement'].map((a) => named(P4GGuide.LINKS[a][0])),
    ['Yosuke', 'Sayoko', 'Shu', 'Eri', 'Teddie', 'The Seekers of Truth']);
});

test('unlock state follows the social links in the save', () => {
  const { G, blank, pid } = guideKit();
  const s = blank();
  assert.strictEqual(G.unlockState(s, pid('Pixie')), null);
  assert.deepStrictEqual([G.unlockState(s, pid('Loki')).open, G.unlockState(s, pid('Loki')).have], [false, 0]);
  s.socialLinks = [{ id: 1, level: 10 }, { id: 4, level: 7 }];
  assert.strictEqual(G.unlockState(s, pid('Loki')).open, true);
  assert.deepStrictEqual([G.unlockState(s, pid('Ishtar')).open, G.unlockState(s, pid('Ishtar')).have], [false, 7]);
  assert.strictEqual(G.unlockState(s, pid('Izanagi-no-Okami')).open, null);
  const list = G.locks(s);
  assert.strictEqual(list.length, 24);
  assert.deepStrictEqual([list[0].id, list[0].open, list[0].registered], [pid('Loki'), true, false]);
  assert.strictEqual(list[1].id, pid('Ishtar'));
  assert.strictEqual(list[list.length - 1].open, null);
});

test('ready list only offers new Personas that the owned ones really make', () => {
  const { G, PK, blank, per, pid } = guideKit();
  const s = blank();
  assert.deepStrictEqual(G.ready(s, { triple: true }), []);
  s.mcSlots[0] = per('Jack Frost'); s.mcSlots[1] = per('Orobas');
  const two = G.ready(s);
  const pixie = two.find((x) => x.id === pid('Pixie'));
  assert.ok(pixie && PK.fusePair(...pixie.from) === pixie.id);
  assert.deepStrictEqual(pixie.from.slice().sort(), [pid('Jack Frost'), pid('Orobas')].sort());
  // once it is held it is no longer news
  s.compendium.push(per('Pixie'));
  assert.ok(!G.ready(s).some((x) => x.id === pid('Pixie')));

  ['Apsaras', 'Forneus', 'Slime', 'Eligor', 'Angel', 'Sandman'].forEach((n) => s.compendium.push(per(n)));
  s.mcLevel = 5;
  const all = G.ready(s, { triple: true });
  const held = G.holdings(s);
  assert.strictEqual(new Set(all.map((x) => x.id)).size, all.length);
  assert.ok(all.length > G.ready(s).length - 1);
  for (const x of all) {
    assert.ok(!held.has(x.id) && x.from.every((i) => held.has(i)) && new Set(x.from).size === x.from.length);
    const recipes = PK.recipes(x.id, { triple: true });
    const key = (l) => l.slice().sort((a, b) => a - b).join();
    assert.ok([recipes.special || []].concat(recipes.pairs, recipes.triples).some((r) => key(r) === key(x.from)));
    assert.strictEqual(x.tooHigh, x.level > 5);
  }
  const flags = all.map((x) => (x.tooHigh || (x.unlock && x.unlock.open === false) ? 1 : 0));
  assert.deepStrictEqual(flags, flags.slice().sort());
});

test('party advice prefers hitting weaknesses and avoiding its own', () => {
  const { G, PK, blank, per } = guideKit();
  const s = blank();
  const shadow = (x, t) => ({ x, t });
  const fireWeak = [shadow('-w------', [4]), shadow('-w------', [4])]; // weak to fire, attack with wind
  assert.deepStrictEqual(G.advise(s, fireWeak), []);
  s.mcSlots[0] = per('Izanagi', ['Zio']); s.mcSlots[3] = per('Pixie', ['Agi']);
  s.memberPersona[1] = per('Jiraiya', ['Garu']);          // weak to electricity, guards wind
  s.memberPersona[2] = per('Tomoe', ['Bufu']);
  s.memberPersona[3] = per('Konohana Sakuya', ['Agi']);
  s.memberPersona[4] = per('Himiko', []);                  // Rise never fights
  s.memberPersona[5] = per('Take-Mikazuchi', ['Zio']);
  assert.deepStrictEqual(G.fighters(s), [1, 2, 3, 5]);
  const top = G.advise(s, fireWeak);
  assert.strictEqual(top.length, 3);
  assert.strictEqual(new Set(top.map((r) => r.members.join())).size, 3);
  assert.ok(top[0].covered === 2 && (top[0].members.includes(3) || top[0].slot === 3));
  assert.deepStrictEqual(top[0].elements, [1]);
  assert.ok(top.every((r) => r.members.length === 3 && !r.members.includes(4)));
  assert.ok(top[0].score >= top[1].score && top[1].score >= top[2].score);
  for (const r of top) {
    for (const k of r.risks) {
      const p = k.member ? s.memberPersona[k.member] : s.mcSlots[r.slot];
      assert.strictEqual(PK.affinities(p.id, p.skills)[k.element].code, 'w');
    }
  }
  const only = G.advise(s, fireWeak, { members: [1, 2] });
  assert.deepStrictEqual(only.map((r) => r.members), [[1, 2]]);
  assert.deepStrictEqual(G.advise(s, fireWeak, { members: [] }).map((r) => r.members), [[]]);
  assert.deepStrictEqual(G.advise(s, []), []);
});

test('skill cards map items to skills and to the Persona they come from', () => {
  const { G, blank, per, info, pid, sid } = guideKit();
  const s = blank();
  s.inventory[1537] = 3; s.mcSlots[0] = per('Ukobach');
  const list = G.cards(s, info);
  assert.strictEqual(list.length, 252);
  assert.strictEqual(list.filter((c) => !c.skill).map((c) => c.name).join(), 'Prayala');
  const agi = list.find((c) => c.name === 'Agi');
  assert.deepStrictEqual([agi.item, agi.skill, agi.count, agi.sourceId, agi.haveSource], [1537, sid('Agi'), 3, pid('Ukobach'), true]);
  assert.ok(list.filter((c) => c.source && !c.sourceId).length === 0, JSON.stringify(list.filter((c) => c.source && !c.sourceId).map((c) => c.source)));
});

const P4GSchedule = require('../app/src/main/assets/www/p4g-schedule.js');
const slinks = require('../app/src/main/assets/www/slink-data.js');
function scheduleKit() {
  const kit = guideKit();
  const SCHED = P4GSchedule.create(slinks, kit.data.personas, kit.full, kit.cat, P4GGuide.LINKS);
  const withLinks = (...records) => Object.assign(kit.blank(), { socialLinks: records.map(([id, level]) => ({ id, level, progress: 0, flag: 0 })) });
  const keys = (list) => list.map((s) => s.key);
  return Object.assign(kit, { SCHED, withLinks, keys });
}

test('social link data covers the save catalog and matches its arcana', () => {
  const { cat, SCHED } = scheduleKit();
  const ids = Object.values(slinks.links).flatMap((l) => l.ids);
  assert.strictEqual(new Set(ids).size, ids.length);
  assert.deepStrictEqual(ids.slice().sort((a, b) => a - b), cat.socialLinkIDs.map((l) => l.id).filter((id) => id).sort((a, b) => a - b));
  for (const [key, link] of Object.entries(slinks.links)) {
    for (const id of link.ids) {
      // "Fellow Athletes (Kou)" names the person in brackets, "Rise (GF)" before them
      const name = cat.socialLinkIDs.find((l) => l.id === id).name;
      const club = /^Fellow Athletes \((\w+)\)$/.exec(name);
      const person = club ? club[1] : name.replace(/ \(.*\)$/, '').replace(/^The /, '');
      assert.ok(link.name.includes(person), key + ': ' + name + ' / ' + link.name);
    }
    assert.ok(SCHED.status(scheduleKit().blank(), key).race, key);
    assert.deepStrictEqual([...new Set(link.ranks.map((r) => r.n))], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], key);
    assert.ok(link.story || link.byRank || link.when.every(([time, days]) => P4GSchedule.TIMES.includes(time) && days.length), key);
  }
});

test('schedule groups links by weekday, time, rank and club', () => {
  const { SCHED, withLinks, keys, per } = scheduleKit();
  // Yosuke rank 3, Yukiko (girlfriend) maxed, basketball started, Adachi rank 2
  const save = withLinks([7, 3], [6, 10], [16, 1], [31, 2]);
  const monday = SCHED.today(save, { day: 0, time: 'day' });
  assert.ok(keys(monday.now).includes('magician'));
  assert.ok(keys(monday.now).includes('jester') === false, 'rank 3 of Adachi is a night event');
  assert.ok(keys(SCHED.today(save, { day: 0, time: 'night' }).now).includes('jester'));
  assert.ok(keys(monday.other).includes('strength-basketball'));
  assert.ok(keys(monday.closed).includes('strength-soccer'));
  assert.deepStrictEqual(keys(monday.done), ['priestess']);
  assert.ok(keys(monday.story).includes('fool'));
  assert.ok(keys(monday.fresh).includes('hanged'));
  assert.ok(keys(monday.rain).includes('tower'), 'a night link the source also lists for rainy days');
  const all = Object.values(monday).flat().length;
  assert.strictEqual(all, Object.keys(slinks.links).length);
  assert.ok(keys(SCHED.today(save, { day: 1, time: 'day' }).now).includes('strength-basketball'));
  // after rank 6 Adachi follows the story
  assert.ok(keys(SCHED.today(withLinks([31, 6]), { day: 0, time: 'day' }).story).includes('jester'));
  // a Persona of the same arcana among the protagonist's is reported
  const held = withLinks([7, 3]);
  held.mcSlots[0] = per('Izanagi'); // Fool
  assert.deepStrictEqual(SCHED.status(held, 'fool').matching, [held.mcSlots[0].id]);
  assert.deepStrictEqual(SCHED.status(held, 'magician').matching, []);
});

test('next rank answers follow the route of the save', () => {
  const { SCHED, withLinks, per, pid, sid } = scheduleKit();
  assert.strictEqual(SCHED.status(withLinks([5, 4]), 'priestess').next, 5);
  assert.strictEqual(SCHED.status(withLinks([6, 10]), 'priestess').next, 0);
  assert.strictEqual(SCHED.status(withLinks([6, 9]), 'priestess').romance, true);
  const routes = (key, rank, romance) => SCHED.lesson(key, rank, romance).flatMap((p) => p.choices.flatMap((c) => [c.route].concat(c.answers.map((a) => a.route))));
  for (const [key, link] of Object.entries(slinks.links)) {
    for (let n = 1; n <= 10; n++) {
      assert.ok(SCHED.lesson(key, n, false).length, key + ' ' + n);
      assert.ok(SCHED.lesson(key, n, true).length, 'romance ' + key + ' ' + n);
      assert.ok(!routes(key, n, true).includes('friendship'), key + ' ' + n);
    }
  }
  assert.ok(routes('priestess', 10, false).includes('friendship'));
  // harmful answers are listed last
  const bad = SCHED.lesson('moon', 3, false).flatMap((p) => p.choices).find((c) => c.answers.some((a) => a.effect === 'reverse'));
  assert.strictEqual(bad.answers[bad.answers.length - 1].effect, 'reverse');
  // Margaret asks for a Persona with a skill
  const save = withLinks([20, 1]);
  const req = SCHED.lesson('empress', 2, false)[0].req;
  assert.deepStrictEqual(SCHED.request(save, req), { persona: pid('Ippon-Datara'), skill: sid('Sukukaja'), state: 'missing' });
  save.mcSlots[0] = per('Ippon-Datara');
  assert.strictEqual(SCHED.request(save, req).state, 'skill');
  save.mcSlots[0] = per('Ippon-Datara', ['Sukukaja']);
  assert.strictEqual(SCHED.request(save, req).state, 'ready');
  for (let n = 2; n <= 10; n++) assert.ok(SCHED.request(save, SCHED.lesson('empress', n, false)[0].req), 'Margaret rank ' + n);
  assert.strictEqual(SCHED.request(save, 'Expression 2 (Eloquent).'), null);
});

// ---------------------------------------------------------------- Fusion Room and fusion tree
const P4GRoom = require('../app/src/main/assets/www/p4g-room.js');
function roomKit() {
  const kit = plannerKit();
  const ROOM = P4GRoom.create(kit.data, kit.PK, kit.PL, P4GPlanner.slotsFor);
  return Object.assign(kit, { ROOM });
}

test('fusion room gives the calculator result and only inheritable skills', () => {
  const { ROOM, PK, PL, own } = roomKit();
  const a = own('Izanagi'), b = own('Pixie');
  const out = ROOM.fuse(a, b);
  assert.strictEqual(out.id, PK.fusePair(a.id, b.id));
  assert.ok(out.innate.length > 0);
  const parents = new Set(a.skills.concat(b.skills).filter(Boolean));
  assert.ok(out.pool.every((s) => parents.has(s) && !out.innate.includes(s) && PL.canInherit(out.id, s)));
  assert.ok(out.slots <= out.pool.length && out.slots <= P4GPlanner.slotsFor(out.distinct) && out.slots + out.innate.length <= 8);
  assert.strictEqual(ROOM.fuse(a, a), null);
  assert.strictEqual(ROOM.fuse(a, null), null);
  assert.strictEqual(ROOM.fuse(a, { id: 0, skills: [] }), null);
});

test('fusion room lists the partners of one Persona', () => {
  const { ROOM, PK, owned } = roomKit();
  const list = ROOM.partners(owned[0], owned.slice(1));
  assert.ok(list.length > 0);
  assert.ok(list.every((x) => x.id === PK.fusePair(owned[0].id, x.partner.id)));
  assert.ok(list.every((x, i) => !i || PK.base(list[i - 1].id).lvl <= PK.base(x.id).lvl));
  assert.deepStrictEqual(ROOM.partners({ id: 0, skills: [] }, owned), []);
});

test('fusion tree holds every planner step once under the goal', () => {
  const { PL, pid, sid, owned } = roomKit();
  const r = PL.plan({ target: pid('Yoshitsune'), skills: ['Brave Blade', 'Power Charge', 'Apt Pupil', 'Null Wind'].map(sid), owned, allowNew: true, maxLevel: 99 });
  const root = P4GRoom.tree(r.steps);
  assert.strictEqual(root.step.id, pid('Yoshitsune'));
  const seen = [];
  (function walk(n) { seen.push(n.index); n.children.forEach(walk); })(root);
  assert.deepStrictEqual(seen.slice().sort((a, b) => a - b), r.steps.map((s, i) => i));
  assert.deepStrictEqual(P4GRoom.below(r.steps, root.index).sort((a, b) => a - b), seen.sort((a, b) => a - b));
  assert.strictEqual(P4GRoom.tree([]), null);
});

test('ticking a tree step covers its ingredients, unticking drops what used it', () => {
  const step = (type, id, from) => ({ type, id, level: 1, has: [], from });
  const steps = [step('get', 1), step('get', 2), step('fuse', 3, [0, 1]), step('level', 3, 2), step('get', 4), step('fuse', 5, [3, 4])];
  let done = P4GRoom.toggle(steps, new Set(), 3);
  assert.deepStrictEqual([...done].sort(), [0, 1, 2, 3]);
  done = P4GRoom.toggle(steps, done, 5);
  assert.strictEqual(done.size, 6);
  done = P4GRoom.toggle(steps, done, 2);
  assert.deepStrictEqual([...done].sort(), [0, 1, 4]);
  assert.notStrictEqual(P4GRoom.signature(steps), P4GRoom.signature(steps.slice(0, 3)));
});

// ---------------------------------------------------------------- Team Brain
const P4GBrain = require('../app/src/main/assets/www/p4g-brain.js');
function brainKit() {
  const kit = roomKit();
  require('../app/src/main/assets/www/shadow-data.js');
  const SH = P4GShadows.create(globalThis.window.P4G_SHADOW_DATA);
  const GUIDE = P4GGuide.create(kit.data, kit.PK, db, P4G.buildCatalog(db));
  const BRAIN = P4GBrain.create(kit.data, kit.PK, kit.PL, P4GPlanner.slotsFor, GUIDE);
  const save = P4G.parse(fakeSave());
  const per = (name, level) => { const id = kit.pid(name), p = P4G.newPersona(id); kit.PK.applyDefaults(p, id, level); return p; };
  save.mcLevel = 60;
  save.mcSlots.forEach((p, i) => { save.mcSlots[i] = P4G.newPersona(0); });
  save.mcSlots[0] = per('Izanagi', 10); save.mcSlots[1] = per('Pixie', 10);
  save.compendium = ['Apsaras', 'Forneus', 'Angel', 'Slime', 'Orobas', 'Senri', 'Eligor', 'Jack Frost', 'Izanagi'].map((n) => per(n, 20));
  [1, 2, 3].forEach((i, n) => { save.memberPersona[i] = per(['Jiraiya', 'Tomoe', 'Konohana Sakuya'][n], 30); });
  return Object.assign(kit, { SH, GUIDE, BRAIN, save, per });
}

test('team brain candidates are things the player can really do', () => {
  const { BRAIN, PK, PL, save, pid } = brainKit();
  const all = BRAIN.candidates(save);
  assert.strictEqual(all.slot.length, 2);
  assert.ok(!all.comp.some((c) => c.p.id === pid('Izanagi')), 'already in a slot');
  assert.ok(all.fuse.length > 0);
  const held = new Set(save.mcSlots.concat(save.compendium).map((p) => p.id));
  for (const c of all.fuse) {
    assert.ok(!held.has(c.p.id) && PK.base(c.p.id).lvl <= save.mcLevel);
    assert.ok(c.offer.from.every((r) => held.has(r.p.id)));
    if (c.offer.from.length === 2) assert.strictEqual(PK.fusePair(c.offer.from[0].p.id, c.offer.from[1].p.id), c.p.id);
    const parents = new Set(c.offer.from.flatMap((r) => r.p.skills));
    assert.ok(c.offer.useful.every((s) => parents.has(s) && !c.offer.innate.includes(s) && PL.canInherit(c.p.id, s)));
    assert.ok(c.offer.slots + c.offer.innate.length <= 8);
  }
});

test('team brain only offers a bigger step when it scores higher', () => {
  const { BRAIN, GUIDE, SH, save } = brainKit();
  let fused = 0;
  for (let dungeon = 0; dungeon < SH.dungeons.length; dungeon++) {
    const shadows = SH.find({ dungeon });
    const { plans, tried } = BRAIN.plan(save, shadows, {});
    assert.ok(tried > 10 && plans.length && plans[0].kind === 'slot');
    plans.forEach((r, i) => {
      if (i) assert.ok(r.score > plans[i - 1].score);
      assert.strictEqual(r.covered + r.missed.length, shadows.length);
      assert.ok(r.members.length <= 3 && r.members.every((m) => [1, 2, 3].includes(m)));
      if (r.candidate.offer) {
        fused++;
        assert.ok(r.inherit.length <= r.candidate.offer.slots && r.inherit.every((s) => r.candidate.offer.useful.includes(s)));
      } else assert.deepStrictEqual(r.inherit, []);
    });
    // the first step is exactly what the party advisor finds
    assert.ok(Math.abs(plans[0].score - GUIDE.advise(save, shadows, {})[0].score) < 1e-9);
  }
  assert.ok(fused > 0, 'a fusion helped somewhere');
});

test('team brain leaves the save alone and respects the chosen members', () => {
  const { BRAIN, SH, save } = brainKit();
  const before = JSON.stringify(save);
  const { plans } = BRAIN.plan(save, SH.find({ dungeon: 0 }), { members: [2] });
  assert.ok(plans.every((r) => r.members.join() === '2'));
  assert.strictEqual(JSON.stringify(save), before);
  assert.deepStrictEqual(BRAIN.plan(save, [], {}), { plans: [], tried: 0 });
});

// ---------------------------------------------------------------- Time Machine
const P4GTime = require('../app/src/main/assets/www/p4g-time.js');

test('time machine parts cover every field of a save, once', () => {
  const s = P4G.parse(fakeSave());
  const fields = Object.values(P4GTime.PARTS).flat();
  assert.deepStrictEqual(fields.slice().sort(), Object.keys(s).sort());
  const win = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../app/src/main/assets/www/i18n.js'), 'utf8'))(win);
  P4GTime.KEYS.forEach((k) => assert.ok(('wk_part_' + k) in win.P4G_I18N.en, k));
});

function olderCopy() {
  const now = P4G.parse(fakeSave()), past = P4G.parse(fakeSave());
  past.yen = 1234; past.mcLevel = 7; past.socialStats[0] += 3; past.day = 9; past.party = [2, 3, 4];
  past.inventory[5] = 12; past.inventory[1792] = 77; past.equip.armor[0] = 3; past.firstname = 'Souji';
  past.mcSlots[0] = P4G.newPersona(5); past.memberPersona[1] = P4G.newPersona(6);
  past.compendium = [P4G.newPersona(9), P4G.newPersona(11)];
  past.socialLinks = [{ id: 1, level: 4, progress: 2, flag: 0 }];
  now.compendium = [P4G.newPersona(9), P4G.newPersona(10)]; now.compendium[0].level = 50;
  return { now, past };
}

test('time machine takes only the chosen parts', () => {
  const { now, past } = olderCopy();
  assert.deepStrictEqual(P4GTime.changed(now, now), []);
  const all = P4GTime.changed(now, past);
  assert.deepStrictEqual(all, P4GTime.KEYS);
  const before = JSON.stringify(past);
  const got = P4GTime.apply(JSON.parse(JSON.stringify(now)), past, ['money', 'comp']);
  assert.strictEqual(got.yen, 1234);
  assert.deepStrictEqual(got.compendium, past.compendium);
  assert.deepStrictEqual(P4GTime.changed(got, past), all.filter((k) => k !== 'money' && k !== 'comp'));
  got.compendium[0].level = 99;
  assert.strictEqual(JSON.stringify(past), before, 'the older copy is not shared');
  assert.deepStrictEqual(P4GTime.compendium(now, past), { added: [11], removed: [10], changed: [9] });
});

test('time machine result survives saving, and leaves the special counter', () => {
  const { now, past } = olderCopy();
  const orig = fakeSave(), special = now.inventory[1792];
  P4GTime.apply(now, past, P4GTime.KEYS);
  assert.strictEqual(now.inventory[1792], special);
  assert.deepStrictEqual(P4GTime.changed(now, past), []);
  const back = P4G.parse(P4G.serialize(now, orig));
  assert.deepStrictEqual(P4GTime.changed(back, past), []);
});

// ---------------------------------------------------------------- PC (Steam) name copy
function pcSave() {
  const b = new Uint8Array(0x34D3D);
  b.set(fakeSave());
  P4G._internal.writePString(b, P4G.OFF.pSurname, 'Narukami');
  P4G._internal.writePString(b, P4G.OFF.pFirstname, 'Yu');
  b.set([0x13, 0, 0, 0, 0x28, 0, 0, 0, 1, 0, 0, 0], 0x19CE0);
  b.set(b.subarray(P4G.OFF.pSurname, P4G.OFF.pSurname + 36), 0x19CEC);
  return b;
}

test('PC save: renaming also renames the second copy of the name', () => {
  const orig = pcSave();
  assert.ok(P4G.hasPcName(orig));
  const s = P4G.parse(orig);
  assert.deepStrictEqual(P4G.serialize(s, orig).subarray(0x19CE0, 0x19D10), orig.subarray(0x19CE0, 0x19D10));
  s.firstname = 'Souji';
  const out = P4G.serialize(s, orig);
  assert.deepStrictEqual(out.subarray(0x19CEC, 0x19CEC + 36), out.subarray(P4G.OFF.pSurname, P4G.OFF.pSurname + 36));
  assert.notDeepStrictEqual(out.subarray(0x19CEC + 18, 0x19CEC + 36), orig.subarray(0x19CEC + 18, 0x19CEC + 36));
  assert.ok(P4G.hasPcName(out));
});

test('PC save: bytes there are left alone unless they really are the name copy', () => {
  for (const spoil of [(b) => { b[0x19CE0] = 0x14; }, (b) => { b[0x19CEC] ^= 1; }]) {
    const orig = pcSave(); spoil(orig);
    assert.ok(!P4G.hasPcName(orig));
    const s = P4G.parse(orig); s.surname = 'Seta';
    assert.deepStrictEqual(P4G.serialize(s, orig).subarray(0x19CE0, 0x19D10), orig.subarray(0x19CE0, 0x19D10));
  }
  assert.ok(!P4G.hasPcName(fakeSave()));
});
