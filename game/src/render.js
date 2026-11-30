// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat shapes and canvas text for the HUD and the panels; the night is a dark
// overlay cut by the warm glow of firelight, so a campfire reads at a glance.
import { BUILD, FIELD, FONT, NODE, PALETTE, PLAYER, WOLF } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 880, top: 150, line: 32, bottom: 76 };
const BAR = { x: 24, w: 190, h: 16, gap: 26 };

function mulberry(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, dpr: 1 };

  // Fixed snow drifts and sparkles: one decor table, the same every run.
  const decorRandom = mulberry(20261130);
  const drifts = [];
  for (let i = 0; i < 90; i += 1) {
    drifts.push({
      x: decorRandom() * FIELD.width,
      y: 70 + decorRandom() * (FIELD.height - 90),
      r: 12 + decorRandom() * 34,
      shade: decorRandom() < 0.5,
    });
  }
  const flakes = [];
  for (let i = 0; i < 70; i += 1) {
    flakes.push({ x: decorRandom() * FIELD.width, y: decorRandom() * FIELD.height, r: 1 + decorRandom() * 2 });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    view.dpr = ratio;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Canvas CSS pixels (from a pointer event) into playfield coordinates. */
  function toField(cssX, cssY) {
    return {
      x: (cssX * view.dpr - view.x) / view.scale,
      y: (cssY * view.dpr - view.y) / view.scale,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function bar(label, value, max, x, y, color) {
    text(label, x, y - 4, 15, PALETTE.text, 'left');
    context.fillStyle = PALETTE.barBg;
    context.fillRect(x, y + 14, BAR.w, BAR.h);
    context.fillStyle = color;
    context.fillRect(x, y + 14, Math.max(0, (BAR.w * value) / max), BAR.h);
    text(`${Math.ceil(value)}`, x + BAR.w + 8, y + 14, 15, PALETTE.text, 'left');
  }

  function drawPine(x, y, r, night) {
    context.fillStyle = PALETTE.trunk;
    context.fillRect(x - 4, y - 6, 8, 14);
    context.fillStyle = night ? PALETTE.pineDark : PALETTE.pine;
    context.beginPath();
    context.moveTo(x, y - r * 2.1);
    context.lineTo(x - r, y - 2);
    context.lineTo(x + r, y - 2);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(x, y - r * 1.5);
    context.lineTo(x - r * 0.8, y + r * 0.5);
    context.lineTo(x + r * 0.8, y + r * 0.5);
    context.closePath();
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.85)';
    context.beginPath();
    context.moveTo(x, y - r * 2.1);
    context.lineTo(x - r * 0.45, y - r * 1.2);
    context.lineTo(x + r * 0.45, y - r * 1.2);
    context.closePath();
    context.fill();
  }

  function drawNode(node, night) {
    const def = NODE[node.kind];
    const worn = node.hits < node.maxHits;
    if (node.kind === 'tree') {
      drawPine(node.x, node.y, def.radius, night);
      if (worn) {
        context.fillStyle = PALETTE.danger;
        text('−'.repeat(node.maxHits - node.hits), node.x, node.y - def.radius * 2.2, 20, PALETTE.danger, 'center');
      }
    } else if (node.kind === 'rock') {
      context.fillStyle = night ? PALETTE.rockDark : PALETTE.rock;
      context.beginPath();
      context.moveTo(node.x - def.radius, node.y + 8);
      context.lineTo(node.x - def.radius * 0.6, node.y - def.radius);
      context.lineTo(node.x + def.radius * 0.7, node.y - def.radius * 0.8);
      context.lineTo(node.x + def.radius, node.y + 8);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.8)';
      context.fillRect(node.x - def.radius * 0.6, node.y - def.radius, def.radius * 0.9, 4);
    } else if (node.kind === 'bush') {
      context.fillStyle = night ? '#2f4d2a' : PALETTE.bush;
      context.beginPath();
      context.arc(node.x, node.y, def.radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.berry;
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 + 0.6;
        context.beginPath();
        context.arc(node.x + Math.cos(a) * 9, node.y + Math.sin(a) * 7, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      context.strokeStyle = night ? '#8a7a4a' : PALETTE.grass;
      context.lineWidth = 2.5;
      for (let i = -2; i <= 2; i += 1) {
        context.beginPath();
        context.moveTo(node.x + i * 5, node.y + 8);
        context.quadraticCurveTo(node.x + i * 6, node.y - 8, node.x + i * 9, node.y - 14);
        context.stroke();
      }
    }
    if (!node.active) {
      context.fillStyle = 'rgba(120,130,145,0.7)';
      context.beginPath();
      context.arc(node.x, node.y, 6, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawStructure(s, state, t) {
    if (s.kind === 'campfire') {
      const flicker = 1 + Math.sin(t * 9 + s.x) * 0.12 + Math.sin(t * 23) * 0.06;
      const glow = context.createRadialGradient(s.x, s.y, 8, s.x, s.y, BUILD.campfire.light * flicker);
      glow.addColorStop(0, 'rgba(255,154,60,0.55)');
      glow.addColorStop(1, 'rgba(255,154,60,0)');
      context.fillStyle = glow;
      context.fillRect(s.x - BUILD.campfire.light, s.y - BUILD.campfire.light, BUILD.campfire.light * 2, BUILD.campfire.light * 2);
      context.fillStyle = '#5a4632';
      context.fillRect(s.x - 22, s.y + 8, 44, 8);
      context.fillStyle = PALETTE.fire;
      context.beginPath();
      context.moveTo(s.x, s.y - 30 * flicker);
      context.quadraticCurveTo(s.x + 14, s.y - 6, s.x, s.y + 8);
      context.quadraticCurveTo(s.x - 14, s.y - 6, s.x, s.y - 30 * flicker);
      context.fill();
      context.fillStyle = PALETTE.fireCore;
      context.beginPath();
      context.moveTo(s.x, s.y - 18 * flicker);
      context.quadraticCurveTo(s.x + 8, s.y - 2, s.x, s.y + 6);
      context.quadraticCurveTo(s.x - 8, s.y - 2, s.x, s.y - 18 * flicker);
      context.fill();
    } else {
      context.fillStyle = PALETTE.shelter;
      context.beginPath();
      context.moveTo(s.x - 42, s.y + 26);
      context.lineTo(s.x, s.y - 30);
      context.lineTo(s.x + 42, s.y + 26);
      context.closePath();
      context.fill();
      context.fillStyle = '#2c2118';
      context.beginPath();
      context.moveTo(s.x - 14, s.y + 26);
      context.lineTo(s.x, s.y - 2);
      context.lineTo(s.x + 14, s.y + 26);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.85)';
      context.beginPath();
      context.moveTo(s.x - 42, s.y + 26);
      context.lineTo(s.x, s.y - 30);
      context.lineTo(s.x + 18, s.y - 8);
      context.lineTo(s.x - 10, s.y + 26);
      context.closePath();
      context.fill();
    }
  }

  function drawWolf(wolf, t) {
    const bob = Math.sin(t * 8 + wolf.x) * 2;
    context.fillStyle = PALETTE.wolf;
    context.beginPath();
    context.ellipse(wolf.x, wolf.y + bob, 22, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(wolf.x + 18, wolf.y - 6 + bob, 10, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(wolf.x + 12, wolf.y - 14 + bob);
    context.lineTo(wolf.x + 16, wolf.y - 24 + bob);
    context.lineTo(wolf.x + 20, wolf.y - 14 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = '#ff5a4b';
    context.beginPath();
    context.arc(wolf.x + 21, wolf.y - 8 + bob, 3.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.wolfDark;
    context.fillRect(wolf.x - 22, wolf.y + 6 + bob, 16, 4);
  }

  function drawPlayer(p, state, t) {
    const blink = p.hurtFlash > 0 && Math.floor(p.hurtFlash * 12) % 2 === 0;
    if (blink) return;
    const bob = Math.sin(t * 6) * 1.5;
    // Spear, pointing where the player faces.
    const sx = p.x + Math.cos(p.facing) * 26;
    const sy = p.y + Math.sin(p.facing) * 26 + bob;
    context.strokeStyle = '#7a5a38';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(p.x - Math.cos(p.facing) * 14, p.y - Math.sin(p.facing) * 14 + bob);
    context.lineTo(sx, sy);
    context.stroke();
    context.fillStyle = '#c8ccd4';
    context.beginPath();
    context.moveTo(sx + Math.cos(p.facing) * 10, sy + Math.sin(p.facing) * 10);
    context.lineTo(sx + Math.cos(p.facing + 2.6) * 7, sy + Math.sin(p.facing + 2.6) * 7);
    context.lineTo(sx + Math.cos(p.facing - 2.6) * 7, sy + Math.sin(p.facing - 2.6) * 7);
    context.closePath();
    context.fill();
    // Swing arc, briefly, after an attack.
    if (p.swing > 0) {
      context.strokeStyle = 'rgba(255,255,255,0.85)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y, 44, p.facing - 1.1, p.facing + 1.1);
      context.stroke();
    }
    // Parka body, hood, face.
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.arc(p.x, p.y + bob, PLAYER.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.playerDark;
    context.beginPath();
    context.arc(p.x + Math.cos(p.facing) * 6, p.y + Math.sin(p.facing) * 6 + bob, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#f2c9a0';
    context.beginPath();
    context.arc(p.x + Math.cos(p.facing) * 9, p.y + Math.sin(p.facing) * 9 + bob, 5, 0, Math.PI * 2);
    context.fill();
    if (state.torch) {
      const glow = context.createRadialGradient(p.x, p.y, 6, p.x, p.y, BUILD.torch.light);
      glow.addColorStop(0, 'rgba(255,190,90,0.4)');
      glow.addColorStop(1, 'rgba(255,190,90,0)');
      context.fillStyle = glow;
      context.fillRect(p.x - BUILD.torch.light, p.y - BUILD.torch.light, BUILD.torch.light * 2, BUILD.torch.light * 2);
      context.fillStyle = PALETTE.fireCore;
      context.beginPath();
      context.arc(p.x - Math.cos(p.facing) * 20, p.y - Math.sin(p.facing) * 20 + bob, 5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHud(state, dark) {
    const p = state.player;
    // A dark band across the top: the white HUD text must read on bright snow too.
    context.fillStyle = 'rgba(11,14,20,0.55)';
    context.fillRect(0, 0, FIELD.width, 74);
    context.textBaseline = 'top';
    bar('❤ Health', p.health, PLAYER.maxHealth, BAR.x, 8, PALETTE.health);
    bar('🍖 Hunger', p.hunger, PLAYER.maxHunger, BAR.x + 260, 8, PALETTE.hunger);
    bar('🔥 Warmth', p.warmth, PLAYER.maxWarmth, BAR.x + 520, 8, PALETTE.warmth);
    // Day and time dial, top right.
    const cx = FIELD.width - 150;
    const cy = 30;
    const dayFrac = state.timeInDay / (45 + 30);
    const angle = -Math.PI / 2 + dayFrac * Math.PI * 2;
    context.strokeStyle = dark ? '#5a6a85' : '#8b93a3';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, cy, 18, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = state.night ? '#dfe8f2' : '#f2c94c';
    context.beginPath();
    context.arc(cx + Math.cos(angle) * 18, cy + Math.sin(angle) * 18, 7, 0, Math.PI * 2);
    context.fill();
    text(`Day ${Math.min(state.day, 7)} / 7`, cx - 58, cy - 9, 20, PALETTE.text, 'right');
    text(state.night ? '☾ Night' : '☀ Day', cx + 30, cy - 9, 18, PALETTE.text, 'left');
    if (state.blizzard) text('❄ BLIZZARD', cx - 58, cy + 16, 16, '#bfe3ff', 'right');
    text(`Score ${state.score}`, FIELD.width - 24, 62, 18, PALETTE.text, 'right');
  }

  function drawInventory(state) {
    const inv = state.inv;
    const items = [
      ['🪵', 'Wood', inv.wood],
      ['🪨', 'Stone', inv.stone],
      ['🫐', 'Berry', inv.berry],
      ['🌾', 'Fibre', inv.fiber],
    ];
    const w = 104;
    const h = 52;
    const total = items.length * (w + 10) - 10;
    let x = (FIELD.width - total) / 2;
    const y = FIELD.height - h - 14;
    context.textBaseline = 'top';
    for (const [icon, name, count] of items) {
      context.fillStyle = 'rgba(16,22,35,0.85)';
      context.fillRect(x, y, w, h);
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 1.5;
      context.strokeRect(x, y, w, h);
      text(`${icon} ${count}`, x + 10, y + 6, 20, PALETTE.text, 'left');
      text(name, x + 10, y + 30, 14, PALETTE.muted, 'left');
      x += w + 10;
    }
    // Build menu, right of the inventory.
    const bx = FIELD.width - 268;
    context.fillStyle = 'rgba(16,22,35,0.85)';
    context.fillRect(bx, y - 30, 244, h + 38);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(bx, y - 30, 244, h + 38);
    text('1 🔥 Fire 5🪵 3🪨', bx + 10, y - 20, 15, PALETTE.text, 'left');
    text('2 ⛺ Shelter 8🪵 4🌾', bx + 10, y + 2, 15, PALETTE.text, 'left');
    text('3 🕯 Torch 2🪵 1🌾', bx + 10, y + 24, 15, PALETTE.text, 'left');
    text('Q eat berry · E gather · click: chop / fight / walk', 24, y + 6, 15, PALETTE.muted, 'left');
    // Message log, bottom left above the hint line, on its own dark strip.
    context.fillStyle = 'rgba(11,14,20,0.55)';
    context.fillRect(12, FIELD.height - 104 - state.log.length * 20, 620, state.log.length * 20 + 16);
    context.textBaseline = 'alphabetic';
    for (let i = 0; i < state.log.length; i += 1) {
      text(state.log[i], 24, FIELD.height - 96 - (state.log.length - 1 - i) * 20, 15, '#c3cedd', 'left');
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(10,14,22,0.32)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.fireCore, 'center');
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, t, dark) {
    const night = dark > 0.25;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    // Snow ground.
    context.fillStyle = night ? PALETTE.snowNight : PALETTE.snowDay;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const d of drifts) {
      context.fillStyle = d.shade
        ? (night ? PALETTE.snowNightShade : PALETTE.snowDayShade)
        : (night ? '#223049' : '#eef4fa');
      context.beginPath();
      context.ellipse(d.x, d.y, d.r, d.r * 0.42, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Frozen lake, top-left: safe to cross, pretty to look at.
    context.fillStyle = night ? PALETTE.lakeNight : PALETTE.lake;
    context.beginPath();
    context.ellipse(220, 190, 150, 62, -0.25, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.7)';
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(220, 190, 120, 44, -0.25, 0.4, 2.4);
    context.stroke();
    // Sparkles.
    context.fillStyle = night ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.9)';
    for (const f of flakes) {
      context.fillRect(f.x, f.y, f.r, f.r);
    }

    for (const node of state.nodes) if (node.active) drawNode(node, night);
    for (const s of state.structures) drawStructure(s, state, t);
    for (const wolf of state.wolves) drawWolf(wolf, t);
    drawPlayer(state.player, state, t);

    // Night falls: a dark wash over everything, then the firelight already drawn
    // glows through it because it was painted additively above the wash below.
    if (dark > 0.01) {
      context.fillStyle = `rgba(8,12,28,${dark.toFixed(3)})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.globalCompositeOperation = 'lighter';
      for (const s of state.structures) {
        if (s.kind !== 'campfire') continue;
        const flicker = 1 + Math.sin(t * 9 + s.x) * 0.1;
        const glow = context.createRadialGradient(s.x, s.y, 8, s.x, s.y, BUILD.campfire.light * flicker);
        glow.addColorStop(0, 'rgba(255,154,60,0.5)');
        glow.addColorStop(1, 'rgba(255,154,60,0)');
        context.fillStyle = glow;
        context.fillRect(s.x - BUILD.campfire.light, s.y - BUILD.campfire.light, BUILD.campfire.light * 2, BUILD.campfire.light * 2);
      }
      if (state.torch) {
        const p = state.player;
        const glow = context.createRadialGradient(p.x, p.y, 6, p.x, p.y, BUILD.torch.light);
        glow.addColorStop(0, 'rgba(255,190,90,0.35)');
        glow.addColorStop(1, 'rgba(255,190,90,0)');
        context.fillStyle = glow;
        context.fillRect(p.x - BUILD.torch.light, p.y - BUILD.torch.light, BUILD.torch.light * 2, BUILD.torch.light * 2);
      }
      context.globalCompositeOperation = 'source-over';
    }

    // Blizzard: white streaks and a pale wash.
    if (state.blizzard) {
      context.fillStyle = 'rgba(230,240,250,0.18)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.strokeStyle = 'rgba(255,255,255,0.5)';
      context.lineWidth = 2;
      const off = (t * 260) % 90;
      for (let x = -90; x < FIELD.width + 90; x += 90) {
        for (let y = 0; y < FIELD.height; y += 120) {
          context.beginPath();
          context.moveTo(x + off, y);
          context.lineTo(x + off - 34, y + 26);
          context.stroke();
        }
      }
    }

    if (screen === SCREEN_TITLE) {
      const lines = [
        'Seven days in the whiteout. Chop wood, pick berries, build a fire —',
        'and when night falls, keep the wolves at bay.',
        'Move with WASD or arrows · click to chop, fight or walk · E gather · Q eat',
        '1 campfire · 2 shelter · 3 torch — fire is the only thing wolves fear.',
        '',
        best > 0 ? `Best run: survived to day ${best}` : 'No one has survived the Long Night yet.',
      ];
      drawPanel('WHITEOUT', lines, 'Press Space or click to begin', PALETTE.fire);
      return;
    }
    drawHud(state, night);
    drawInventory(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The snow waits for no one — except now.'], 'Press P to keep surviving');
    } else if (screen === SCREEN_OVER) {
      if (state.over === 'win') {
        drawPanel('YOU SURVIVED', [
          state.overReason,
          `Score ${state.score} · ${state.gathered} gathered · ${state.built} built · ${state.kills} wolves driven off`,
          `Best run: day ${Math.max(best, state.day)}`,
        ], 'Press Space or click to play again', PALETTE.fireCore);
      } else {
        drawPanel('THE WHITEOUT CLAIMS YOU', [
          state.overReason,
          `You reached day ${state.day} · Score ${state.score} · ${state.gathered} gathered · ${state.kills} wolves driven off`,
          `Best run: day ${Math.max(best, state.day)}`,
        ], 'Press Space or click to try again', PALETTE.danger);
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
