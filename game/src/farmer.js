// The farmer: a four-state chaser with no drawing and no browser in it.
//   patrol — trails the turkey at a comfortable gap, knife at his side.
//   chase  — the turkey stumbled or was hit: he breaks into a run, knife raised,
//            and the gap closes fast until the timer runs out.
//   search — the turkey hid in a haystack or barrel: he walks to the spot, stops,
//            and sniffs around with a "?" over his head, then gives up.
//   corner — the gap closed to nothing: he grabs the turkey. The world then takes
//            a life and the turkey breaks free with a head start.
import { FARMER, TURKEY } from './config.js';

export const FARMER_PATROL = 'patrol';
export const FARMER_CHASE = 'chase';
export const FARMER_SEARCH = 'search';
export const FARMER_CORNER = 'corner';

export const FARMER_EVENT_CORNER_DONE = 1;
export const FARMER_EVENT_SEARCH_DONE = 2;

export function createFarmer() {
  const farmer = {
    state: FARMER_PATROL,
    /** Pixels between the turkey and the farmer; small means danger. */
    gap: FARMER.startGap,
    /** The farmer's own x, so he can walk to a hiding spot on his own. */
    x: TURKEY.x - FARMER.startGap,
    timer: 0,
    spotX: 0,
    /** Which way he looks while searching: -1 and 1 alternate. */
    lookDir: 1,
    lookTimer: 0,
    /** Walk/run cycle phase, in seconds. */
    animTime: 0,
    /** How fast he walks while searching, px/s. */
    searchWalk: 230,
  };

  function reset() {
    farmer.state = FARMER_PATROL;
    farmer.gap = FARMER.startGap;
    farmer.x = TURKEY.x - FARMER.startGap;
    farmer.timer = 0;
    farmer.animTime = 0;
  }

  /** The turkey stumbled or was hit: he smells dinner and runs. */
  function spotTurkey() {
    if (farmer.state === FARMER_CORNER) return;
    if (farmer.state !== FARMER_CHASE) farmer.timer = FARMER.chaseSeconds;
    else farmer.timer = Math.min(FARMER.chaseSeconds, farmer.timer + 0.8);
    farmer.state = FARMER_CHASE;
  }

  /** The turkey vanished into a hiding spot: walk over and sniff around it. */
  function loseTurkey(spotX) {
    if (farmer.state === FARMER_CORNER) return;
    farmer.state = FARMER_SEARCH;
    farmer.spotX = spotX;
    farmer.timer = FARMER.searchSeconds;
    farmer.lookDir = 1;
    farmer.lookTimer = 0;
  }

  /**
   * One fixed step. `turkeyX` is where the turkey stands, `turkeyHidden` whether it
   * is tucked away in a hiding spot. Returns FARMER_EVENT_* flags.
   */
  function step(dt, turkeyX, turkeyHidden) {
    let events = 0;
    farmer.animTime += dt * (farmer.state === FARMER_CHASE ? 2.2 : 1);
    if (farmer.state === FARMER_PATROL) {
      farmer.gap += (FARMER.patrolGap - farmer.gap) * Math.min(1, FARMER.patrolDrift * dt / FARMER.patrolGap);
      farmer.x = turkeyX - farmer.gap;
    } else if (farmer.state === FARMER_CHASE) {
      // He runs the turkey down — but a chase alone never closes the gap to a
      // catch: the floor keeps one stumble from costing a life by itself.
      farmer.gap = Math.max(FARMER.chaseFloor, farmer.gap - FARMER.chaseClose * dt);
      farmer.x = turkeyX - farmer.gap;
      farmer.timer -= dt;
      if (farmer.timer <= 0) farmer.state = FARMER_PATROL;
    } else if (farmer.state === FARMER_SEARCH) {
      const target = farmer.spotX;
      const dx = target - farmer.x;
      if (Math.abs(dx) > 6) {
        farmer.x += Math.sign(dx) * Math.min(Math.abs(dx), farmer.searchWalk * dt);
      } else {
        farmer.timer -= dt;
        farmer.lookTimer -= dt;
        if (farmer.lookTimer <= 0) {
          farmer.lookDir = -farmer.lookDir;
          farmer.lookTimer = 0.55;
        }
        if (farmer.timer <= 0) {
          farmer.state = FARMER_PATROL;
          farmer.gap = FARMER.afterSearchGap;
          farmer.x = turkeyX - farmer.gap;
          events |= FARMER_EVENT_SEARCH_DONE;
        }
      }
      farmer.gap = turkeyX - farmer.x;
    } else if (farmer.state === FARMER_CORNER) {
      farmer.timer -= dt;
      farmer.x = turkeyX - farmer.gap;
      if (farmer.timer <= 0) {
        farmer.state = FARMER_PATROL;
        farmer.gap = FARMER.afterSearchGap;
        farmer.x = turkeyX - farmer.gap;
        events |= FARMER_EVENT_CORNER_DONE;
      }
    }
    // A visible turkey with no gap left is cornered — unless he is hidden.
    if (!turkeyHidden && farmer.state !== FARMER_CORNER && farmer.gap <= FARMER.catchGap) {
      farmer.state = FARMER_CORNER;
      farmer.timer = 0.9;
    }
    return events;
  }

  return { state: farmer, reset, spotTurkey, loseTurkey, step };
}
