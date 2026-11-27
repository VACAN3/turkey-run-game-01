// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the run. ?shot=title|play|kitchen|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  EVENT_ALARM,
  EVENT_CAUGHT,
  EVENT_DASH,
  EVENT_EMERGE,
  EVENT_ESCAPED,
  EVENT_HIDE,
  EVENT_KNIFE_HIT,
  EVENT_OVER,
  EVENT_PICKUP,
  EVENT_SHIELD,
  EVENT_STAGE,
  EVENT_STUMBLE,
  EVENT_THROW,
  createWorld,
  readBest,
  saveBest,
} from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_HIDE,
  ACTION_JUMP,
  ACTION_MUTE,
  ACTION_PAUSE,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
/** The pause and mute buttons, in playfield coordinates (see render.js drawHud). */
const PAUSE_BUTTON = { x: 1192, y: 16, width: 18, height: 18 };
const MUTE_BUTTON = { x: 1228, y: 14, width: 28, height: 22 };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

// Surface load errors to the screenshot driver, instead of failing silently.
window.addEventListener('error', (event) => {
  window.__shotError = String(event.message || event.error || 'unknown error');
});

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world);
  // Paint twice, synchronously: a staged scene needs no animation frame, and a
  // headless page may never fire one.
  renderer.draw(world.state, scene.screen, scene.best, audio.isMuted());
  renderer.draw(world.state, scene.screen, scene.best, audio.isMuted());
  window.__shotReady = true;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  /** Jump/hide presses read this frame, spent by the next simulation step. */
  let pendingGameActions = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.gobble();
    announce(`Playing. ${LIVES} lives. Escape 1500 metres.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = Math.floor(world.state.score);
      saveBest(best);
    }
    if (world.state.escaped) audio.win();
    else audio.caught();
    announce(world.state.escaped ? `Escaped! Score ${Math.floor(world.state.score)}.` : `Caught. Score ${Math.floor(world.state.score)}. Best ${best}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_STUMBLE) {
      audio.stumble();
      announce('Stumble! The farmer gains.');
    }
    if (events & EVENT_KNIFE_HIT) {
      audio.stumble();
      announce(world.state.lives === 1 ? 'Knife hit. 1 life left.' : `Knife hit. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_CAUGHT) announce(world.state.lives === 1 ? 'Caught! 1 life left.' : `Caught! ${world.state.lives} lives left.`);
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_SHIELD) audio.shield();
    if (events & EVENT_DASH) audio.dash();
    if (events & EVENT_THROW) audio.knifeThrow();
    if (events & EVENT_ALARM) audio.alarm();
    if (events & EVENT_HIDE) audio.hide();
    if (events & EVENT_EMERGE) audio.pickup();
    if (events & EVENT_STAGE) audio.gobble();
    if (events & EVENT_ESCAPED) announce('Escaped! You made it to the woods.');
  }

  function inButton(point, button) {
    return point.x >= button.x && point.x <= button.x + button.width && point.y >= button.y && point.y <= button.y + button.height;
  }

  function handleActions(actions, clicks) {
    let clickedPause = false;
    let clickedMute = false;
    for (const click of clicks) {
      const point = renderer.fieldPoint(click.x, click.y);
      if (inButton(point, PAUSE_BUTTON)) clickedPause = true;
      else if (inButton(point, MUTE_BUTTON)) clickedMute = true;
    }
    if (clickedMute || actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (clickedPause && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      // A click on the pause button must not also start the game.
      if (!clickedPause && !clickedMute) startGame();
    } else if ((actions & ACTION_PAUSE || clickedPause) && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if ((actions & (ACTION_PAUSE | ACTION_CONFIRM)) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    // Gameplay presses are spent by the next simulation step, not here.
    if (screen === SCREEN_PLAY) pendingGameActions |= actions & (ACTION_JUMP | ACTION_HIDE);
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { direction: 0, jump: false, hide: false, slideHeld: false }, true);
      return;
    }
    const wasGrounded = world.state.turkey.grounded;
    const gameActions = pendingGameActions;
    pendingGameActions = 0;
    const events = world.step(
      STEP,
      {
        direction: input.direction(),
        jump: Boolean(gameActions & ACTION_JUMP),
        hide: Boolean(gameActions & ACTION_HIDE),
        slideHeld: input.slideHeld(),
      },
      false,
    );
    // The jump sound only when the jump actually left the ground.
    if (gameActions & ACTION_JUMP && wasGrounded && !world.state.turkey.grounded) audio.jump();
    handleEvents(events);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Actions are taken once per frame, here, and shared with the step below.
    handleActions(input.takeActions(), input.takeClicks());
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, audio.isMuted());
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch the
  // turkey unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  // Any first gesture wakes the audio context.
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  announce('Gobble Run. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
