// The screenshot scenes behind ?shot=title|play|kitchen|end. Each one plays the real
// rules forward from a fresh world, steered by an autopilot that jumps, slides and
// hides like a careful player, and stops at a chosen moment — so the frame is what a
// real run looks like and the same seed always gives the same frame.
import { FIELD, STEP, TURKEY } from './config.js';
import { EVENT_OVER, KIND_CLEAVER, KIND_PUDDLE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 5;
const MAX_SECONDS = 300;
const SAMPLE_SECONDS = 1 / 30;

/** Pixels ahead the autopilot looks for trouble. */
const LOOK_AHEAD = 300;
/** How far ahead of a cleaver it starts sliding, in px of travel. */
const SLIDE_LEAD = 120;

/**
 * The autopilot's one decision per step: jump the fence, oven or puddle ahead,
 * slide under the cleaver, hide when the farmer is on top of the turkey and a
 * haystack or barrel is beside it, and slide under a thrown knife. With
 * `hideAlways` it hides at every hiding spot — the kitchen shot's staging.
 */
export function autopilot(state, hideAlways) {
  const turkey = state.turkey;
  const speed = state.speed;
  const front = turkey.x + TURKEY.width;
  let jump = false;
  let slide = false;
  let hide = false;

  if (!turkey.hidden && turkey.grounded) {
    // A thrown knife closing from the left: slide under it and skip the jump —
    // a stumble on a fence costs ground, a knife costs a life.
    for (const knife of state.knives) {
      if (!knife.active) continue;
      const approach = turkey.x + TURKEY.width - knife.x;
      if (approach > 0 && approach < 260 && knife.y > FIELD.groundY - 120) {
        return { direction: 0, jump: false, hide: false, slideHeld: true };
      }
    }
    // The nearest obstacle ahead of the turkey's nose.
    let nearest = null;
    let nearestGap = Infinity;
    for (const item of state.obstacles) {
      if (!item.active) continue;
      const gap = item.x - front;
      if (gap >= -20 && gap < nearestGap) {
        nearestGap = gap;
        nearest = item;
      }
    }
    if (nearest !== null) {
      const lead = speed * 0.25;
      if (nearest.kind === KIND_CLEAVER) {
        if (nearestGap < SLIDE_LEAD && nearestGap > -80) slide = true;
      } else if (nearest.kind === 'haystack' || nearest.kind === 'barrel') {
        // A hiding spot is for hiding, not jumping: when the farmer is close (or
        // the shot wants the stealth beat), hold still for it instead of jumping
        // over it — the jump's lead would fire just before the hide window opens.
        const wantsHide = hideAlways || state.farmer.gap < 150;
        if (wantsHide && nearestGap < 80 && nearestGap > -30) hide = true;
        else if (!wantsHide && nearestGap < lead && nearestGap > -10) jump = true;
      } else if (nearestGap < lead && nearestGap > -10) {
        jump = true;
      }
    }
    // Puddles are low: the jump above already covers them; a slide also works.
    if (nearest !== null && nearest.kind === KIND_PUDDLE && nearestGap < 60 && nearestGap > -10) {
      slide = true;
    }
  }
  return { direction: 0, jump, hide, slideHeld: slide };
}

function runSteps(world, seconds, pilot, harmless) {
  const steps = Math.floor(seconds / STEP);
  let events = 0;
  for (let i = 0; i < steps; i += 1) {
    events = world.step(STEP, pilot ? autopilot(world.state) : { direction: 0, jump: false, hide: false, slideHeld: false }, harmless === true);
    if (events & EVENT_OVER) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (title, play, kitchen or end; any other name is
 * title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'kitchen' && name !== 'end') {
    // Title backdrops run harmless: obstacles fall but nothing can hurt the turkey.
    runSteps(world, TITLE_SECONDS, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Run until the farmer is chasing hard and the turkey is mid-jump over an oven,
    // or 150 seconds in — whichever comes first, so the cover shows the chase.
    // Ovens live in the later stages, so the search may run long.
    const maxSteps = Math.floor(150 / STEP);
    for (let i = 0; i < maxSteps; i += 1) {
      const events = world.step(STEP, autopilot(world.state), false);
      if (events & EVENT_OVER) break;
      const s = world.state;
      const chasing = s.farmer.state === 'chase' && s.farmer.gap < 90;
      const airborne = !s.turkey.grounded;
      // The turkey's feet part-way up its jump, not at the apex: the frame should
      // read as clearing the oven, not flying past the moon.
      const feet = FIELD.groundY - s.turkey.y;
      const justOver = feet > 60 && feet < 230;
      let overOven = false;
      for (const item of s.obstacles) {
        if (item.active && item.kind === 'oven' && item.x < s.turkey.x + 80 && item.x + item.width > s.turkey.x) {
          overOven = true;
          break;
        }
      }
      if (chasing && airborne && justOver && overOven && s.elapsed > 8) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'kitchen') {
    // Run until the kitchen stage, the turkey hidden in a barrel while the farmer
    // sniffs around it — the stealth beat, in the third stage's warm light. The
    // pilot hides at every barrel once the kitchen starts, so the moment arrives.
    const maxSteps = Math.floor(MAX_SECONDS / STEP);
    for (let i = 0; i < maxSteps; i += 1) {
      const s = world.state;
      const events = world.step(STEP, autopilot(s, s.stage === 2), false);
      if (events & EVENT_OVER) break;
      // Break once the farmer has walked up to the barrel and stands sniffing at
      // it — not the instant the turkey ducks in, while he is still far away.
      const spot = s.turkey.hideSpot;
      const arrived = spot && Math.abs(s.farmer.x - (spot.x + spot.width / 2)) < 40;
      if (s.stage === 2 && s.turkey.hidden && s.farmer.state === 'search' && arrived) break;
    }
    return { screen: SCREEN_PLAY, best: Math.floor(world.state.score) };
  }
  // end: play to the escape — the autopilot that survives 1500 m wins the run.
  runSteps(world, MAX_SECONDS, true);
  const over = world.state.lives === 0 || world.state.escaped;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
