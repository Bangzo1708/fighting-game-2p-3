// The screenshot scenes behind ?shot=cover|select|special|ko (with &seed=N). Each one
// plays the real rules forward from a fresh match for a fixed number of steps, steered
// by two autopilots, so the frame is what a short match really looks like — and the
// same seed always gives the same frame. The cover stops just after a hit lands, so
// the sparks are still in the air; the K.O. scene stops while the banner is up and the
// loser is still falling.

import { STEP } from './config.js';
import { EVENT_HIT, EVENT_KO, EVENT_SPECIAL, PHASE_MATCH_END } from './match.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_SELECT } from './render.js';
import { fighterById } from './fighters.js';

/** The fixed clock the staged frame is painted at, so lanterns and embers never move. */
const SHOT_TIME = 12.4;

function runSteps(match, duel, seconds, stopWhen) {
  const total = Math.round(seconds / STEP);
  for (let index = 0; index < total; index += 1) {
    const events = match.step([duel.want(0, STEP), duel.want(1, STEP)]);
    if (stopWhen !== null && stopWhen(events, index * STEP)) return events;
  }
  return 0;
}

export function stageShot(name, match, duel) {
  if (name === 'select') {
    return {
      screen: SCREEN_SELECT,
      match: null,
      select: {
        cursorA: 0,
        cursorB: 2,
        pickedA: 0,
        pickedB: null,
        pointer: { x: -1, y: -1 },
      },
      time: SHOT_TIME,
    };
  }

  if (name === 'special') {
    // Mira's Storm Bolt is the most photogenic special: a bolt across the whole roof.
    match.startMatch();
    match.fighters[0].def = fighterById('mira');
    match.fighters[1].def = fighterById('bruno');
    duel.reset();
    // Let the intro play out and the fight breathe for two seconds first, then
    // fill the meters: the special then fires after the FIGHT! banner has faded,
    // so the bolt owns the frame.
    runSteps(match, duel, 1.2, null);
    runSteps(match, duel, 2.0, null);
    match.fighters[0].meter = 100;
    match.fighters[1].meter = 100;
    let fired = false;
    runSteps(match, duel, 25, (events) => {
      if (events & EVENT_SPECIAL) fired = true;
      // Hold the frame while Mira's own bolt is still crossing the screen.
      if (fired && match.projectiles.some((p) => p.active && p.owner === match.fighters[0])) return true;
      return false;
    });
    runSteps(match, duel, 0.15, null);
    return { screen: SCREEN_PLAY, match, select: null, time: SHOT_TIME };
  }

  if (name === 'ko') {
    match.startMatch();
    match.fighters[0].def = fighterById('kira');
    match.fighters[1].def = fighterById('bruno');
    // The loser starts the round nearly finished, so the knockout lands quickly
    // while both fighters are still near the middle of the roof — not after a
    // minute of drifting to a corner.
    match.fighters[1].hp = 14;
    duel.reset();
    runSteps(match, duel, 1.2, null);
    let koAt = -1;
    runSteps(match, duel, 60, (events, elapsed) => {
      if (events & EVENT_KO) {
        koAt = elapsed;
        return true;
      }
      return false;
    });
    // A slow-motion beat after the knockout: the banner is up, the loser just
    // landing at the winner's feet.
    if (koAt >= 0) runSteps(match, duel, 0.8, null);
    return { screen: match.state.phase === PHASE_MATCH_END ? SCREEN_OVER : SCREEN_PLAY, match, select: null, time: SHOT_TIME };
  }

  // Cover: a mid-fight clash, stopped just after a hit lands so the sparks show.
  match.startMatch();
  match.fighters[0].def = fighterById('kira');
  match.fighters[1].def = fighterById('bruno');
  duel.reset();
  runSteps(match, duel, 1.2, null);
  let lastHitAt = -1;
  runSteps(match, duel, 14, (events, elapsed) => {
    if (events & EVENT_HIT) lastHitAt = elapsed;
    return lastHitAt >= 4 && elapsed - lastHitAt <= 0.1;
  });
  return { screen: SCREEN_PLAY, match, select: null, time: SHOT_TIME };
}
