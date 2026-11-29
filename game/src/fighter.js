// One fighter on the screen: where they stand, which way they face, what their body is
// doing, and the hitbox their attack throws out. No drawing and no keyboard here — the
// match tells a fighter to walk, jump, block or strike, and this module runs the physics
// and the state machine: idle, walk, jump, attack (startup / active / recover), block,
// blockstun, hitstun, knocked out and victory. A hit is reported once, on the first frame
// its active box touches the other fighter, so a single swing can never hit twice.

import { BODY_HEIGHT, BODY_WIDTH, FIELD, GRAVITY, STEP } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_BLOCKSTUN = 'blockstun';
export const STATE_HITSTUN = 'hitstun';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

/** An attack's phases, in order, with how long each lasts. */
const PHASE_STARTUP = 0;
const PHASE_ACTIVE = 1;
const PHASE_RECOVER = 2;

function hurtbox(fighter) {
  return { x: fighter.x - BODY_WIDTH / 2, y: fighter.y - BODY_HEIGHT, width: BODY_WIDTH, height: BODY_HEIGHT };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createFighter(def, side) {
  const fighter = {
    def,
    side, // 0 = left player, 1 = right player
    x: FIELD.width / 2,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing: side === 0 ? 1 : -1,
    state: STATE_IDLE,
    stateTime: 0,
    attack: null, // { move, phase, phaseTime, hasHit }
    blocking: false,
    onGround: true,
    hp: 100,
    meter: 0,
    roundsWon: 0,
    walkPhase: 0,
    stunTime: 0,
    comboTaken: 0,
    koTime: 0,
  };

  function setState(state) {
    fighter.state = state;
    fighter.stateTime = 0;
  }

  function startAttack(move) {
    fighter.attack = { move, phase: PHASE_STARTUP, phaseTime: 0, hasHit: false };
    fighter.vx = 0;
    setState(STATE_ATTACK);
  }

  /** The attack's striking box right now, or null outside its active phase. */
  function attackBox() {
    const atk = fighter.attack;
    if (atk === null || atk.phase !== PHASE_ACTIVE) return null;
    const move = atk.move;
    const reach = move.reach;
    const front = fighter.x + fighter.facing * (BODY_WIDTH / 2);
    const x = fighter.facing === 1 ? front : front - reach;
    return { x, y: fighter.y - BODY_HEIGHT + 34, width: reach, height: 64 };
  }

  /**
   * The match calls this every step with what the player (or the autopilot) wants:
   * move -1/0/1, jump, block, and one of 'light' | 'heavy' | 'special' | null.
   * It returns the move that started this step, or null.
   */
  function control(want) {
    if (fighter.state === STATE_KO || fighter.state === STATE_WIN) return null;
    // A fighter mid-swing, mid-stagger or mid-block cannot start anything new.
    if (fighter.state === STATE_ATTACK || fighter.state === STATE_HITSTUN || fighter.state === STATE_BLOCKSTUN) return null;

    const busy = fighter.state === STATE_BLOCK;
    if (want.block && fighter.onGround) {
      if (fighter.state !== STATE_BLOCK) setState(STATE_BLOCK);
      fighter.blocking = true;
      fighter.vx = 0;
      return null;
    }
    fighter.blocking = false;
    if (busy) setState(STATE_IDLE);

    if (want.jump && fighter.onGround) {
      fighter.vy = -fighter.def.jumpVelocity;
      fighter.onGround = false;
      setState(STATE_JUMP);
      return null;
    }
    if (want.attack) {
      const move = want.attack === 'light' ? fighter.def.light
        : want.attack === 'heavy' ? fighter.def.heavy : fighter.def.special;
      if (want.attack === 'special' && fighter.meter < 50) return null;
      if (want.attack === 'special') fighter.meter -= 50;
      startAttack(move);
      return move;
    }
    if (want.move !== 0 && fighter.onGround) {
      fighter.vx = want.move * fighter.def.speed;
      if (fighter.state !== STATE_WALK) setState(STATE_WALK);
    } else if (fighter.onGround) {
      fighter.vx = 0;
      if (fighter.state === STATE_WALK) setState(STATE_IDLE);
    }
    return null;
  }

  function step(dt, opponent) {
    fighter.stateTime += dt;
    if (fighter.state === STATE_KO) {
      // The loser still obeys gravity: popped up by the finishing blow, they land
      // and stay down. Nothing else about a knocked-out fighter moves.
      fighter.koTime += dt;
      if (!fighter.onGround) {
        fighter.vy += GRAVITY * dt;
        fighter.y += fighter.vy * dt;
        if (fighter.y >= FIELD.groundY) {
          fighter.y = FIELD.groundY;
          fighter.vy = 0;
          fighter.onGround = true;
        }
      }
      return;
    }

    // Attack phases advance on their own clock; the lunge carries the fighter forward.
    if (fighter.attack !== null) {
      const atk = fighter.attack;
      atk.phaseTime += dt;
      const move = atk.move;
      if (atk.phase === PHASE_STARTUP && atk.phaseTime >= move.startup) {
        atk.phase = PHASE_ACTIVE;
        atk.phaseTime = 0;
        fighter.vx = fighter.facing * move.lunge;
      } else if (atk.phase === PHASE_ACTIVE && atk.phaseTime >= move.active) {
        atk.phase = PHASE_RECOVER;
        atk.phaseTime = 0;
        fighter.vx = 0;
      } else if (atk.phase === PHASE_RECOVER && atk.phaseTime >= move.recover) {
        fighter.attack = null;
        fighter.vx = 0;
        setState(fighter.onGround ? STATE_IDLE : STATE_JUMP);
      }
    }

    // Staggers end on their own clock too.
    if (fighter.state === STATE_HITSTUN && fighter.stateTime >= fighter.stunTime) setState(fighter.onGround ? STATE_IDLE : STATE_JUMP);
    if (fighter.state === STATE_BLOCKSTUN && fighter.stateTime >= fighter.stunTime) setState(STATE_IDLE);

    // Gravity and the floor.
    if (!fighter.onGround) {
      fighter.vy += GRAVITY * dt;
      fighter.y += fighter.vy * dt;
      if (fighter.y >= FIELD.groundY) {
        fighter.y = FIELD.groundY;
        fighter.vy = 0;
        fighter.onGround = true;
        if (fighter.state === STATE_JUMP) setState(STATE_IDLE);
      }
    }
    fighter.x += fighter.vx * dt;

    // The fighters never pass through each other: they shove apart at arm's length.
    if (opponent !== null && opponent.state !== STATE_KO) {
      const minGap = BODY_WIDTH * 0.9;
      const gap = fighter.x - opponent.x;
      if (Math.abs(gap) < minGap && fighter.y > FIELD.groundY - BODY_HEIGHT && opponent.y > FIELD.groundY - BODY_HEIGHT) {
        const push = (minGap - Math.abs(gap)) / 2;
        const dir = gap >= 0 ? 1 : -1;
        fighter.x += dir * push;
        opponent.x -= dir * push;
      }
    }
    fighter.x = Math.min(FIELD.width - 30, Math.max(30, fighter.x));

    // Face the opponent whenever free to turn.
    if (opponent !== null && fighter.state !== STATE_ATTACK && fighter.state !== STATE_HITSTUN && fighter.state !== STATE_BLOCKSTUN) {
      fighter.facing = opponent.x >= fighter.x ? 1 : -1;
    }
    if (fighter.state === STATE_WALK) fighter.walkPhase += dt * 11;
  }

  /**
   * Resolve this fighter's attack against `opponent` for this step. Returns an event
   * object when the swing connects ({ hit: true, blocked, move, damage }), else null.
   * A blocked hit chips and staggers; a clean hit damages, staggers and builds meter.
   */
  function resolveHit(opponent) {
    const atk = fighter.attack;
    if (atk === null || atk.phase !== PHASE_ACTIVE || atk.hasHit) return null;
    const box = attackBox();
    if (box === null) return null;
    if (!boxesOverlap(box, hurtbox(opponent))) return null;
    atk.hasHit = true;
    const move = atk.move;
    const facingAttacker = opponent.facing === -fighter.facing || opponent.x === fighter.x;
    const blocked = opponent.blocking && opponent.onGround && facingAttacker && opponent.state !== STATE_HITSTUN;
    return { hit: true, blocked, move, damage: move.damage, attacker: fighter, defender: opponent };
  }

  /** Take a hit: lose health, stagger, and remember the combo. Called by the match. */
  function takeHit(event, stunSeconds) {
    if (event.blocked) {
      fighter.hp = Math.max(0, fighter.hp - event.chip);
      fighter.stunTime = stunSeconds;
      setState(STATE_BLOCKSTUN);
      fighter.comboTaken = 0;
    } else {
      fighter.hp = Math.max(0, fighter.hp - event.damage);
      fighter.stunTime = stunSeconds;
      fighter.comboTaken += 1;
      setState(STATE_HITSTUN);
    }
    fighter.attack = null;
    fighter.vx = 0;
  }

  function knockOut() {
    fighter.attack = null;
    fighter.vx = 0;
    fighter.vy = -260;
    fighter.onGround = false;
    setState(STATE_KO);
  }

  function celebrate() {
    fighter.attack = null;
    fighter.vx = 0;
    setState(STATE_WIN);
  }

  function resetForRound(x) {
    fighter.x = x;
    fighter.y = FIELD.groundY;
    fighter.vx = 0;
    fighter.vy = 0;
    fighter.hp = 100;
    fighter.meter = 0;
    fighter.attack = null;
    fighter.blocking = false;
    fighter.onGround = true;
    fighter.comboTaken = 0;
    fighter.koTime = 0;
    setState(STATE_IDLE);
  }

  // The methods close over this same object, so the match and the renderer always
  // see the fighter's live position, health and state — never a stale copy.
  fighter.setState = setState;
  fighter.startAttack = startAttack;
  fighter.attackBox = attackBox;
  fighter.control = control;
  fighter.step = step;
  fighter.resolveHit = resolveHit;
  fighter.takeHit = takeHit;
  fighter.knockOut = knockOut;
  fighter.celebrate = celebrate;
  fighter.resetForRound = resetForRound;
  fighter.hurtbox = () => hurtbox(fighter);
  return fighter;
}
