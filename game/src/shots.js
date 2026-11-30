// The screenshot scenes behind ?shot=start|day|night|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot — gather what is
// needed, build a fire before dark, stand by it at night and swing at wolves — so
// the frame is what a real game looks like and the same seed always gives the same
// frame. The end scene plays until the game ends: seven dawns survived, or the
// whiteout wins.
import { BUILD, FIELD, NODE, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 8;
const DAY_SECONDS = 30;
const NIGHT_SECONDS = 45 + 4; // day length, then 4 s into the night — the pack is mid-approach
const END_LIMIT_SECONDS = 8 * 75;

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

/** What the autopilot still needs, in order: fire first, then food, then shelter. */
function wantedKind(state) {
  const inv = state.inv;
  const hasFire = state.structures.some((s) => s.kind === 'campfire');
  const hasShelter = state.structures.some((s) => s.kind === 'shelter');
  if (!hasFire) {
    if (inv.wood < BUILD.campfire.wood) return 'tree';
    if (inv.stone < BUILD.campfire.stone) return 'rock';
  } else if (!hasShelter && state.day >= 2) {
    if (inv.wood < BUILD.shelter.wood) return 'tree';
    if (inv.fiber < BUILD.shelter.fiber) return 'grass';
  }
  if (inv.berry < 4) return 'bush';
  if (!state.torch && inv.wood < 2) return 'tree';
  if (!state.torch && inv.fiber < 1) return 'grass';
  if (inv.wood < 10) return 'tree';
  if (inv.stone < 6) return 'rock';
  return 'bush';
}

function nearestNodeOf(state, kind) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const node of state.nodes) {
    if (!node.active || node.kind !== kind) continue;
    const d = dist(p.x, p.y, node.x, node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

function nearestWolf(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const wolf of state.wolves) {
    const d = dist(p.x, p.y, wolf.x, wolf.y);
    if (d < bestD) {
      bestD = d;
      best = wolf;
    }
  }
  return best;
}

/** One autopilot command for this step: move, gather, eat, build or swing. */
function autopilot(state) {
  const p = state.player;
  const inv = state.inv;
  const cmd = { mx: 0, my: 0, gather: false, eat: false, build: null, click: null, moveTarget: null };
  const hasFire = state.structures.some((s) => s.kind === 'campfire');
  const fire = state.structures.find((s) => s.kind === 'campfire');

  if (inv.berry > 0 && p.hunger < 45) cmd.eat = true;

  // A wolf in spear range gets swung at, whatever else is happening.
  const wolf = nearestWolf(state);
  if (wolf && dist(p.x, p.y, wolf.x, wolf.y) < PLAYER.attackRange) {
    cmd.click = { x: wolf.x, y: wolf.y };
    return cmd;
  }

  // Build the moment the resources are in hand.
  if (!hasFire && inv.wood >= BUILD.campfire.wood && inv.stone >= BUILD.campfire.stone) {
    cmd.build = 'campfire';
    return cmd;
  }
  const hasShelter = state.structures.some((s) => s.kind === 'shelter');
  if (hasFire && !hasShelter && state.day >= 2 && inv.wood >= BUILD.shelter.wood && inv.fiber >= BUILD.shelter.fiber) {
    cmd.build = 'shelter';
    return cmd;
  }
  if (hasFire && !state.torch && inv.wood >= BUILD.torch.wood && inv.fiber >= BUILD.torch.fiber && state.day >= 2) {
    cmd.build = 'torch';
    return cmd;
  }

  // Night without a fire: chase wood and stone, nothing else matters.
  // Night with a fire: stand by it and wait for the wolves to come to the spear.
  let target = null;
  if (state.night && fire) {
    const dFire = dist(p.x, p.y, fire.x, fire.y);
    if (dFire > 110) target = { x: fire.x, y: fire.y };
    else if (wolf) target = { x: wolf.x, y: wolf.y };
    else {
      cmd.mx = 0;
      cmd.my = 0;
      return cmd;
    }
  } else {
    const kind = wantedKind(state);
    const node = nearestNodeOf(state, kind) || nearestNodeOf(state, 'tree');
    if (node) {
      const d = dist(p.x, p.y, node.x, node.y) - NODE[node.kind].radius;
      if (d < PLAYER.gatherRange) {
        cmd.gather = true;
        return cmd;
      }
      target = { x: node.x, y: node.y };
    }
  }
  if (target) {
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const len = Math.max(0.001, Math.sqrt(dx * dx + dy * dy));
    cmd.mx = dx / len;
    cmd.my = dy / len;
  }
  return cmd;
}

/** Advance the world `seconds` of game time under the autopilot; stop early on game over. */
function playFor(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(world.state));
    if (events & EVENT_OVER) return true;
  }
  return false;
}

/** Walk the player to the campfire and stand by it, for a cover frame with the hero by the flame. */
function walkToFire(world, seconds) {
  const fire = world.state.structures.find((s) => s.kind === 'campfire');
  if (!fire) return;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const p = world.state.player;
    const dx = fire.x - p.x;
    const dy = fire.y - p.y;
    const len = Math.max(0.001, Math.sqrt(dx * dx + dy * dy));
    if (len < 60) break;
    world.step(STEP, { mx: dx / len, my: dy / len, gather: false, eat: false, build: null, click: null, moveTarget: null });
  }
}

/**
 * Set `world` to the named scene (start, day, night or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'day' && name !== 'night' && name !== 'end') {
    playFor(world, START_SECONDS);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'day') {
    playFor(world, DAY_SECONDS);
    walkToFire(world, 4);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    playFor(world, NIGHT_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  playFor(world, END_LIMIT_SECONDS);
  const over = world.state.over !== null;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.day };
}
