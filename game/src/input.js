// Keyboard and pointer input for two players sharing one keyboard.
// Player 1: A/D move, W jump, S block, F light, G heavy, H special.
// Player 2: arrows move/jump/block, K light, L heavy, ; (semicolon) special.
// Held keys steer; one-shot presses (confirm, pause, attacks) are queued as flags and
// taken once by the loop, so a press between two frames is never lost or counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const P1 = {
  left: new Set(['KeyA']),
  right: new Set(['KeyD']),
  jump: new Set(['KeyW']),
  block: new Set(['KeyS']),
  light: new Set(['KeyF']),
  heavy: new Set(['KeyG']),
  special: new Set(['KeyH']),
};

const P2 = {
  left: new Set(['ArrowLeft']),
  right: new Set(['ArrowRight']),
  jump: new Set(['ArrowUp']),
  block: new Set(['ArrowDown']),
  light: new Set(['KeyK']),
  heavy: new Set(['KeyL']),
  special: new Set(['Semicolon']),
};

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

function makePlayerState(keys) {
  return {
    keys,
    left: false,
    right: false,
    jump: false,
    block: false,
    light: false,
    heavy: false,
    special: false,
  };
}

export function createInput(target) {
  const players = [makePlayerState(P1), makePlayerState(P2)];
  let actions = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseClicked = false;

  function setHeld(player, code, held) {
    const keys = player.keys;
    if (keys.left.has(code)) player.left = held;
    else if (keys.right.has(code)) player.right = held;
    else if (keys.jump.has(code)) player.jump = held;
    else if (keys.block.has(code)) player.block = held;
    else if (keys.light.has(code)) player.light = held;
    else if (keys.heavy.has(code)) player.heavy = held;
    else if (keys.special.has(code)) player.special = held;
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else {
      for (const player of players) setHeld(player, event.code, true);
    }
    if (CONFIRM.has(event.code) || PAUSE.has(event.code)
      || P1.left.has(event.code) || P1.right.has(event.code) || P1.jump.has(event.code) || P1.block.has(event.code)
      || P2.left.has(event.code) || P2.right.has(event.code) || P2.jump.has(event.code) || P2.block.has(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    for (const player of players) setHeld(player, event.code, false);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything.
  window.addEventListener('blur', () => {
    for (const player of players) {
      player.left = false;
      player.right = false;
      player.jump = false;
      player.block = false;
    }
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseClicked = true;
    actions |= ACTION_CONFIRM;
  });

  /** The control object fighter.control wants, for player `index` (0 or 1). */
  function want(index) {
    const player = players[index];
    const attack = player.light ? 'light' : player.heavy ? 'heavy' : player.special ? 'special' : null;
    player.light = false;
    player.heavy = false;
    player.special = false;
    return {
      move: (player.right ? 1 : 0) - (player.left ? 1 : 0),
      jump: player.jump,
      block: player.block,
      attack,
    };
  }

  return {
    want,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The pointer position in canvas CSS pixels, for the select screen. */
    pointer() {
      return { x: mouseX, y: mouseY };
    },
    /** True once if the pointer was pressed since the last call. */
    takeClick() {
      const clicked = mouseClicked;
      mouseClicked = false;
      return clicked;
    },
  };
}
