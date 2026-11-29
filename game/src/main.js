// Boot and the one loop: input is read every frame, the match advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, character select, fight, and
// match over, with a pause tucked inside the fight.
//
// ?seed=N fixes the skyline, the lanterns and the autopilot. ?shot=cover|select|special|ko
// (with &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { fighterById, roster } from './fighters.js';
import { createMatch, EVENT_BLOCKED, EVENT_HIT, EVENT_KO, EVENT_MATCH_END, EVENT_ROUND_END, EVENT_SPECIAL, PHASE_MATCH_END } from './match.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createDuel } from './ai.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SELECT, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
/** How long the select screen waits after both fighters are picked before the fight. */
const SELECT_HOLD = 0.9;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas, createRandom(seed ^ 0x9e3779b9));
const audio = createAudio();
const match = createMatch(createRandom(seed), fighterById('kira'), fighterById('bruno'));
const duel = createDuel(createRandom(seed ^ 0x51ed), match.fighters);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, match, duel);
  let painted = 0;
  function paint() {
    renderer.draw({ screen: scene.screen, match: scene.match, select: scene.select, time: scene.time, best: 0 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let startedAt = last;

  // Character select: each player moves a cursor over the three cards and confirms.
  const select = {
    cursorA: 0,
    cursorB: 2,
    pickedA: null,
    pickedB: null,
    holdTime: 0,
    prevMoveA: 0,
    prevMoveB: 0,
    get pointer() {
      return input.pointer();
    },
  };

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function toSelect() {
    select.cursorA = 0;
    select.cursorB = 2;
    select.pickedA = null;
    select.pickedB = null;
    select.holdTime = 0;
    select.prevMoveA = 0;
    select.prevMoveB = 0;
    screen = SCREEN_SELECT;
    announce('Choose your fighter. Player 1 moves with A and D, confirms with F. Player 2 moves with the arrow keys, confirms with K.');
  }

  function beginFight() {
    match.fighters[0].def = fighterById(roster()[select.pickedA].id);
    match.fighters[1].def = fighterById(roster()[select.pickedB].id);
    match.startMatch();
    duel.reset();
    screen = SCREEN_PLAY;
    audio.round();
    announce(`Round 1. ${match.fighters[0].def.name} versus ${match.fighters[1].def.name}. Fight!`);
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const winner = match.state.winner;
    if (winner !== null) {
      const wins = winner.roundsWon;
      if (wins > best) {
        best = wins;
        saveBest(best);
      }
      announce(`${winner.def.name} wins the match. Press Enter for a rematch.`);
    }
  }

  function playEventSounds(events) {
    if (events & EVENT_HIT) audio.hitLight();
    if (events & EVENT_BLOCKED) audio.block();
    if (events & EVENT_SPECIAL) audio.hitSpecial();
    if (events & EVENT_KO) audio.ko();
    if (events & EVENT_ROUND_END) audio.round();
  }

  function handleSelect(dt) {
    const p1 = input.want(0);
    const p2 = input.want(1);
    // A held direction moves the cursor once: only the edge from "no key" to "a key"
    // counts, so holding A does not spin through the whole roster.
    const edgeA = p1.move !== 0 && select.prevMoveA === 0 ? p1.move : 0;
    const edgeB = p2.move !== 0 && select.prevMoveB === 0 ? p2.move : 0;
    select.prevMoveA = p1.move;
    select.prevMoveB = p2.move;
    if (select.pickedA === null) {
      if (edgeA < 0) select.cursorA = (select.cursorA + roster().length - 1) % roster().length;
      else if (edgeA > 0) select.cursorA = (select.cursorA + 1) % roster().length;
      if (p1.attack === 'light') {
        select.pickedA = select.cursorA;
        audio.confirm();
      }
    }
    if (select.pickedB === null) {
      if (edgeB < 0) select.cursorB = (select.cursorB + roster().length - 1) % roster().length;
      else if (edgeB > 0) select.cursorB = (select.cursorB + 1) % roster().length;
      if (p2.attack === 'light') {
        select.pickedB = select.cursorB;
        audio.confirm();
      }
    }
    // A click picks the card under the pointer for Player 1.
    if (input.takeClick() && select.pickedA === null) {
      const pointer = input.pointer();
      const cardW = 300;
      const gap = 40;
      const totalW = roster().length * cardW + (roster().length - 1) * gap;
      const startX = (1280 - totalW) / 2;
      const cardY = 160;
      const scale = canvas.getBoundingClientRect().width / 1280;
      const lx = pointer.x / scale;
      const ly = pointer.y / scale;
      for (let index = 0; index < roster().length; index += 1) {
        const x = startX + index * (cardW + gap);
        if (lx >= x && lx <= x + cardW && ly >= cardY && ly <= cardY + 380) {
          select.pickedA = index;
          audio.confirm();
        }
      }
    }
    // Both picked: hold a beat so the players see the match-up, then fight.
    if (select.pickedA !== null && select.pickedB !== null) {
      select.holdTime += dt;
      if (select.holdTime >= SELECT_HOLD) beginFight();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) audio.unlock();
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM)) {
      audio.confirm();
      toSelect();
    } else if (screen === SCREEN_OVER && (actions & ACTION_CONFIRM)) {
      audio.confirm();
      toSelect();
    } else if (screen === SCREEN_PLAY && (actions & ACTION_PAUSE)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (screen === SCREEN_PAUSED && (actions & ACTION_PAUSE || actions & ACTION_CONFIRM)) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    if (screen === SCREEN_SELECT) {
      handleSelect(STEP);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = match.step([input.want(0), input.want(1)]);
    playEventSounds(events);
    if (events & EVENT_MATCH_END || match.state.phase === PHASE_MATCH_END) {
      if (screen === SCREEN_PLAY) endMatch();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_SELECT || screen === SCREEN_PLAY)) {
      step();
      accumulator -= STEP;
    }
    if (screen !== SCREEN_TITLE && screen !== SCREEN_SELECT && screen !== SCREEN_PLAY) accumulator = 0;
    const time = (now - startedAt) / 1000;
    renderer.draw({ screen, match, select, time, best });
  }

  // Leaving the tab pauses a running fight rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A read-only handle for automated smoke tests (and nothing else reads it):
  // the current screen and the live match, so a test can drive the real keyboard
  // path from title to fight and watch the rules run.
  window.__emberDebug = {
    get screen() {
      return screen;
    },
    get match() {
      return match;
    },
    get select() {
      return { cursorA: select.cursorA, cursorB: select.cursorB, pickedA: select.pickedA, pickedB: select.pickedB };
    },
  };

  announce('Ember Clash. Press Enter or click to start. Two players, one keyboard.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
