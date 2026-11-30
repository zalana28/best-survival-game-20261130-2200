// The game's rules and state, with no drawing and no browser in it: the player, the
// tundra's nodes, the structures, the wolves, the day-night cycle and the blizzard.
// step() advances one fixed step from one command and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns, and every random choice comes
// from the seeded generator, so the same seed always plays the same game.
import {
  BLIZZARD, BUILD, DAY, DRAIN, EAT, FIELD, NODE, PLAYER, REGROW, SPAWN, WOLF,
} from './config.js';
import { createRandom } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_GATHER = 2;
export const EVENT_BUILD = 4;
export const EVENT_EAT = 8;
export const EVENT_OVER = 16;
export const EVENT_WOLF = 32;
export const EVENT_DAWN = 64;
export const EVENT_NIGHT = 128;

const DAY_LENGTH = DAY.daySeconds + DAY.nightSeconds;
const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(seed) {
  let random = createRandom(seed);
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2, facing: -Math.PI / 2,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger, warmth: PLAYER.maxWarmth,
    attackCd: 0, hurtFlash: 0, swing: 0,
  };
  const inv = { wood: 0, stone: 0, berry: 0, fiber: 0 };
  const nodes = [];
  const structures = [];
  const wolves = [];
  const state = {
    player, inv, nodes, structures, wolves,
    day: 1, timeInDay: 0, night: false,
    blizzard: false, blizzardUntil: 0, blizzardNext: 0,
    torch: false, over: null, overReason: '',
    elapsed: 0, gathered: 0, built: 0, kills: 0, eaten: 0,
    score: 0, best: 0, log: [],
  };

  function say(text) {
    state.log.push(text);
    if (state.log.length > 4) state.log.shift();
  }

  function scatterNodes() {
    nodes.length = 0;
    const kinds = [];
    for (let i = 0; i < SPAWN.trees; i += 1) kinds.push('tree');
    for (let i = 0; i < SPAWN.rocks; i += 1) kinds.push('rock');
    for (let i = 0; i < SPAWN.bushes; i += 1) kinds.push('bush');
    for (let i = 0; i < SPAWN.grass; i += 1) kinds.push('grass');
    for (const kind of kinds) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 20; tries += 1) {
        x = 60 + random() * (FIELD.width - 120);
        y = 90 + random() * (FIELD.height - 170);
        if (dist(x, y, player.x, player.y) > 130) break;
      }
      const def = NODE[kind];
      nodes.push({ kind, x, y, hits: def.hits, maxHits: def.hits, active: true, regrowIn: 0 });
    }
  }

  function reset() {
    random = createRandom(seed);
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.facing = -Math.PI / 2;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.warmth = PLAYER.maxWarmth;
    player.attackCd = 0;
    player.hurtFlash = 0;
    player.swing = 0;
    inv.wood = 0;
    inv.stone = 0;
    inv.berry = 0;
    inv.fiber = 0;
    structures.length = 0;
    wolves.length = 0;
    state.day = 1;
    state.timeInDay = 0;
    state.night = false;
    state.blizzard = false;
    state.blizzardUntil = 0;
    state.blizzardNext = BLIZZARD.minGap + random() * (BLIZZARD.maxGap - BLIZZARD.minGap);
    state.torch = false;
    state.over = null;
    state.overReason = '';
    state.elapsed = 0;
    state.gathered = 0;
    state.built = 0;
    state.kills = 0;
    state.eaten = 0;
    state.score = 0;
    state.log = ['Day 1 — gather wood, stone and berries before dark.'];
    scatterNodes();
  }

  function nearestNode(maxRange) {
    let best = null;
    let bestD = maxRange;
    for (const node of nodes) {
      if (!node.active) continue;
      const d = dist(player.x, player.y, node.x, node.y) - NODE[node.kind].radius;
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }

  function nearestWolf(maxRange) {
    let best = null;
    let bestD = maxRange;
    for (const wolf of wolves) {
      const d = dist(player.x, player.y, wolf.x, wolf.y);
      if (d < bestD) {
        bestD = d;
        best = wolf;
      }
    }
    return best;
  }

  function nearCampfire(range) {
    for (const s of structures) {
      if (s.kind === 'campfire' && dist(player.x, player.y, s.x, s.y) < range) return s;
    }
    return null;
  }

  function nearShelter(range) {
    for (const s of structures) {
      if (s.kind === 'shelter' && dist(player.x, player.y, s.x, s.y) < range) return s;
    }
    return null;
  }

  function canAfford(cost) {
    return inv.wood >= cost.wood && inv.stone >= cost.stone && inv.fiber >= cost.fiber;
  }

  function pay(cost) {
    inv.wood -= cost.wood;
    inv.stone -= cost.stone;
    inv.fiber -= cost.fiber;
  }

  function tryBuild(kind) {
    const cost = BUILD[kind];
    if (!canAfford(cost)) {
      say(`Need ${cost.wood} wood, ${cost.stone} stone, ${cost.fiber} fibre for a ${kind}.`);
      return 0;
    }
    if (kind === 'torch') {
      if (state.torch) {
        say('You already carry a torch.');
        return 0;
      }
      pay(cost);
      state.torch = true;
      state.built += 1;
      say('Torch lit — its flame pushes the cold back.');
      return EVENT_BUILD;
    }
    // One of each structure is enough: a second one wastes the wood.
    for (const s of structures) {
      if (s.kind === kind) {
        say(`A ${kind} already stands here.`);
        return 0;
      }
    }
    pay(cost);
    const angle = random() * TAU;
    structures.push({
      kind,
      x: Math.min(FIELD.width - 60, Math.max(60, player.x + Math.cos(angle) * 46)),
      y: Math.min(FIELD.height - 60, Math.max(80, player.y + Math.sin(angle) * 46)),
    });
    state.built += 1;
    say(kind === 'campfire' ? 'Campfire built — warmth and light, and wolves keep their distance.'
      : 'Shelter built — rest beside it to recover health.');
    return EVENT_BUILD;
  }

  function gather(node) {
    node.hits -= 1;
    if (node.hits > 0) return EVENT_GATHER;
    const def = NODE[node.kind];
    inv[def.gives] += def.amount;
    state.gathered += 1;
    node.active = false;
    node.regrowIn = REGROW[node.kind];
    say(`+${def.amount} ${def.gives}`);
    return EVENT_GATHER;
  }

  function swingAt(px, py) {
    if (player.attackCd > 0) return 0;
    player.attackCd = PLAYER.attackCooldown;
    player.swing = 0.22;
    player.facing = Math.atan2(py - player.y, px - player.x);
    let events = 0;
    const wolf = nearestWolf(PLAYER.attackRange);
    if (wolf) {
      wolf.health -= PLAYER.attackDamage;
      events |= EVENT_GATHER; // reuse: a successful hit lands
      if (wolf.health <= 0) {
        wolves.splice(wolves.indexOf(wolf), 1);
        state.kills += 1;
        inv.berry += 1;
        inv.fiber += 1;
        say('Wolf driven off — salvaged 1 berry, 1 fibre.');
      }
    }
    return events;
  }

  function spawnWolves() {
    const count = Math.min(5, 1 + Math.floor(state.day / 2));
    for (let i = 0; i < count; i += 1) {
      const edge = Math.floor(random() * 4);
      let x = 0;
      let y = 0;
      if (edge === 0) { x = random() * FIELD.width; y = 24; }
      else if (edge === 1) { x = random() * FIELD.width; y = FIELD.height - 24; }
      else if (edge === 2) { x = 24; y = random() * FIELD.height; }
      else { x = FIELD.width - 24; y = random() * FIELD.height; }
      wolves.push({ x, y, health: WOLF.health, biteCd: 0, fleeing: false });
    }
    return EVENT_WOLF;
  }

  function stepWolves(dt) {
    let events = 0;
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      const wolf = wolves[i];
      if (wolf.biteCd > 0) wolf.biteCd -= dt;
      const fire = nearCampfire(WOLF.fireKeepAway + 40);
      const dPlayer = dist(wolf.x, wolf.y, player.x, player.y);
      let tx = player.x;
      let ty = player.y;
      let speed = state.night ? WOLF.speedNight : WOLF.speed;
      if (state.night === false || wolf.fleeing) {
        // Dawn: run for the nearest edge and vanish.
        const cx = FIELD.width / 2;
        const cy = FIELD.height / 2;
        const dx = wolf.x - cx;
        const dy = wolf.y - cy;
        const len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        tx = wolf.x + (dx / len) * 100;
        ty = wolf.y + (dy / len) * 100;
        if (wolf.x < 30 || wolf.x > FIELD.width - 30 || wolf.y < 30 || wolf.y > FIELD.height - 30) {
          wolves.splice(i, 1);
          continue;
        }
      } else if (fire && dist(wolf.x, wolf.y, fire.x, fire.y) < WOLF.fireKeepAway) {
        // A lit campfire holds them off: circle it at arm's length.
        const dx = wolf.x - fire.x;
        const dy = wolf.y - fire.y;
        const len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        tx = fire.x + (dx / len) * (WOLF.fireKeepAway + 10);
        ty = fire.y + (dy / len) * (WOLF.fireKeepAway + 10);
        speed *= 0.7;
      }
      // Otherwise the wolf hunts the player, wherever they are: at night the
      // whiteout offers nowhere to hide, only the fire holds the pack off.
      const dx = tx - wolf.x;
      const dy = ty - wolf.y;
      const len = Math.max(0.001, Math.sqrt(dx * dx + dy * dy));
      const stepLen = Math.min(len, speed * dt);
      wolf.x += (dx / len) * stepLen;
      wolf.y += (dy / len) * stepLen;
      wolf.x = Math.min(FIELD.width - 16, Math.max(16, wolf.x));
      wolf.y = Math.min(FIELD.height - 16, Math.max(56, wolf.y));
      if (dPlayer < PLAYER.radius + WOLF.radius + 6 && wolf.biteCd <= 0 && state.over === null) {
        wolf.biteCd = WOLF.biteCooldown;
        player.health -= WOLF.damage;
        player.hurtFlash = 0.4;
        events |= EVENT_HIT;
        say('A wolf bites you!');
      }
    }
    return events;
  }

  /**
   * One fixed step. `cmd` is { mx, my, gather, eat, build, click, moveTarget }:
   * mx/my the steering direction (-1..1), gather an E-press, eat a Q-press,
   * build 'campfire' | 'shelter' | 'torch' | null, click {x, y} in field
   * coordinates or null, moveTarget {x, y} or null.
   */
  function step(dt, cmd) {
    let events = 0;
    if (state.over !== null) return 0;
    state.elapsed += dt;

    // --- clock: day, night, blizzard ---
    const wasNight = state.night;
    state.timeInDay += dt;
    if (state.timeInDay >= DAY_LENGTH) {
      state.timeInDay -= DAY_LENGTH;
      state.day += 1;
      state.night = false;
      for (const wolf of wolves) wolf.fleeing = true;
      events |= EVENT_DAWN;
      say(`Day ${state.day} dawns.`);
      if (state.day > DAY.daysToWin) {
        state.over = 'win';
        state.overReason = `You survived ${DAY.daysToWin} days and nights in the whiteout.`;
        state.score = state.day * 100 + state.gathered * 5 + state.kills * 25 + state.built * 20;
        return events | EVENT_OVER;
      }
      say(`Day ${state.day} of ${DAY.daysToWin} — the sun is up. Gather while you can.`);
    }
    state.night = state.timeInDay >= DAY.daySeconds;
    if (state.night && !wasNight) {
      events |= EVENT_NIGHT | spawnWolves();
      say('Night falls — wolves are out. Stay near your fire.');
    }
    if (state.blizzard) {
      if (state.elapsed >= state.blizzardUntil) {
        state.blizzard = false;
        state.blizzardNext = state.elapsed + BLIZZARD.minGap + random() * (BLIZZARD.maxGap - BLIZZARD.minGap);
        say('The blizzard passes.');
      }
    } else if (state.elapsed >= state.blizzardNext) {
      state.blizzard = true;
      state.blizzardUntil = state.elapsed + BLIZZARD.minLength + random() * (BLIZZARD.maxLength - BLIZZARD.minLength);
      say('Blizzard! Find fire or shelter — the cold bites hard.');
    }

    // --- player movement ---
    let mx = cmd.mx || 0;
    let my = cmd.my || 0;
    if (mx === 0 && my === 0 && cmd.moveTarget) {
      const dx = cmd.moveTarget.x - player.x;
      const dy = cmd.moveTarget.y - player.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 10) cmd.moveTarget = null;
      else {
        mx = dx / d;
        my = dy / d;
      }
    }
    const mLen = Math.sqrt(mx * mx + my * my);
    if (mLen > 0.01) {
      player.x += (mx / Math.max(1, mLen)) * PLAYER.speed * dt;
      player.y += (my / Math.max(1, mLen)) * PLAYER.speed * dt;
      player.facing = Math.atan2(my, mx);
    }
    player.x = Math.min(FIELD.width - PLAYER.radius, Math.max(PLAYER.radius, player.x));
    player.y = Math.min(FIELD.height - PLAYER.radius, Math.max(56 + PLAYER.radius, player.y));
    if (player.attackCd > 0) player.attackCd -= dt;
    if (player.swing > 0) player.swing -= dt;
    if (player.hurtFlash > 0) player.hurtFlash -= dt;

    // --- click: attack a wolf, gather a node, or walk there ---
    if (cmd.click) {
      const wolf = nearestWolf(PLAYER.attackRange);
      const node = nearestNode(PLAYER.gatherRange);
      const dClickWolf = wolf ? dist(cmd.click.x, cmd.click.y, wolf.x, wolf.y) : Infinity;
      const dClickNode = node ? dist(cmd.click.x, cmd.click.y, node.x, node.y) : Infinity;
      if (wolf && dClickWolf < 70) events |= swingAt(wolf.x, wolf.y);
      else if (node && dClickNode < NODE[node.kind].radius + 26) events |= gather(node);
      else if (wolf && dist(player.x, player.y, wolf.x, wolf.y) < PLAYER.attackRange) events |= swingAt(wolf.x, wolf.y);
      else cmd.moveTarget = { x: cmd.click.x, y: cmd.click.y };
    }
    if (cmd.gather) {
      const node = nearestNode(PLAYER.gatherRange);
      if (node) events |= gather(node);
    }
    if (cmd.eat) {
      if (inv.berry > 0) {
        inv.berry -= 1;
        player.hunger = Math.min(PLAYER.maxHunger, player.hunger + EAT.hunger);
        player.health = Math.min(PLAYER.maxHealth, player.health + EAT.health);
        state.eaten += 1;
        events |= EVENT_EAT;
      } else say('No berries to eat — pick some first.');
    }
    if (cmd.build) events |= tryBuild(cmd.build);

    // --- nodes regrow ---
    for (const node of nodes) {
      if (!node.active) {
        node.regrowIn -= dt;
        if (node.regrowIn <= 0) {
          node.active = true;
          node.hits = node.maxHits;
        }
      }
    }

    // --- wolves ---
    events |= stepWolves(dt);

    // --- needs: hunger, warmth, health ---
    player.hunger = Math.max(0, player.hunger - DRAIN.hunger * dt);
    const fire = nearCampfire(BUILD.campfire.warmth);
    if (fire) player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + 6 * dt);
    else if (!state.night && !state.blizzard) player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + 2 * dt);
    else {
      let drain = state.night ? DRAIN.warmthNight : 0;
      if (state.blizzard) drain = Math.max(drain, DRAIN.warmthBlizzard);
      if (state.torch) drain *= 0.5;
      player.warmth = Math.max(0, player.warmth - drain * dt);
    }
    if (player.hunger <= 0) player.health -= DRAIN.healthStarving * dt;
    if (player.warmth <= 0) player.health -= DRAIN.healthFreezing * dt;
    if (player.health <= 0) {
      player.health = 0;
      state.over = 'loss';
      state.overReason = player.warmth <= 0 && player.hunger > 0
        ? 'The cold took you on night ' + state.day + '.'
        : player.hunger <= 0 && player.warmth > 0
          ? 'Hunger took you on day ' + state.day + '.'
          : 'The whiteout claims another traveller.';
      state.score = state.day * 100 + state.gathered * 5 + state.kills * 25 + state.built * 20;
      return events | EVENT_OVER;
    }
    if (player.hunger > 60 && player.warmth > 60 && nearShelter(BUILD.shelter.heal)) {
      player.health = Math.min(PLAYER.maxHealth, player.health + DRAIN.healthRegen * dt);
    } else if (player.hunger > 80 && player.warmth > 80 && !state.night) {
      player.health = Math.min(PLAYER.maxHealth, player.health + 0.3 * dt);
    }

    return events;
  }

  /** 0 (full day) .. 1 (deep night): how dark the world is drawn. */
  function darkness() {
    if (!state.night) {
      const t = state.timeInDay / DAY.daySeconds;
      if (t > 0.86) return (t - 0.86) / 0.14 * 0.55; // dusk
      return 0;
    }
    const t = (state.timeInDay - DAY.daySeconds) / DAY.nightSeconds;
    if (t > 0.9) return 0.55 * (1 - (t - 0.9) / 0.1); // dawn
    return 0.55;
  }

  /**
   * The title screen's backdrop: the clock drifts through one day so the scene
   * breathes, nodes regrow, but nothing spawns, nothing drains and nobody dies.
   */
  function idle(dt) {
    state.elapsed += dt;
    state.timeInDay += dt;
    if (state.timeInDay >= DAY_LENGTH) state.timeInDay -= DAY_LENGTH;
    state.night = state.timeInDay >= DAY.daySeconds;
    for (const node of nodes) {
      if (!node.active) {
        node.regrowIn -= dt;
        if (node.regrowIn <= 0) {
          node.active = true;
          node.hits = node.maxHits;
        }
      }
    }
  }

  reset();
  return { state, reset, step, idle, darkness, say };
}
