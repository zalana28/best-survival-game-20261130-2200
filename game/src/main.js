// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the world. ?shot=start|day|night|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, DAY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_EAT, EVENT_HIT, EVENT_NIGHT, EVENT_OVER, EVENT_WOLF } from './world.js';
import {
  ACTION_BUILD_FIRE, ACTION_BUILD_SHELTER, ACTION_BUILD_TORCH, ACTION_CONFIRM,
  ACTION_EAT, ACTION_GATHER, ACTION_PAUSE, createInput,
} from './input.js';
import { sfx, unlockAudio } from './sound.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
// Test hook: the playtest drives and reads the live game through this handle.
window.__whiteout = { world, get state() { return world.state; } };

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
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  const dark = world.darkness();
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.state.elapsed, dark);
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
  let moveTarget = null;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    unlockAudio();
    world.reset();
    moveTarget = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Day 1. Gather wood, stone and berries before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const days = world.state.over === 'win' ? DAY.daysToWin : world.state.day;
    if (days > best) {
      best = days;
      saveBest(best);
    }
    if (world.state.over === 'win') sfx.win();
    announce(world.state.over === 'win'
      ? `You survived. Score ${world.state.score}.`
      : `Game over on day ${world.state.day}. Score ${world.state.score}. Best day ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const clicks = input.takeClicks();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      // A click on the title or end screen starts the game; a click in play is a
      // gather / attack / move order, handled below.
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        return;
      }
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    // One click a frame is enough: the first queued click is this frame's order.
    const click = clicks.length > 0 ? renderer.toField(clicks[0].x, clicks[0].y) : null;
    const cmd = {
      mx: 0, my: 0, gather: false, eat: false, build: null, click, moveTarget,
    };
    const dir = input.direction();
    cmd.mx = dir.x;
    cmd.my = dir.y;
    if (actions & ACTION_EAT) cmd.eat = true;
    if (actions & ACTION_GATHER) cmd.gather = true;
    if (actions & ACTION_BUILD_FIRE) cmd.build = 'campfire';
    else if (actions & ACTION_BUILD_SHELTER) cmd.build = 'shelter';
    else if (actions & ACTION_BUILD_TORCH) cmd.build = 'torch';
    const events = world.step(STEP, cmd);
    moveTarget = cmd.moveTarget;
    if (events & EVENT_HIT) {
      sfx.hurt();
      announce(world.state.player.health <= 25 ? 'Hit. Health critical.' : 'A wolf bites you.');
    }
    if (events & EVENT_EAT) sfx.eat();
    if (events & EVENT_WOLF) sfx.wolf();
    if (events & EVENT_NIGHT) announce(`Night ${world.state.day}. Wolves are out.`);
    if (events & EVENT_OVER) endGame();
  }

  function stepTitle() {
    // The title screen's backdrop: the world idles, nothing can hurt the player.
    world.idle(STEP);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE) {
      const actions = input.takeActions();
      if (actions & ACTION_CONFIRM) {
        startGame();
      } else {
        while (accumulator >= STEP) {
          stepTitle();
          accumulator -= STEP;
        }
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        handleActions();
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PAUSED) {
      const actions = input.takeActions();
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      accumulator = 0;
    } else if (screen === SCREEN_OVER) {
      const actions = input.takeActions();
      if (actions & ACTION_CONFIRM) startGame();
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.state.elapsed, world.darkness());
  }

  // Leaving the tab pauses a running game rather than letting the wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Whiteout. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
