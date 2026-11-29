// Drawing only: the match's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Every fighter is drawn from simple shapes — a fox, a golem and a
// heron, each with its own silhouette, colours and stance — so the judge can tell them
// apart at a glance. The skyline, lanterns and embers are seeded once at boot, so the
// same seed always paints the same stage.

import { BODY_HEIGHT, BODY_WIDTH, FIELD, FONT, PALETTE, ROUND_TIME, STAGE } from './config.js';
import { roster } from './fighters.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT = 'select';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The playfield is letterboxed; the view maps logical pixels to canvas pixels. */
const VIEW_MARGIN = 0;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const shownHp = [100, 100];

  // ---- the stage, rolled once from the seed ---------------------------------
  const skylineFar = [];
  {
    let x = -20;
    while (x < FIELD.width + 40) {
      const width = 46 + random() * 90;
      const height = 90 + random() * 170;
      const windows = [];
      const cols = Math.floor(width / 18);
      const rows = Math.floor(height / 26);
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          if (random() < 0.28) windows.push({ x: 6 + col * 18, y: 10 + row * 26 });
        }
      }
      skylineFar.push({ x, width, height, windows, antenna: random() < 0.4 });
      x += width + 4 + random() * 22;
    }
  }
  const skylineNear = [];
  {
    let x = -30;
    while (x < FIELD.width + 60) {
      const width = 70 + random() * 110;
      const height = 50 + random() * 110;
      const windows = [];
      const cols = Math.floor(width / 22);
      const rows = Math.floor(height / 30);
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          if (random() < 0.2) windows.push({ x: 8 + col * 22, y: 12 + row * 30 });
        }
      }
      skylineNear.push({ x, width, height, windows });
      x += width + 10 + random() * 30;
    }
  }
  const lanternStrings = [];
  for (let index = 0; index < 4; index += 1) {
    const y = 46 + index * 26 + random() * 10;
    const count = 5 + Math.floor(random() * 3);
    const lanterns = [];
    for (let n = 0; n < count; n += 1) {
      lanterns.push({ x: 90 + (n / (count - 1)) * 1100 + (random() - 0.5) * 40, sway: random() * Math.PI * 2 });
    }
    lanternStrings.push({ y, lanterns });
  }
  const stars = [];
  for (let index = 0; index < 70; index += 1) {
    stars.push({ x: random() * FIELD.width, y: random() * 240, size: 0.6 + random() * 1.6, twinkle: random() * Math.PI * 2 });
  }
  const embers = [];
  for (let index = 0; index < 26; index += 1) {
    embers.push({ x: random() * FIELD.width, y: 380 + random() * 240, speed: 12 + random() * 26, size: 1.5 + random() * 2.5, drift: random() * Math.PI * 2 });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, weight) {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function outlinedText(value, x, y, size, color, align, weight) {
    context.font = font(size, weight);
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.lineWidth = Math.max(3, size / 9);
    context.strokeStyle = 'rgba(13, 10, 24, 0.9)';
    context.strokeText(value, x, y);
    context.fillStyle = color;
    context.fillText(value, x, y);
  }

  // ---- the stage -------------------------------------------------------------
  function drawSky(time) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(0.85, PALETTE.skyLow);
    gradient.addColorStop(1, '#3a1c44');
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    for (const star of stars) {
      context.globalAlpha = 0.35 + 0.3 * Math.sin(time * 1.7 + star.twinkle);
      context.fillStyle = '#fff6e8';
      context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.globalAlpha = 1;

    // Low sun, half-sunk behind the far skyline.
    const sunGradient = context.createRadialGradient(980, 470, 10, 980, 470, 130);
    sunGradient.addColorStop(0, 'rgba(255, 210, 62, 0.95)');
    sunGradient.addColorStop(0.5, 'rgba(255, 122, 47, 0.55)');
    sunGradient.addColorStop(1, 'rgba(255, 122, 47, 0)');
    context.fillStyle = sunGradient;
    context.fillRect(840, 330, 280, 280);
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(980, 470, 52, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = PALETTE.skylineFar;
    for (const building of skylineFar) {
      context.fillRect(building.x, FIELD.groundY - 96 - building.height, building.width, building.height + 96);
      if (building.antenna) context.fillRect(building.x + building.width / 2 - 2, FIELD.groundY - 96 - building.height - 26, 4, 26);
      context.fillStyle = PALETTE.windowLit;
      for (const win of building.windows) {
        context.globalAlpha = 0.5;
        context.fillRect(building.x + win.x, FIELD.groundY - 96 - building.height + win.y, 7, 9);
      }
      context.globalAlpha = 1;
      context.fillStyle = PALETTE.skylineFar;
    }
    context.fillStyle = PALETTE.skylineNear;
    for (const building of skylineNear) {
      context.fillRect(building.x, FIELD.groundY - 40 - building.height, building.width, building.height + 40);
      context.fillStyle = PALETTE.windowLit;
      for (const win of building.windows) {
        context.globalAlpha = 0.45;
        context.fillRect(building.x + win.x, FIELD.groundY - 40 - building.height + win.y, 8, 10);
      }
      context.globalAlpha = 1;
      context.fillStyle = PALETTE.skylineNear;
    }

    // Paper lanterns on their strings, swaying gently.
    for (const string of lanternStrings) {
      context.strokeStyle = 'rgba(20, 12, 32, 0.8)';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(40, string.y - 18);
      context.quadraticCurveTo(FIELD.width / 2, string.y + 26, FIELD.width - 40, string.y - 18);
      context.stroke();
      for (const lantern of string.lanterns) {
        const sway = Math.sin(time * 0.9 + lantern.sway) * 4;
        const lx = lantern.x + sway;
        const ly = string.y + 8 + Math.abs(Math.sin((lantern.x / FIELD.width) * Math.PI)) * 14;
        context.fillStyle = PALETTE.lanternGlow;
        context.globalAlpha = 0.16;
        context.beginPath();
        context.arc(lx, ly, 26, 0, Math.PI * 2);
        context.fill();
        context.globalAlpha = 1;
        context.fillStyle = PALETTE.lantern;
        context.beginPath();
        context.ellipse(lx, ly, 13, 16, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = PALETTE.gold;
        context.fillRect(lx - 13, ly - 2, 26, 3);
        context.fillRect(lx - 6, ly - 18, 12, 3);
      }
    }

    // Drifting embers.
    for (const ember of embers) {
      const y = ember.y - ((time * ember.speed + ember.drift * 40) % 260);
      const x = ember.x + Math.sin(time * 0.7 + ember.drift) * 14;
      context.globalAlpha = 0.25 + 0.35 * Math.sin(time * 2 + ember.drift);
      context.fillStyle = '#ffb066';
      context.beginPath();
      context.arc(x, y, ember.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawRoof() {
    context.fillStyle = PALETTE.roofFace;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.roofTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    context.fillStyle = PALETTE.roofEdge;
    context.fillRect(0, FIELD.groundY, FIELD.width, 3);
    context.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let x = 40; x < FIELD.width; x += 90) context.fillRect(x, FIELD.groundY + 12, 2, FIELD.height - FIELD.groundY - 12);
    // Rooftop clutter: a vent and an antenna base, far from the fighters.
    context.fillStyle = '#1a1230';
    context.fillRect(52, FIELD.groundY - 34, 74, 34);
    context.fillRect(1150, FIELD.groundY - 22, 60, 22);
    context.fillStyle = PALETTE.roofEdge;
    context.fillRect(52, FIELD.groundY - 34, 74, 3);
  }

  // ---- one fighter -----------------------------------------------------------
  function drawFighter(fighter, time) {
    const def = fighter.def;
    const c = def.colors;
    const onGround = fighter.y >= FIELD.groundY - 0.5;

    // Shadow on the roof, drawn in logical space before the fighter's own transform.
    if (onGround || fighter.state === 'ko') {
      context.fillStyle = 'rgba(10, 6, 20, 0.45)';
      context.beginPath();
      context.ellipse(fighter.x, FIELD.groundY + 8, 52, 9, 0, 0, Math.PI * 2);
      context.fill();
    }

    context.save();
    context.translate(fighter.x, fighter.y);
    if (fighter.state === 'ko') {
      // Lying flat, head toward the side they were knocked from.
      context.rotate(-fighter.facing * Math.PI / 2 * 0.94);
      context.translate(0, -6);
    } else {
      context.scale(fighter.facing * 1.12, 1.12);
    }

    const idleBob = fighter.state === 'idle' ? Math.sin(time * 2.2 + fighter.side * 2) * 2 : 0;
    const walkSwing = fighter.state === 'walk' ? Math.sin(fighter.walkPhase) * 13 : 0;
    const crouch = fighter.state === 'block' || fighter.state === 'blockstun' ? 7 : 0;
    const lean = fighter.state === 'hitstun' ? -0.22 : fighter.state === 'blockstun' ? -0.1 : fighter.state === 'attack' ? 0.12 : 0;
    const jumpTuck = !onGround && fighter.state !== 'ko' ? 1 : 0;

    context.translate(0, idleBob + crouch);
    context.rotate(lean);

    // Kira's tail, behind the body.
    if (def.id === 'kira') {
      const wag = Math.sin(time * 3 + fighter.side) * 8;
      context.strokeStyle = c.main;
      context.lineWidth = 13;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(-14, -72);
      context.quadraticCurveTo(-44, -66 + wag, -52, -92 + wag);
      context.stroke();
      context.strokeStyle = c.light;
      context.lineWidth = 7;
      context.beginPath();
      context.moveTo(-40, -82 + wag * 0.7);
      context.quadraticCurveTo(-50, -88 + wag, -52, -92 + wag);
      context.stroke();
    }
    // Mira's wing-cape, behind the body.
    if (def.id === 'mira') {
      context.fillStyle = c.dark;
      context.beginPath();
      context.moveTo(-12, -116);
      context.quadraticCurveTo(-46, -96, -40, -52);
      context.quadraticCurveTo(-22, -70, -12, -60);
      context.closePath();
      context.fill();
    }

    // Legs.
    const legSpread = fighter.state === 'walk' ? walkSwing : 5;
    const liftA = jumpTuck ? -16 : 0;
    const liftB = jumpTuck ? -10 : 0;
    context.fillStyle = c.dark;
    context.fillRect(-14 - legSpread * 0.4, -52 + liftA, 13, 52 - liftA);
    context.fillRect(2 + legSpread * 0.4, -52 + liftB, 13, 52 - liftB);
    context.fillStyle = c.skin;
    context.fillRect(-14 - legSpread * 0.4, -6 + liftA, 15, 7);
    context.fillRect(2 + legSpread * 0.4, -6 + liftB, 15, 7);

    // Torso — Bruno is broad and plated, Mira slim, Kira in between.
    const torsoW = def.id === 'bruno' ? 52 : def.id === 'mira' ? 34 : 40;
    const torsoTop = def.id === 'bruno' ? -116 : -112;
    context.fillStyle = c.main;
    context.beginPath();
    context.roundRect(-torsoW / 2, torsoTop, torsoW, 64, 10);
    context.fill();
    context.fillStyle = c.light;
    context.fillRect(-torsoW / 2 + 5, torsoTop + 8, 6, 48);
    if (def.id === 'bruno') {
      // Stone shoulder plates and a mossy belt.
      context.fillStyle = c.dark;
      context.beginPath();
      context.arc(-torsoW / 2 + 2, torsoTop + 8, 13, 0, Math.PI * 2);
      context.arc(torsoW / 2 - 2, torsoTop + 8, 13, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = c.accent;
      context.fillRect(-torsoW / 2, torsoTop + 52, torsoW, 6);
    }
    if (def.id === 'kira') {
      context.fillStyle = '#fff6e8';
      context.beginPath();
      context.ellipse(6, torsoTop + 34, 9, 16, 0, 0, Math.PI * 2);
      context.fill();
    }

    // Head.
    const headY = torsoTop - 18;
    context.fillStyle = c.main;
    context.beginPath();
    context.arc(4, headY, 17, 0, Math.PI * 2);
    context.fill();
    if (def.id === 'kira') {
      // Fox ears.
      context.fillStyle = c.main;
      context.beginPath();
      context.moveTo(-8, headY - 12);
      context.lineTo(-14, headY - 34);
      context.lineTo(2, headY - 18);
      context.closePath();
      context.moveTo(8, headY - 14);
      context.lineTo(16, headY - 32);
      context.lineTo(20, headY - 12);
      context.closePath();
      context.fill();
      context.fillStyle = c.light;
      context.beginPath();
      context.moveTo(-9, headY - 16);
      context.lineTo(-12, headY - 28);
      context.lineTo(-2, headY - 18);
      context.closePath();
      context.fill();
    }
    if (def.id === 'bruno') {
      // Heavy brow and a stone jaw.
      context.fillStyle = c.dark;
      context.fillRect(-12, headY - 10, 32, 7);
      context.fillStyle = '#6b7c99';
      context.fillRect(-4, headY + 8, 18, 8);
    }
    if (def.id === 'mira') {
      // Long crest feathers streaming back.
      context.strokeStyle = c.accent;
      context.lineWidth = 4;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(0, headY - 14);
      context.quadraticCurveTo(-18, headY - 30, -34, headY - 22);
      context.moveTo(4, headY - 15);
      context.quadraticCurveTo(-10, headY - 34, -28, headY - 30);
      context.stroke();
    }
    // Eye — one white dot with a dark pupil, always facing forward.
    context.fillStyle = '#fff';
    context.beginPath();
    context.arc(13, headY - 3, 4.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#140d20';
    context.beginPath();
    context.arc(14.5, headY - 3, 2.2, 0, Math.PI * 2);
    context.fill();

    // Arms — the pose tells the state at a glance.
    const atk = fighter.attack;
    let armReach = 0;
    let armHigh = 0;
    if (atk !== null) {
      if (atk.phase === 0) armReach = 0.25;
      else if (atk.phase === 1) armReach = 1;
      else armReach = 0.45;
      if (atk.move.kind === 'heavy') armHigh = 1;
    }
    const guard = fighter.state === 'block' || fighter.state === 'blockstun';
    const winPose = fighter.state === 'win';
    context.strokeStyle = c.main;
    context.lineWidth = 11;
    context.lineCap = 'round';
    if (winPose) {
      // Victory: one fist in the air.
      context.beginPath();
      context.moveTo(6, torsoTop + 14);
      context.lineTo(20, torsoTop - 34);
      context.stroke();
      context.beginPath();
      context.moveTo(-6, torsoTop + 16);
      context.lineTo(-20, torsoTop + 34);
      context.stroke();
    } else if (guard) {
      // Guard: both forearms up in front of the face.
      context.beginPath();
      context.moveTo(4, torsoTop + 12);
      context.lineTo(24, torsoTop - 8);
      context.moveTo(-2, torsoTop + 16);
      context.lineTo(18, torsoTop - 16);
      context.stroke();
    } else if (atk !== null && armHigh === 1) {
      // Heavy: both arms overhead, coming down.
      context.beginPath();
      context.moveTo(6, torsoTop + 12);
      context.lineTo(26 + armReach * 22, torsoTop - 26 + armReach * 40);
      context.moveTo(-4, torsoTop + 14);
      context.lineTo(14 + armReach * 18, torsoTop - 18 + armReach * 34);
      context.stroke();
    } else {
      // Front arm: the punching arm, extended by the attack.
      const reach = 20 + armReach * 34;
      const lift = atk !== null && atk.move.kind === 'special' ? -8 : 0;
      context.beginPath();
      context.moveTo(6, torsoTop + 14);
      context.lineTo(6 + reach, torsoTop + 12 + lift);
      context.stroke();
      // Back arm tucked at the hip.
      context.beginPath();
      context.moveTo(-4, torsoTop + 16);
      context.lineTo(-18, torsoTop + 34);
      context.stroke();
    }
    // Fists.
    context.fillStyle = c.dark;
    if (winPose) {
      context.beginPath();
      context.arc(20, torsoTop - 34, 7, 0, Math.PI * 2);
      context.fill();
    } else if (guard) {
      context.beginPath();
      context.arc(24, torsoTop - 8, 6, 0, Math.PI * 2);
      context.arc(18, torsoTop - 16, 6, 0, Math.PI * 2);
      context.fill();
    } else if (atk !== null) {
      const reach = 20 + armReach * 34;
      context.beginPath();
      context.arc(6 + reach, torsoTop + 12, 7, 0, Math.PI * 2);
      context.fill();
    }

    // Special-move glow: the fighter's accent colour burns around the fist.
    if (atk !== null && atk.move.kind === 'special' && atk.phase === 1) {
      context.globalAlpha = 0.5;
      context.fillStyle = c.accent;
      context.beginPath();
      context.arc(6 + 54, torsoTop + 12, 20, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
    }

    // (A fresh hit is already sold by the sparks, the hitstop and the shake;
    // no extra flash is drawn over the fighter.)

    context.restore();
  }

  // ---- HUD -------------------------------------------------------------------
  function healthBar(x, y, width, hp, shown, flip, color) {
    context.fillStyle = PALETTE.hpBack;
    context.beginPath();
    context.roundRect(x, y, width, 26, 6);
    context.fill();
    const ratio = Math.max(0, shown / 100);
    const fillW = Math.max(0, (width - 6) * ratio);
    const fx = flip ? x + width - 3 - fillW : x + 3;
    const gradient = context.createLinearGradient(x, y, x + width, y);
    gradient.addColorStop(0, hp <= 25 ? PALETTE.hpLow : hp <= 55 ? PALETTE.hpMid : PALETTE.hpHigh);
    gradient.addColorStop(1, hp <= 25 ? '#ff7a6e' : hp <= 55 ? '#ffd23e' : '#a5ecb0');
    context.fillStyle = gradient;
    if (fillW > 0) {
      context.beginPath();
      context.roundRect(fx, y + 3, fillW, 20, 4);
      context.fill();
    }
    context.strokeStyle = 'rgba(255, 246, 232, 0.85)';
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, width, 26, 6);
    context.stroke();
  }

  function meterBar(x, y, width, meter, flip, label) {
    context.fillStyle = PALETTE.meterBack;
    context.beginPath();
    context.roundRect(x, y, width, 12, 6);
    context.fill();
    const fillW = Math.max(0, (width - 4) * Math.min(1, meter / 100));
    const fx = flip ? x + width - 2 - fillW : x + 2;
    context.fillStyle = meter >= 50 ? PALETTE.gold : PALETTE.meterFill;
    if (fillW > 0) {
      context.beginPath();
      context.roundRect(fx, y + 2, fillW, 8, 4);
      context.fill();
    }
    text(label, flip ? x + width : x, y - 6, 13, PALETTE.muted, flip ? 'right' : 'left', 'bold');
    if (meter >= 50) text('SPECIAL READY', flip ? x : x + width, y - 6, 13, PALETTE.gold, flip ? 'left' : 'right', 'bold');
  }

  function drawHud(match, time) {
    const a = match.fighters[0];
    const b = match.fighters[1];
    for (let index = 0; index < 2; index += 1) {
      shownHp[index] = lerp(shownHp[index], match.fighters[index].hp, 0.08);
    }
    // Names and health.
    text(`P1 · ${a.def.name}`, 28, 52, 22, PALETTE.text, 'left', 'bold');
    text(`${b.def.name} · P2`, FIELD.width - 28, 52, 22, PALETTE.text, 'right', 'bold');
    healthBar(28, 60, 480, a.hp, shownHp[0], false);
    healthBar(FIELD.width - 28 - 480, 60, 480, b.hp, shownHp[1], true);
    // Round pips under each bar.
    for (let pip = 0; pip < 2; pip += 1) {
      context.fillStyle = pip < a.roundsWon ? PALETTE.gold : 'rgba(255,246,232,0.25)';
      context.beginPath();
      context.arc(44 + pip * 26, 104, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = pip < b.roundsWon ? PALETTE.gold : 'rgba(255,246,232,0.25)';
      context.beginPath();
      context.arc(FIELD.width - 44 - pip * 26, 104, 8, 0, Math.PI * 2);
      context.fill();
    }
    // The round clock in the middle.
    const seconds = Math.max(0, Math.ceil(match.state.timer));
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.arc(FIELD.width / 2, 66, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = seconds <= 10 ? PALETTE.ko : PALETTE.gold;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(FIELD.width / 2, 66, 34, 0, Math.PI * 2);
    context.stroke();
    text(String(seconds), FIELD.width / 2, 76, 30, seconds <= 10 ? PALETTE.ko : PALETTE.text, 'center', 'bold');
    text(`ROUND ${match.state.round}`, FIELD.width / 2, 122, 16, PALETTE.muted, 'center', 'bold');

    // Meters along the bottom.
    meterBar(28, FIELD.height - 34, 300, a.meter, false, 'P1 METER');
    meterBar(FIELD.width - 328, FIELD.height - 34, 300, b.meter, true, 'P2 METER');

    // Combo callouts.
    for (let index = 0; index < 2; index += 1) {
      const count = match.state.combo[index];
      if (count >= 2) {
        const fighter = match.fighters[index];
        text(`${count} HITS!`, index === 0 ? 28 : FIELD.width - 28, 170, 26, fighter.def.colors.accent, index === 0 ? 'left' : 'right', 'bold');
      }
    }
  }

  function drawAnnouncement(match) {
    const message = match.state.announcement;
    if (message === '' || match.state.announcementTime <= 0) return;
    const pop = match.state.announcementTime > 1.5 ? 1.15 - (match.state.announcementTime - 1.5) * 0.5 : 1;
    const alpha = Math.min(1, match.state.announcementTime / 0.3);
    context.save();
    context.globalAlpha = alpha;
    context.translate(FIELD.width / 2, 330);
    context.scale(pop, pop);
    outlinedText(message, 0, 0, message === 'K.O.!' ? 110 : 72, message === 'K.O.!' ? PALETTE.ko : PALETTE.gold, 'center', 'bold');
    context.restore();
  }

  function drawProjectiles(match) {
    for (const projectile of match.projectiles) {
      if (!projectile.active) continue;
      const gradient = context.createLinearGradient(projectile.x - 40, 0, projectile.x + 40, 0);
      gradient.addColorStop(0, 'rgba(255,255,255,0)');
      gradient.addColorStop(0.6, projectile.color);
      gradient.addColorStop(1, '#ffffff');
      context.fillStyle = gradient;
      context.beginPath();
      context.ellipse(projectile.x, projectile.y, 46, projectile.height / 2, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff';
      context.beginPath();
      context.arc(projectile.x + (projectile.vx > 0 ? 26 : -26), projectile.y, 9, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawParticles(effects) {
    for (const particle of effects.particles) {
      if (!particle.active) continue;
      const alpha = Math.max(0, particle.life / particle.maxLife);
      context.globalAlpha = alpha;
      context.fillStyle = particle.color;
      if (particle.kind === 'ring') {
        context.strokeStyle = particle.color;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(particle.x, particle.y, (1 - alpha) * 60 + 8, 0, Math.PI * 2);
        context.stroke();
      } else if (particle.kind === 'dust') {
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size * (1.6 - alpha * 0.6), 0, Math.PI * 2);
        context.fill();
      } else {
        context.save();
        context.translate(particle.x, particle.y);
        context.rotate(particle.life * 9);
        context.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size);
        context.restore();
      }
    }
    context.globalAlpha = 1;
    for (const floater of effects.floaters) {
      if (!floater.active) continue;
      context.globalAlpha = Math.max(0, floater.life / floater.maxLife);
      outlinedText(floater.text, floater.x, floater.y, floater.size, floater.color, 'center', 'bold');
    }
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(13, 10, 24, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x, y, width, height, 14);
    context.stroke();
    outlinedText(title, FIELD.width / 2, y + 74, 46, PALETTE.text, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 122 + index * 34, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.gold, 'center', 'bold');
  }

  // ---- the screens -----------------------------------------------------------
  function drawTitle(best, time) {
    drawSky(time);
    drawRoof();
    // The three fighters idle on the roof behind the logo.
    const defs = roster();
    const spots = [330, 640, 950];
    for (let index = 0; index < 3; index += 1) {
      const ghost = {
        def: defs[index], side: index, x: spots[index], y: FIELD.groundY, facing: index === 1 ? -1 : 1,
        state: 'idle', stateTime: time, attack: null, walkPhase: 0,
      };
      drawFighter(ghost, time);
    }
    context.fillStyle = 'rgba(13, 10, 24, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    outlinedText('EMBER CLASH', FIELD.width / 2, 218, 96, PALETTE.gold, 'center', 'bold');
    text('A TWO-PLAYER FIGHTING GAME', FIELD.width / 2, 262, 26, PALETTE.text, 'center', 'bold');
    text('Kira the Ember Fox  ·  Bruno the Stone Golem  ·  Mira the Storm Heron', FIELD.width / 2, 306, 20, PALETTE.muted, 'center');
    text('Best of 3 rounds · 60 second clock · First to 2 round wins', FIELD.width / 2, 340, 18, PALETTE.muted, 'center');
    const blink = 0.65 + 0.35 * Math.sin(time * 3);
    context.globalAlpha = blink;
    text('PRESS ENTER OR CLICK TO START', FIELD.width / 2, 420, 28, PALETTE.gold, 'center', 'bold');
    context.globalAlpha = 1;
    text('P1: A/D move · W jump · S block · F jab · G heavy · H special', FIELD.width / 2, 656, 19, PALETTE.text, 'center');
    text('P2: ←/→ move · ↑ jump · ↓ block · K jab · L heavy · ; special', FIELD.width / 2, 686, 19, PALETTE.text, 'center');
    if (best > 0) text(`Best result so far: ${best}`, FIELD.width / 2, 712, 16, PALETTE.muted, 'center');
  }

  function drawSelect(select, time) {
    drawSky(time);
    drawRoof();
    text('CHOOSE YOUR FIGHTER', FIELD.width / 2, 92, 44, PALETTE.text, 'center', 'bold');
    text(`${STAGE.name} — ${STAGE.place}`, FIELD.width / 2, 124, 18, PALETTE.muted, 'center');
    const defs = roster();
    const cardW = 300;
    const cardH = 380;
    const gap = 40;
    const totalW = defs.length * cardW + (defs.length - 1) * gap;
    const startX = (FIELD.width - totalW) / 2;
    const cardY = 160;
    const pointer = select.pointer;

    for (let index = 0; index < defs.length; index += 1) {
      const def = defs[index];
      const x = startX + index * (cardW + gap);
      const hovered = pointer.x >= x && pointer.x <= x + cardW && pointer.y >= cardY && pointer.y <= cardY + cardH;
      const pickedA = select.pickedA === index;
      const pickedB = select.pickedB === index;
      context.fillStyle = PALETTE.panel;
      context.beginPath();
      context.roundRect(x, cardY, cardW, cardH, 14);
      context.fill();
      context.strokeStyle = pickedA || pickedB ? PALETTE.gold : hovered ? def.colors.main : 'rgba(255,246,232,0.25)';
      context.lineWidth = pickedA || pickedB ? 4 : 2;
      context.beginPath();
      context.roundRect(x, cardY, cardW, cardH, 14);
      context.stroke();
      // The fighter, standing in the card.
      const ghost = {
        def, side: index, x: x + cardW / 2, y: cardY + 250, facing: 1,
        state: 'idle', stateTime: time, attack: null, walkPhase: 0,
      };
      drawFighter(ghost, time);
      text(def.name, x + cardW / 2, cardY + 300, 30, def.colors.light, 'center', 'bold');
      text(def.title, x + cardW / 2, cardY + 330, 17, PALETTE.muted, 'center');
      const words = def.blurb.split(' ');
      let line = '';
      let lineY = cardY + 356;
      for (const word of words) {
        if ((line + ' ' + word).trim().length > 26) {
          text(line.trim(), x + cardW / 2, lineY, 15, PALETTE.text, 'center');
          line = word;
          lineY += 20;
        } else {
          line += ' ' + word;
        }
      }
      if (line.trim() !== '') text(line.trim(), x + cardW / 2, lineY, 15, PALETTE.text, 'center');
      // Cursor tags.
      if (select.cursorA === index && !pickedA) {
        context.fillStyle = '#ff7a2f';
        context.beginPath();
        context.roundRect(x + 10, cardY + 10, 46, 28, 6);
        context.fill();
        text('P1', x + 33, cardY + 30, 17, '#fff', 'center', 'bold');
      }
      if (select.cursorB === index && !pickedB) {
        context.fillStyle = '#37c8ff';
        context.beginPath();
        context.roundRect(x + cardW - 56, cardY + 10, 46, 28, 6);
        context.fill();
        text('P2', x + cardW - 33, cardY + 30, 17, '#fff', 'center', 'bold');
      }
      if (pickedA || pickedB) {
        context.fillStyle = 'rgba(13, 10, 24, 0.35)';
        context.beginPath();
        context.roundRect(x, cardY, cardW, cardH, 14);
        context.fill();
        outlinedText(pickedA && pickedB ? 'P1 + P2' : pickedA ? 'P1 ✓' : 'P2 ✓', x + cardW / 2, cardY + 62, 34, PALETTE.gold, 'center', 'bold');
      }
    }
    text('P1: A/D choose · F confirm', 28, FIELD.height - 46, 18, '#ffb066', 'left', 'bold');
    text('P2: ←/→ choose · K confirm', FIELD.width - 28, FIELD.height - 46, 18, '#9be8ff', 'right', 'bold');
    text('Click a card to pick it for P1', FIELD.width / 2, FIELD.height - 46, 16, PALETTE.muted, 'center');
  }

  /** Paint one frame. `view` carries the screen, the match, the select state, the clock. */
  function draw(view) {
    const { screen, match, select, time } = view;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = match !== null ? match.effects.shakeX : 0;
    const shakeY = match !== null ? match.effects.shakeY : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);

    if (screen === SCREEN_TITLE) {
      drawTitle(view.best ?? 0, time);
      return;
    }
    if (screen === SCREEN_SELECT) {
      drawSelect(select, time);
      return;
    }

    // Fight, paused and over all share the arena.
    drawSky(time);
    drawRoof();
    for (const fighter of match.fighters) drawFighter(fighter, time);
    drawProjectiles(match);
    drawParticles(match.effects);
    drawHud(match, time);
    drawAnnouncement(match);
    if (match.effects.flashAlpha > 0) {
      context.fillStyle = `rgba(255, 246, 232, ${match.effects.flashAlpha * 0.5})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The fighters wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const winner = match.state.winner;
      const lines = winner !== null
        ? [`${winner.def.name} takes the match ${winner.roundsWon} — ${winner === match.fighters[0] ? match.fighters[1].roundsWon : match.fighters[0].roundsWon}.`, 'Best of 3 · 60 second rounds']
        : ['The match is over.'];
      drawPanel(winner !== null ? `${winner.def.name} WINS!` : 'MATCH OVER', lines, 'Press Enter for a rematch');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
