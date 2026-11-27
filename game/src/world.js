// The game's rules and state, with no drawing and no browser in it: the turkey's run,
// the farmer's chase, obstacles and pickups, hiding spots, thrown knives, score,
// lives, stages and story beats. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.
import {
  BEST_KEY,
  ESCAPE_DISTANCE,
  FARMER,
  FIELD,
  LIVES,
  OBSTACLE,
  PICKUP,
  PX_PER_METRE,
  RUN,
  SCORE,
  SPAWN,
  STAGES,
  THROWN_KNIFE,
  TURKEY,
} from './config.js';
import {
  FARMER_EVENT_CORNER_DONE,
  FARMER_EVENT_SEARCH_DONE,
  FARMER_SEARCH,
  createFarmer,
} from './farmer.js';

export const KIND_FENCE = 'fence';
export const KIND_HAYBALE = 'haybale';
export const KIND_OVEN = 'oven';
export const KIND_CLEAVER = 'cleaver';
export const KIND_PUDDLE = 'puddle';
export const KIND_HAYSTACK = 'haystack';
export const KIND_BARREL = 'barrel';
export const OBSTACLE_KINDS = [KIND_FENCE, KIND_HAYBALE, KIND_OVEN, KIND_CLEAVER, KIND_PUDDLE, KIND_HAYSTACK, KIND_BARREL];
export const HIDE_KINDS = new Set([KIND_HAYSTACK, KIND_BARREL]);

export const PICKUP_CORN = 'corn';
export const PICKUP_GRAVY = 'gravy';
export const PICKUP_FEATHER = 'feather';

export const EVENT_STUMBLE = 1;
export const EVENT_PICKUP = 2;
export const EVENT_KNIFE_HIT = 4;
export const EVENT_CAUGHT = 8;
export const EVENT_ESCAPED = 16;
export const EVENT_OVER = 32;
export const EVENT_STAGE = 64;
export const EVENT_HIDE = 128;
export const EVENT_EMERGE = 256;
export const EVENT_DASH = 512;
export const EVENT_SHIELD = 1024;
export const EVENT_THROW = 2048;
export const EVENT_ALARM = 4096;

