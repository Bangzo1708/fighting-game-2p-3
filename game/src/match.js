// The match: two fighters, a round clock, a best-of-three, and the projectiles the
// specials throw. It owns the rules and nothing else — no drawing, no keyboard. Every
// step it returns the events the caller should react to (a hit landed, a round ended,
// the match is over), so the loop can play a sound or flash a banner without the match
// knowing about either.

import { CHIP, FIELD, HITSTOP, HITSTUN, METER, ROUNDS_TO_WIN, ROUND_TIME, SPAWN_GAP, STEP } from './config.js';
import { createFighter } from './fighter.js';
import { createEffects } from './effects.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND_END = 8;
export const EVENT_MATCH_END = 16;
export const EVENT_SPECIAL = 32;
export const EVENT_TIMEOUT = 64;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const MAX_PROJECTILES = 8;

function makeProjectile() {
  return { active: false, x: 0, y: 0, vx: 0, damage: 0, knockback: 0, color: '#fff', height: 30, owner: null, hasHit: false, life: 0 };
}

export function createMatch(random, defA, defB) {
  const effects = createEffects(random);
  const fighters = [createFighter(defA, 0), createFighter(defB, 1)];
  const projectiles = [];
  for (let index = 0; index < MAX_PROJECTILES; index += 1) projectiles.push(makeProjectile());

  const state = {
    phase: PHASE_INTRO,
    phaseTime: 0,
    round: 1,
    timer: ROUND_TIME,
    winner: null, // the fighter who took the match, once it is over
    roundWinner: null,
    announcement: '',
    announcementTime: 0,
    combo: [0, 0], // hits landed in a row, per fighter, for the combo counter
    comboTimer: [0, 0],
  };

  function resetPositions() {
    const centre = FIELD.width / 2;
    fighters[0].resetForRound(centre - SPAWN_GAP / 2);
    fighters[1].resetForRound(centre + SPAWN_GAP / 2);
    fighters[0].facing = 1;
    fighters[1].facing = -1;
    for (const projectile of projectiles) projectile.active = false;
    state.timer = ROUND_TIME;
    state.combo = [0, 0];
    state.comboTimer = [0, 0];
  }

  function startRound() {
    resetPositions();
    state.phase = PHASE_INTRO;
    state.phaseTime = 0;
    state.announcement = state.round === 1 ? 'ROUND 1' : state.round === 2 ? 'ROUND 2' : 'FINAL ROUND';
    state.announcementTime = 1.1;
  }

  function startMatch() {
    state.round = 1;
    state.winner = null;
    state.roundWinner = null;
    fighters[0].roundsWon = 0;
    fighters[1].roundsWon = 0;
    startRound();
  }

  function spawnProjectile(owner, move) {
    for (const projectile of projectiles) {
      if (projectile.active) continue;
      projectile.active = true;
      projectile.owner = owner;
      projectile.damage = move.damage;
      projectile.knockback = move.knockback;
      projectile.color = move.projectile.color;
      projectile.height = move.projectile.height;
      projectile.vx = owner.facing * move.projectile.speed;
      projectile.x = owner.x + owner.facing * 60;
      projectile.y = owner.y - 96;
      projectile.hasHit = false;
      projectile.life = 2.2;
      return;
    }
  }

  /** The one place damage happens: apply a landed hit and its whole aftermath. */
  function applyHit(event) {
    const attacker = event.attacker;
    const defender = event.defender;
    const move = event.move;
    const hitX = defender.x - defender.facing * 34;
    const hitY = defender.y - 108;
    let events = 0;

    if (event.blocked) {
      event.chip = CHIP[move.kind] ?? 1;
      defender.takeHit(event, HITSTUN[move.kind === 'light' ? 'blockedLight' : 'blockedHeavy']);
      defender.x += attacker.facing * 26;
      attacker.meter = Math.min(METER.max, attacker.meter + METER.onBlocked);
      effects.blockRing(hitX, hitY, '#9be8ff');
      effects.floatText(hitX, hitY - 30, 'BLOCK', '#9be8ff', 20);
      effects.addHitstop(0.03);
      events |= EVENT_BLOCKED;
    } else {
      defender.takeHit(event, HITSTUN[move.kind]);
      defender.x += attacker.facing * move.knockback * STEP * 10;
      attacker.meter = Math.min(METER.max, attacker.meter + METER.onHitDealt);
      defender.meter = Math.min(METER.max, defender.meter + METER.onHitTaken);
      effects.sparks(hitX, hitY, attacker.def.colors.accent, move.kind === 'light' ? 12 : 22, move.kind === 'light' ? 320 : 520);
      effects.floatText(hitX, hitY - 34, String(move.damage), '#ffffff', move.kind === 'light' ? 24 : 32);
      effects.addHitstop(HITSTOP[move.kind]);
      effects.addShake(move.kind === 'light' ? 3 : 7);
      state.combo[attacker.side] += 1;
      state.comboTimer[attacker.side] = 1.6;
      events |= EVENT_HIT;
    }
    if (defender.hp <= 0) {
      events |= endRound(attacker, defender);
    }
    return events;
  }

  function endRound(winner, loser) {
    loser.knockOut();
    winner.celebrate();
    winner.roundsWon += 1;
    state.roundWinner = winner;
    state.phase = PHASE_ROUND_END;
    state.phaseTime = 0;
    state.announcement = 'K.O.!';
    state.announcementTime = 1.8;
    effects.addSlowmo(1.1, 0.25);
    effects.addHitstop(HITSTOP.ko);
    effects.addShake(12);
    effects.addFlash(0.5);
    effects.sparks(loser.x, loser.y - 100, '#ffd23e', 30, 640);
    let events = EVENT_KO | EVENT_ROUND_END;
    if (winner.roundsWon >= ROUNDS_TO_WIN) {
      state.winner = winner;
      state.phase = PHASE_MATCH_END;
      state.announcement = `${winner.def.name} WINS!`;
      state.announcementTime = 3;
      events |= EVENT_MATCH_END;
    }
    return events;
  }

  function endRoundByTimeout() {
    const a = fighters[0];
    const b = fighters[1];
    if (a.hp === b.hp) {
      // Dead even on the clock: both take the round as a draw and fight again.
      state.phase = PHASE_ROUND_END;
      state.phaseTime = 0;
      state.roundWinner = null;
      state.announcement = 'DRAW';
      state.announcementTime = 1.6;
      return EVENT_TIMEOUT | EVENT_ROUND_END;
    }
    const winner = a.hp > b.hp ? a : b;
    const loser = winner === a ? b : a;
    return endRound(winner, loser) | EVENT_TIMEOUT;
  }

  function stepProjectiles(dt) {
    let events = 0;
    for (const projectile of projectiles) {
      if (!projectile.active) continue;
      projectile.life -= dt;
      projectile.x += projectile.vx * dt;
      if (projectile.life <= 0 || projectile.x < 0 || projectile.x > FIELD.width) {
        projectile.active = false;
        continue;
      }
      const target = projectile.owner === fighters[0] ? fighters[1] : fighters[0];
      if (projectile.hasHit || target.state === 'ko') continue;
      const box = { x: projectile.x - 14, y: projectile.y - projectile.height / 2, width: 28, height: projectile.height };
      const hurt = target.hurtbox();
      const overlap = box.x < hurt.x + hurt.width && box.x + box.width > hurt.x && box.y < hurt.y + hurt.height && box.y + box.height > hurt.y;
      if (!overlap) continue;
      projectile.hasHit = true;
      projectile.active = false;
      const blocked = target.blocking && target.onGround && target.facing === -projectile.owner.facing;
      const fakeMove = { kind: 'special', damage: projectile.damage, knockback: projectile.knockback };
      events |= applyHit({ hit: true, blocked, move: fakeMove, damage: projectile.damage, attacker: projectile.owner, defender: target });
    }
    return events;
  }

  /**
   * One fixed step. `wants` is one control object per fighter (see fighter.control).
   * Returns the events that happened, as EVENT_* flags.
   */
  function step(wants) {
    let events = 0;
    state.phaseTime += STEP;
    if (state.announcementTime > 0) state.announcementTime -= STEP;
    for (let index = 0; index < 2; index += 1) {
      if (state.comboTimer[index] > 0) {
        state.comboTimer[index] -= STEP;
        if (state.comboTimer[index] <= 0) state.combo[index] = 0;
      }
    }

    if (effects.frozen) {
      effects.step(STEP);
      return 0;
    }

    const dt = STEP * effects.timeScale;
    if (state.phase === PHASE_INTRO) {
      if (state.phaseTime >= 1.1) {
        state.phase = PHASE_FIGHT;
        state.phaseTime = 0;
        state.announcement = 'FIGHT!';
        state.announcementTime = 0.7;
      }
    } else if (state.phase === PHASE_FIGHT) {
      state.timer -= dt;
      if (state.timer <= 0) {
        state.timer = 0;
        events |= endRoundByTimeout();
      } else {
        for (let index = 0; index < 2; index += 1) {
          const started = fighters[index].control(wants[index]);
          if (started !== null && started.kind === 'special' && started.projectile !== null) {
            spawnProjectile(fighters[index], started);
            events |= EVENT_SPECIAL;
          }
        }
        fighters[0].step(dt, fighters[1]);
        fighters[1].step(dt, fighters[0]);
        for (let index = 0; index < 2; index += 1) {
          const hit = fighters[index].resolveHit(fighters[1 - index]);
          if (hit !== null) events |= applyHit(hit);
        }
        events |= stepProjectiles(dt);
      }
    } else if (state.phase === PHASE_ROUND_END || state.phase === PHASE_MATCH_END) {
      fighters[0].step(dt, fighters[1]);
      fighters[1].step(dt, fighters[0]);
      const wait = state.phase === PHASE_MATCH_END ? 3.2 : 2.2;
      if (state.phaseTime >= wait) {
        if (state.phase === PHASE_MATCH_END) {
          // The match screen holds until the players ask for a rematch.
        } else if (state.roundWinner === null) {
          startRound(); // a draw: same round again
        } else if (state.winner !== null) {
          // Already handled by endRound.
        } else {
          state.round += 1;
          startRound();
        }
      }
    }

    effects.step(dt);
    return events;
  }

  startMatch();
  return { state, fighters, projectiles, effects, startMatch, startRound, step };
}
