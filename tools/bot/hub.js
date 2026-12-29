// What to do at a hub (the Village, the concourse, the ship, or Thomas in
// the field), and which entry of its menus that is. All of it by the buttons.

// Who is worth most in a party, before their health is looked at.
export const RANK = { thomas: 9, malloc: 8.5, michael: 8, judas: 7, atlas: 7.5, alan: 6, burke: 5.5, jasper: 3 };
// Who should have each kind that is worn, best first.
const USUAL = {
  vitality: ['malloc', 'thomas', 'michael', 'judas', 'atlas', 'alan', 'jasper', 'burke'],
  ward: ['malloc', 'michael', 'thomas', 'judas', 'alan', 'atlas', 'burke', 'jasper'],
  armour: ['atlas', 'thomas', 'michael', 'malloc', 'judas', 'alan', 'jasper', 'burke'],
  evasion: ['thomas', 'malloc', 'atlas', 'michael', 'judas', 'alan', 'jasper', 'burke'],
  haste: ['michael', 'atlas', 'thomas', 'malloc', 'judas', 'alan', 'jasper', 'burke'],
  quiver: ['malloc', 'thomas'],
  reflect: ['atlas', 'michael', 'thomas', 'malloc'],
  sapping: ['malloc'],
  spring: ['thomas', 'michael'],
  timesense: [], barrier: [], punch: [], rage: [], phase: ['malloc'],
};
const ACTIVE = new Set(['punch', 'barrier', 'timesense', 'rage', 'phase']);

export const hpOf = (t, c) => t.player.health[c.id] ?? c.maxHealth;
export const alive = (t) => [...t.recruited].filter((c) => !t.fallen.has(c));

export function partyWanted(t, plan) {
  const need = plan.need || [], bar = plan.bar || [];
  const rank = (c) => (need.includes(c.id) ? 50 : 0) + (plan.rank?.[c.id] ?? RANK[c.id]) - (hpOf(t, c) <= 3 ? 6 : hpOf(t, c) <= c.maxHealth / 2 ? 2 : 0);
  return alive(t).filter((c) => !bar.includes(c.id) || t.party.includes(c)).sort((a, b) => rank(b) - rank(a)).slice(0, plan.size || 4).map((c) => c.id);
}

// The next thing to put on somebody, or take off: { who, kind }, or null.
function dressing(t, among, wear) {
  const FOR = wear ? { ...USUAL, ...wear } : USUAL;
  const { powers, equipped } = t.crystal;
  const worn = (id) => equipped[id] || [];
  for (const c of t.fallen) if (among.includes(c.id) && worn(c.id).length) return { who: c.id, kind: null };
  for (const kind of Object.keys(wear || {})) {
    const has = among.find((id) => worn(id).includes(kind)), to = FOR[kind].find((id) => among.includes(id) && ![...t.fallen].some((c) => c.id === id));
    if (has && to && has !== to && !worn(to).includes(kind) && worn(to).length < 2 && !(ACTIVE.has(kind) && worn(to).some((k) => ACTIVE.has(k)))) return { who: has, kind };
  }
  for (const kind of Object.keys(FOR)) {
    if (!(powers[kind] > 0)) continue;
    for (const id of FOR[kind]) {
      if (!among.includes(id) || [...t.fallen].some((c) => c.id === id) || worn(id).includes(kind)) continue;
      if (worn(id).length < 2 && !(ACTIVE.has(kind) && worn(id).some((k) => ACTIVE.has(k)))) return { who: id, kind };
    }
  }
  // An ability nobody uses makes way for something that helps by itself.
  for (const kind of ['ward', 'vitality', 'armour', 'evasion', 'haste']) {
    if (!(powers[kind] > 0)) continue;
    for (const id of FOR[kind]) {
      if (!among.includes(id) || worn(id).includes(kind) || [...t.fallen].some((c) => c.id === id)) continue;
      const idle = worn(id).find((k) => FOR[k].length === 0);
      if (idle) return { who: id, kind: idle };
    }
  }
  return null;
}

// Who to spend healing crystal on next, or null. `save`: vials to keep back.
function mending(t, among, plan) {
  const list = alive(t).filter((c) => among.includes(c.id));
  if (t.crystal.reanimation > 0) { const down = [...t.fallen].filter((c) => among.includes(c.id) && t.recruited.has(c)).sort((a, b) => RANK[b.id] - RANK[a.id])[0]; if (down) return down.id; }
  if (t.crystal.biomedical <= (plan.save || 0)) return null;
  const waste = plan.generous ? 1 : 5;
  const hurt = list.filter((c) => c.maxHealth - hpOf(t, c) >= waste || (hpOf(t, c) <= 4 && c.maxHealth - hpOf(t, c) >= (c.golem ? 2 : 3)))
    .sort((a, b) => (hpOf(t, a) / a.maxHealth - RANK[a.id] * 0.03) - (hpOf(t, b) / b.maxHealth - RANK[b.id] * 0.03));
  return hurt.length ? hurt[0].id : null;
}

// The entry wanted in the menu that is up ({ at: index }), or { back: true }.
// `plan` may say who has to be in the party (`need`), who not (`bar`), and what
// is done last (`then`: the id of an entry, 'leave' if not given).
export function hubMove(t, ui, plan) {
  const { crystal } = t, everyone = [...t.recruited].map((c) => c.id);
  const inField = ui.hub ? ui.hub === 'field' : this_field;
  if (ui.hub) this_field = inField;
  const among = inField ? [...new Set([...t.party.map((c) => c.id), ...t.healable])].filter((id) => everyone.includes(id)) : everyone; // both parties, side by side
  const party = t.party.map((c) => c.id);
  const mend = plan.noMend ? null : mending(t, inField ? among : everyone.filter((id) => t.healable.includes(id)), plan), dress = dressing(t, inField || !t.otherSquad ? among : everyone.filter((id) => party.includes(id) || [...t.fallen].some((c) => c.id === id)), plan.wear);
  const want = inField ? party : partyWanted(t, plan);
  const add = want.find((id) => !party.includes(id)), out = party.length > 1 && party.find((id) => !want.includes(id));
  switch (ui.menu) {
    case 'hub': {
      const entry = (id) => ui.items.findIndex((i) => i.id === id && !i.off);
      const pickOf = (id) => { const i = entry(id); return i >= 0 ? { at: i } : null; };
      return (plan.unknown > 0 && pickOf('identify')) || (mend && pickOf('heal')) || ((out || add) && !plan.refused && pickOf('roster'))
        || (dress && pickOf('assign')) || pickOf(plan.then || 'leave') || (ui.hub === 'field' ? null : pickOf('leave')) || pickOf('back') || { back: true };
    }
    case 'roster': {
      if (!out && !add) return { back: true };
      const who = party.length >= 4 || !add ? out : add;
      const i = ui.items.indexOf(who);
      return i < 0 ? { back: true } : { at: i, toggles: who };
    }
    case 'heal': return mend && ui.items.includes(mend) ? { at: ui.items.indexOf(mend) } : { back: true };
    case 'assign': return dress && ui.items.includes(dress.who) ? { at: ui.items.indexOf(dress.who) } : { back: true };
    case 'kinds': return dress && dress.kind && dress.who === ui.who && ui.items.includes(dress.kind) ? { at: ui.items.indexOf(dress.kind) } : { back: true };
  }
  return { back: true };
}
let this_field = false;