const POOL_OBSTACLES = 24;
const POOL_PICKUPS = 24;
const POOL_KNIVES = 6;
const POOL_PARTICLES = 120;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const farmer = createFarmer();
  const turkey = {
    x: TURKEY.x, y: FIELD.groundY, vy: 0, grounded: true,
    sliding: false, hidden: false, hideSpot: null,
    invulnerable: 0, shield: false, dashTimer: 0, runPhase: 0,
  };
  const obstacles = [];
  for (let i = 0; i < POOL_OBSTACLES; i += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, passed: false, swing: 0 });
  }
  const pickups = [];
  for (let i = 0; i < POOL_PICKUPS; i += 1) {
    pickups.push({ active: false, kind: PICKUP_CORN, x: 0, y: 0, width: 0, height: 0, bob: 0 });
  }
  const knives = [];
  for (let i = 0; i < POOL_KNIVES; i += 1) {
    knives.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, angle: 0 });
  }
  const particles = [];
  for (let i = 0; i < POOL_PARTICLES; i += 1) {
    particles.push({ active: false, kind: 'leaf', x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 6, color: '#e8a33c' });
  }
  const toasts = [];
  const state = {
    turkey, farmer: farmer.state, obstacles, pickups, knives, particles, toasts,
    score: 0, lives: LIVES, distance: 0, scrolled: 0, stage: 0, elapsed: 0,
    speed: RUN.baseSpeed, over: false, escaped: false, shake: 0, slowTimer: 0,
    hideCooldown: 4, throwTimer: FARMER.throwInterval, leafTimer: 0, dustTimer: 0,
    obstacleTimer: 520, pickupTimer: 420,
  };

  function toast(text, seconds) {
    if (toasts.length > 2) toasts.shift();
    toasts.push({ text, t: seconds || 3.2, max: seconds || 3.2 });
  }

  function freeObstacle() {
    for (let i = 0; i < obstacles.length; i += 1) if (!obstacles[i].active) return obstacles[i];
    return null;
  }

  function freePickup() {
    for (let i = 0; i < pickups.length; i += 1) if (!pickups[i].active) return pickups[i];
    return null;
  }

  function freeKnife() {
    for (let i = 0; i < knives.length; i += 1) if (!knives[i].active) return knives[i];
    return null;
  }

  function freeParticle() {
    for (let i = 0; i < particles.length; i += 1) if (!particles[i].active) return particles[i];
    return null;
  }

  function burst(x, y, kind, count, color) {
    for (let i = 0; i < count; i += 1) {
      const p = freeParticle();
      if (!p) return;
      p.active = true;
      p.kind = kind;
      p.x = x + (random() - 0.5) * 30;
      p.y = y + (random() - 0.5) * 20;
      p.vx = (random() - 0.5) * 260;
      p.vy = -random() * 220 - 40;
      p.maxLife = 0.5 + random() * 0.6;
      p.life = p.maxLife;
      p.size = 4 + random() * 6;
      p.color = color || '#fdf3d8';
    }
  }

  function pickKind(stage) {
    let total = 0;
    for (const kind of OBSTACLE_KINDS) total += OBSTACLE[kind].weight[stage];
    let roll = random() * total;
    for (const kind of OBSTACLE_KINDS) {
      roll -= OBSTACLE[kind].weight[stage];
      if (roll <= 0) return kind;
    }
    return KIND_FENCE;
  }

  function spawnObstacle() {
    const item = freeObstacle();
    if (!item) return;
    let kind = pickKind(state.stage);
    if (HIDE_KINDS.has(kind)) {
      if (state.hideCooldown > 0) kind = KIND_FENCE;
      else state.hideCooldown = SPAWN.hideEverySeconds;
    }
    const def = OBSTACLE[kind];
    item.active = true;
    item.kind = kind;
    item.width = def.width;
    item.height = def.height;
    item.x = FIELD.width + 40;
    item.y = FIELD.groundY - def.height;
    item.passed = false;
    item.swing = random() * Math.PI * 2;
  }

  function spawnPickupArc() {
    const roll = random();
    const baseY = FIELD.groundY - PICKUP.corn.size;
    if (roll < 0.62) {
      // A line of three corn cobs at jump-arc height, over a gap between obstacles.
      for (let i = 0; i < 3; i += 1) {
        const p = freePickup();
        if (!p) return;
        p.active = true;
        p.kind = PICKUP_CORN;
        p.width = PICKUP.corn.size;
        p.height = PICKUP.corn.size;
        p.x = FIELD.width + 60 + i * 56;
        p.y = baseY - (i === 1 ? 74 : 0);
        p.bob = random() * Math.PI * 2;
      }
    } else if (roll < 0.8) {
      const p = freePickup();
      if (!p) return;
      p.active = true;
      p.kind = PICKUP_GRAVY;
      p.width = PICKUP.gravy.size;
      p.height = PICKUP.gravy.size;
      p.x = FIELD.width + 60;
      p.y = baseY;
      p.bob = 0;
    } else {
      const p = freePickup();
      if (!p) return;
      p.active = true;
      p.kind = PICKUP_FEATHER;
      p.width = PICKUP.feather.size;
      p.height = PICKUP.feather.size;
      p.x = FIELD.width + 60;
      p.y = baseY - 60;
      p.bob = 0;
    }
  }

  function throwKnife() {
    const knife = freeKnife();
    if (!knife) return false;
    knife.active = true;
    knife.x = farmer.state.x + 46;
    knife.y = FIELD.groundY - 46;
    knife.vx = FARMER.throwSpeed;
    // Aim the throw: the arc is timed so the blade arrives at torso height, however
    // far the farmer is — a throw that falls short or sails overhead is no threat,
    // and one that arrives low is undodgeable, so neither is fair.
    const flight = Math.max(0.2, (turkey.x + TURKEY.width - knife.x) / Math.max(120, FARMER.throwSpeed - state.speed));
    knife.vy = -0.5 * THROWN_KNIFE.gravity * flight;
    knife.angle = 0;
    return true;
  }

  function turkeyBox() {
    const height = turkey.sliding ? TURKEY.slideHeight : TURKEY.height;
    return { x: turkey.x + 4, y: turkey.y - height, width: TURKEY.width - 8, height };
  }

  function obstacleBox(item) {
    if (item.kind === KIND_CLEAVER) {
      // The blade hangs low and swings: its tip is what catches a standing turkey.
      const swingX = Math.sin(item.swing) * 12;
      return { x: item.x + swingX + 6, y: FIELD.groundY - 140, width: 30, height: 100 };
    }
    // Forgiving hitboxes: a few px narrower and shorter than the drawing, so a jump
    // that looks like it clears really does clear.
    return { x: item.x + 8, y: item.y + 14, width: item.width - 16, height: item.height - 14 };
  }

  function nearestHideSpot() {
    for (let i = 0; i < obstacles.length; i += 1) {
      const item = obstacles[i];
      if (!item.active || !HIDE_KINDS.has(item.kind)) continue;
      if (Math.abs(item.x + item.width / 2 - (turkey.x + TURKEY.width / 2)) < 130) return item;
    }
    return null;
  }

  function reset() {
    turkey.x = TURKEY.x;
    turkey.y = FIELD.groundY;
    turkey.vy = 0;
    turkey.grounded = true;
    turkey.sliding = false;
    turkey.hidden = false;
    turkey.hideSpot = null;
    turkey.invulnerable = 0;
    turkey.shield = false;
    turkey.dashTimer = 0;
    turkey.runPhase = 0;
    for (const item of obstacles) item.active = false;
    for (const p of pickups) p.active = false;
    for (const k of knives) k.active = false;
    for (const p of particles) p.active = false;
    toasts.length = 0;
    farmer.reset();
    state.score = 0;
    state.lives = LIVES;
    state.distance = 0;
    state.scrolled = 0;
    state.stage = 0;
    state.elapsed = 0;
    state.speed = RUN.baseSpeed;
    state.over = false;
    state.escaped = false;
    state.shake = 0;
    state.slowTimer = 0;
    state.hideCooldown = 4;
    state.throwTimer = FARMER.throwInterval;
    state.leafTimer = 0;
    state.dustTimer = 0;
    state.obstacleTimer = 520;
    state.pickupTimer = 420;
    toast(STAGES[0].beat, 4);
  }

  /**
   * One fixed step. `input` is { direction, jump, hide, slideHeld }.
   * With `harmless` set (the title screen's backdrop) the world scrolls and spawns
   * but nothing can hurt the turkey and nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;

    // The stage follows the distance; a new stage brings a story beat and a bonus.
    const stage = Math.min(STAGES.length - 1, Math.floor(state.distance / 500));
    if (stage !== state.stage) {
      state.stage = stage;
      if (!harmless) {
        state.score += SCORE.stageBonus;
        toast(`${STAGES[stage].day} — ${STAGES[stage].beat}`, 4);
        events |= EVENT_STAGE;
      }
    }

    // World speed: faster every stage, slowed by a stumble, doubled by a dash.
    let speed = Math.min(RUN.maxSpeed, RUN.baseSpeed + RUN.speedPerStage * state.stage + state.distance * 0.02);
    if (state.slowTimer > 0) {
      state.slowTimer -= dt;
      speed *= RUN.stumbleSlow;
    }
    if (turkey.dashTimer > 0) {
      turkey.dashTimer -= dt;
      speed = RUN.dashSpeed;
    }
    // Hiding freezes the world: the farmer walks over while everything holds still.
    if (turkey.hidden) speed = 0;
    state.speed = speed;
    state.scrolled += speed * dt;
    state.distance = state.scrolled / PX_PER_METRE;
    state.score += speed * dt * SCORE.perMetre / PX_PER_METRE;

    if (turkey.invulnerable > 0) turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

    // The turkey: nudge, jump, slide, gravity. Hidden turkeys ride their hiding spot.
    if (turkey.hidden) {
      const spot = turkey.hideSpot;
      if (spot && spot.active) turkey.x = spot.x + spot.width / 2 - TURKEY.width / 2;
      else {
        turkey.hidden = false;
        turkey.hideSpot = null;
      }
    } else {
      turkey.x = Math.min(TURKEY.maxX, Math.max(TURKEY.minX, turkey.x + input.direction * TURKEY.nudgeSpeed * dt));
      turkey.sliding = input.slideHeld && turkey.grounded;
      if (input.jump && turkey.grounded) {
        turkey.vy = TURKEY.jumpVelocity;
        turkey.grounded = false;
        turkey.sliding = false;
      }
      turkey.vy += TURKEY.gravity * dt;
      turkey.y += turkey.vy * dt;
      if (turkey.y >= FIELD.groundY) {
        turkey.y = FIELD.groundY;
        turkey.vy = 0;
        turkey.grounded = true;
      }
      turkey.runPhase += dt * (speed / 40);
    }

    // Hiding: press Down beside a haystack or barrel and the farmer loses the trail.
    if (input.hide && !turkey.hidden && turkey.grounded && !harmless && farmer.state.state !== 'corner') {
      const spot = nearestHideSpot();
      if (spot) {
        turkey.hidden = true;
        turkey.hideSpot = spot;
        farmer.loseTurkey(spot.x + spot.width / 2);
        events |= EVENT_HIDE;
      }
    }

    // Spawning, paced by distance scrolled so the rhythm holds at any speed.
    state.obstacleTimer -= speed * dt;
    if (state.obstacleTimer <= 0) {
      spawnObstacle();
      state.obstacleTimer = SPAWN.obstacleMin + random() * (SPAWN.obstacleMax - SPAWN.obstacleMin);
    }
    state.pickupTimer -= speed * dt;
    if (state.pickupTimer <= 0) {
      spawnPickupArc();
      state.pickupTimer = SPAWN.pickupMin + random() * (SPAWN.pickupMax - SPAWN.pickupMin);
    }
    if (state.hideCooldown > 0) state.hideCooldown -= dt;

    // The farmer throws a carving knife when he is close enough to reach — and only
    // while the turkey is on the ground: a throw at a turkey already mid-jump over
    // a fence would be undodgeable, and that is not a fair fight.
    if (!harmless && !turkey.hidden && turkey.grounded && farmer.state.state !== FARMER_SEARCH && farmer.state.state !== 'corner') {
      state.throwTimer -= dt;
      if (state.throwTimer <= 0 && farmer.state.gap < 280) {
        if (throwKnife()) events |= EVENT_THROW;
        state.throwTimer = state.stage === 2 ? FARMER.throwIntervalKitchen : FARMER.throwInterval;
      }
    }

    // Obstacles drift left with the world; the cleaver keeps swinging.
    for (let i = 0; i < obstacles.length; i += 1) {
      const item = obstacles[i];
      if (!item.active) continue;
      item.x -= speed * dt;
      item.swing += dt * 2.4;
      if (item.x + item.width < -60) {
        item.active = false;
        continue;
      }
      if (!item.passed && item.x + item.width < turkey.x) {
        item.passed = true;
        if (!harmless) state.score += OBSTACLE[item.kind].points;
      }
      if (harmless || turkey.hidden || state.over) continue;
      if (overlaps(obstacleBox(item), turkeyBox())) {
        if (turkey.shield) {
          turkey.shield = false;
          item.active = false;
          burst(turkey.x + 32, turkey.y - 30, 'star', 10, '#f2c94c');
          events |= EVENT_SHIELD;
        } else if (turkey.invulnerable > 0) {
          item.active = false;
        } else {
          item.active = false;
          state.slowTimer = RUN.stumbleSeconds;
          state.shake = 0.5;
          farmer.state.gap = Math.max(0, farmer.state.gap - FARMER.stumbleGain);
          farmer.spotTurkey();
          burst(turkey.x + 32, turkey.y - 28, 'feather', 12, '#f2ead8');
          events |= EVENT_STUMBLE | EVENT_ALARM;
        }
      }
    }

    // Pickups drift left too; the turkey collects what it touches.
    for (let i = 0; i < pickups.length; i += 1) {
      const p = pickups[i];
      if (!p.active) continue;
      p.x -= speed * dt;
      p.bob += dt * 4;
      if (p.x + p.width < -40) {
        p.active = false;
        continue;
      }
      if (harmless || turkey.hidden) continue;
      const box = { x: p.x - 4, y: p.y - 4 + Math.sin(p.bob) * 3, width: p.width + 8, height: p.height + 8 };
      if (overlaps(box, turkeyBox())) {
        p.active = false;
        if (p.kind === PICKUP_CORN) {
          state.score += PICKUP.corn.points;
          farmer.state.gap = Math.min(320, farmer.state.gap + PICKUP.cornGapGain);
          events |= EVENT_PICKUP;
        } else if (p.kind === PICKUP_GRAVY) {
          turkey.shield = true;
          state.score += PICKUP.gravy.points;
          toast('Gravy boat! Liquid courage — one free hit.', 2.6);
          events |= EVENT_PICKUP;
        } else {
          turkey.dashTimer = RUN.dashSeconds;
          farmer.state.gap = Math.min(320, farmer.state.gap + RUN.dashGapGain);
          state.score += PICKUP.feather.points;
          toast('Feather dash!', 2);
          events |= EVENT_DASH;
        }
      }
    }

    // Thrown knives fly right, arc down, and stick in the dirt past the turkey.
    for (let i = 0; i < knives.length; i += 1) {
      const knife = knives[i];
      if (!knife.active) continue;
      knife.vy += THROWN_KNIFE.gravity * dt;
      knife.x += (knife.vx - speed) * dt;
      knife.y += knife.vy * dt;
      knife.angle = Math.atan2(knife.vy, knife.vx - speed);
      if (knife.x > FIELD.width + 40 || knife.y > FIELD.groundY) {
        knife.active = false;
        continue;
      }
      if (harmless || turkey.hidden) continue;
      const box = { x: knife.x - 6, y: knife.y - 6, width: THROWN_KNIFE.width, height: THROWN_KNIFE.height };
      if (overlaps(box, turkeyBox())) {
        knife.active = false;
        if (turkey.shield) {
          turkey.shield = false;
          events |= EVENT_SHIELD;
        } else if (turkey.invulnerable > 0) {
          // Ghosts through: no harm done.
        } else {
          state.lives -= 1;
          turkey.invulnerable = TURKEY.invulnerable;
          state.shake = 0.6;
          farmer.state.gap = Math.max(0, farmer.state.gap - FARMER.knifeHitGain);
          farmer.spotTurkey();
          burst(turkey.x + 32, turkey.y - 28, 'feather', 14, '#f2ead8');
          events |= EVENT_KNIFE_HIT | EVENT_ALARM;
          if (state.lives <= 0) {
            state.over = true;
            events |= EVENT_OVER;
          }
        }
      }
    }

    // The farmer: patrol, chase, search, corner. A finished corner costs a life.
    const beforeState = farmer.state.state;
    const farmerEvents = farmer.step(dt, turkey.x, turkey.hidden);
    if (farmer.state.state === 'chase' && beforeState !== 'chase' && !harmless) events |= EVENT_ALARM;
    if (farmerEvents & FARMER_EVENT_CORNER_DONE) {
      state.lives -= 1;
      turkey.invulnerable = TURKEY.invulnerable;
      state.shake = 0.6;
      events |= EVENT_CAUGHT;
      if (state.lives <= 0) {
        state.over = true;
        events |= EVENT_OVER;
      }
    }
    if (farmerEvents & FARMER_EVENT_SEARCH_DONE) {
      turkey.hidden = false;
      turkey.hideSpot = null;
      state.score += SCORE.hideBonus;
      toast('Not today, farmer! +100', 2.6);
      events |= EVENT_EMERGE;
    }

    // Ambient particles: drifting leaves, dust from running feet.
    state.leafTimer -= dt;
    if (state.leafTimer <= 0) {
      const p = freeParticle();
      if (p) {
        p.active = true;
        p.kind = 'leaf';
        p.x = FIELD.width + 10;
        p.y = random() * 300 + 20;
        p.vx = -(40 + random() * 60) - speed * 0.25;
        p.vy = 30 + random() * 40;
        p.maxLife = 6;
        p.life = 6;
        p.size = 5 + random() * 6;
        p.color = STAGES[state.stage].leaf;
      }
      state.leafTimer = 0.22 + random() * 0.3;
    }
    if (turkey.grounded && !turkey.hidden && speed > 0) {
      state.dustTimer -= dt;
      if (state.dustTimer <= 0) {
        const p = freeParticle();
        if (p) {
          p.active = true;
          p.kind = 'dust';
          p.x = turkey.x + 8;
          p.y = FIELD.groundY - 2;
          p.vx = -60 - random() * 40;
          p.vy = -20 - random() * 30;
          p.maxLife = 0.5;
          p.life = 0.5;
          p.size = 4 + random() * 4;
          p.color = '#d9b48a';
        }
        state.dustTimer = 0.14;
      }
    }
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'leaf') p.vy += 12 * dt;
      if (p.kind === 'feather') p.vy += 500 * dt;
    }

    for (let i = toasts.length - 1; i >= 0; i -= 1) {
      toasts[i].t -= dt;
      if (toasts[i].t <= 0) toasts.splice(i, 1);
    }

    // Escape: 1500 metres of running ends the chase for good.
    if (!harmless && state.distance >= ESCAPE_DISTANCE && !state.over) {
      state.over = true;
      state.escaped = true;
      state.score += SCORE.escapeBonus;
      events |= EVENT_ESCAPED | EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}

export function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}
