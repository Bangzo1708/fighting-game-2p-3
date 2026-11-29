// Feel: the sparks, dust, floating damage numbers and screen shake that make a hit
// land, plus the two clocks the match leans on — hitstop (the world freezes for a few
// frames after a connect) and slow motion (the long fall after a K.O.). Particles are
// pooled and allocated once; nothing here allocates while a fight is running.

import { FIELD } from './config.js';

const MAX_PARTICLES = 220;
const MAX_FLOATERS = 24;

/** One spark, ember or dust mote. */
function makeParticle() {
  return { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#fff', gravity: 0, kind: 'spark' };
}

/** One floating number or word, rising and fading. */
function makeFloater() {
  return { active: false, x: 0, y: 0, text: '', life: 0, maxLife: 1, color: '#fff', size: 24 };
}

export function createEffects(random) {
  const particles = [];
  for (let index = 0; index < MAX_PARTICLES; index += 1) particles.push(makeParticle());
  const floaters = [];
  for (let index = 0; index < MAX_FLOATERS; index += 1) floaters.push(makeFloater());

  let hitstop = 0;
  let slowmo = 0;
  let slowmoScale = 1;
  let shake = 0;
  let flash = 0;

  function freeParticle() {
    for (const particle of particles) if (!particle.active) return particle;
    return null;
  }

  function freeFloater() {
    for (const floater of floaters) if (!floater.active) return floater;
    return null;
  }

  /** A burst of sparks where a fist meets a jaw. */
  function sparks(x, y, color, count, power) {
    for (let index = 0; index < count; index += 1) {
      const particle = freeParticle();
      if (particle === null) return;
      const angle = random() * Math.PI * 2;
      const speed = power * (0.35 + random() * 0.65);
      particle.active = true;
      particle.kind = 'spark';
      particle.x = x;
      particle.y = y;
      particle.vx = Math.cos(angle) * speed;
      particle.vy = Math.sin(angle) * speed - 60;
      particle.maxLife = 0.28 + random() * 0.22;
      particle.life = particle.maxLife;
      particle.size = 2 + random() * 4;
      particle.color = random() < 0.3 ? '#ffffff' : color;
      particle.gravity = 900;
    }
  }

  /** One soft ring that blooms out from a blocked hit, plus a few cold sparks. */
  function blockRing(x, y, color) {
    const ring = freeParticle();
    if (ring !== null) {
      ring.active = true;
      ring.kind = 'ring';
      ring.x = x;
      ring.y = y;
      ring.vx = 0;
      ring.vy = 0;
      ring.maxLife = 0.3;
      ring.life = 0.3;
      ring.size = 3;
      ring.color = color;
      ring.gravity = 0;
    }
    sparks(x, y, color, 6, 200);
  }

  /** Dust kicked up by a landing, a dash or a slammed foot. */
  function dust(x, y, count) {
    for (let index = 0; index < count; index += 1) {
      const particle = freeParticle();
      if (particle === null) return;
      particle.active = true;
      particle.kind = 'dust';
      particle.x = x + (random() - 0.5) * 46;
      particle.y = y - random() * 6;
      particle.vx = (random() - 0.5) * 120;
      particle.vy = -20 - random() * 50;
      particle.maxLife = 0.4 + random() * 0.3;
      particle.life = particle.maxLife;
      particle.size = 4 + random() * 6;
      particle.color = '#8d7fb5';
      particle.gravity = -40;
    }
  }

  /** A damage number (or a word like BLOCK) that floats up and fades. */
  function floatText(x, y, text, color, size) {
    const floater = freeFloater();
    if (floater === null) return;
    floater.active = true;
    floater.x = x;
    floater.y = y;
    floater.text = text;
    floater.color = color;
    floater.size = size ?? 26;
    floater.maxLife = 0.9;
    floater.life = 0.9;
  }

  /** Freeze the world for `seconds` — the hitstop after a connect. */
  function addHitstop(seconds) {
    hitstop = Math.max(hitstop, seconds);
  }

  /** Slow the world to `scale` speed for `seconds` — the long K.O. fall. */
  function addSlowmo(seconds, scale) {
    slowmo = Math.max(slowmo, seconds);
    slowmoScale = scale;
  }

  function addShake(amount) {
    shake = Math.min(16, shake + amount);
  }

  function addFlash(amount) {
    flash = Math.min(1, flash + amount);
  }

  function step(dt) {
    if (hitstop > 0) hitstop -= dt;
    if (slowmo > 0) slowmo -= dt;
    else slowmoScale = 1;
    shake = Math.max(0, shake - dt * 34);
    flash = Math.max(0, flash - dt * 2.2);
    for (const particle of particles) {
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.vy += particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      if (particle.y > FIELD.groundY + 4) {
        particle.y = FIELD.groundY + 4;
        particle.vy = 0;
      }
    }
    for (const floater of floaters) {
      if (!floater.active) continue;
      floater.life -= dt;
      if (floater.life <= 0) {
        floater.active = false;
        continue;
      }
      floater.y -= 46 * dt;
    }
  }

  return {
    particles,
    floaters,
    sparks,
    blockRing,
    dust,
    floatText,
    addHitstop,
    addSlowmo,
    addShake,
    addFlash,
    step,
    get frozen() {
      return hitstop > 0;
    },
    get timeScale() {
      return slowmo > 0 ? slowmoScale : 1;
    },
    get shakeX() {
      return shake === 0 ? 0 : (random() - 0.5) * shake;
    },
    get shakeY() {
      return shake === 0 ? 0 : (random() - 0.5) * shake * 0.7;
    },
    get flashAlpha() {
      return flash;
    },
  };
}
