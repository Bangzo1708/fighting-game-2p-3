// The roster: the three fighters the game ships with, looked up by id, with the short
// move list the select screen and the HUD read. The numbers live in config.js; this
// module is the roster's front door, so nothing else indexes FIGHTERS by hand.

import { FIGHTERS } from './config.js';

/** The fighter definition for `id`, or the first fighter when the id is unknown. */
export function fighterById(id) {
  for (const fighter of FIGHTERS) if (fighter.id === id) return fighter;
  return FIGHTERS[0];
}

/** Every fighter, in select-screen order. */
export function roster() {
  return FIGHTERS;
}

/** The three moves a fighter brings, in the order the select screen lists them. */
export function moveList(def) {
  return [
    { name: 'Quick Jab', move: def.light, note: `fast · ${def.light.damage} dmg · short reach` },
    { name: 'Heavy Blow', move: def.heavy, note: `slow · ${def.heavy.damage} dmg · long reach` },
    { name: def.special.name, move: def.special, note: `special · ${def.special.damage} dmg · costs half a meter` },
  ];
}

/** One line that sells the fighter on the select screen. */
export function tagline(def) {
  return `${def.name} — ${def.title}. ${def.blurb}`;
}
