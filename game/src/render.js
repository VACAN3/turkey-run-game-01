// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Everything is drawn with canvas
// shapes — the turkey, the farmer, the farmyard, the barn and the kitchen are all
// original art made of paths and gradients, in one autumn palette.
import { FIELD, FONT, LIVES, PALETTE, STAGES, TURKEY } from './config.js';
import { HIDE_KINDS } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 660, top: 150, line: 34, bottom: 76 };
const LIFE_SIZE = 22;
const LIFE_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const finalLabel = cachedLabel('SCORE ');
  const distLabel = cachedLabel('');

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
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  /** Client (mouse) coordinates into playfield coordinates. */
  function fieldPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const px = (clientX - rect.left) * ratio;
    const py = (clientY - rect.top) * ratio;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function ellipse(x, y, rx, ry, color, rotation) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, rotation || 0, 0, Math.PI * 2);
    context.fill();
  }

  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }

  // ---------------------------------------------------------------- backgrounds

  function drawCloud(x, y, scale, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, 26 * scale, 0, Math.PI * 2);
    context.arc(x + 28 * scale, y - 8 * scale, 30 * scale, 0, Math.PI * 2);
    context.arc(x + 58 * scale, y, 24 * scale, 0, Math.PI * 2);
    context.fill();
  }

  function drawFarmyardBackdrop(state) {
    const stage = STAGES[0];
    const t = state.elapsed;
    circle(1120, 110, 58, stage.sun);
    circle(1120, 110, 72, 'rgba(255, 243, 196, 0.35)');
    drawCloud(((t * 12) % 1400) - 60, 90, 1, 'rgba(255, 240, 210, 0.85)');
    drawCloud(((t * 8 + 500) % 1500) - 110, 170, 0.7, 'rgba(255, 240, 210, 0.7)');
    drawCloud(((t * 15 + 900) % 1600) - 160, 60, 1.2, 'rgba(255, 240, 210, 0.6)');
    // The red barn in the distance, its base on the ground, with a fence line and trees.
    rect(96, 470, 210, 150, '#a83c22');
    context.fillStyle = '#7e2a16';
    context.beginPath();
    context.moveTo(76, 470);
    context.lineTo(201, 390);
    context.lineTo(326, 470);
    context.closePath();
    context.fill();
    rect(176, 530, 50, 90, '#5f1f10');
    rect(120, 490, 46, 40, '#f2c94c');
    rect(238, 490, 46, 40, '#f2c94c');
    rect(0, 606, FIELD.width, 8, '#8a5a34');
    for (let x = 0; x < FIELD.width; x += 90) rect(x, 570, 8, 50, '#7a4a26');
    for (let x = 0; x < FIELD.width; x += 90) rect(x, 588, 90, 6, '#7a4a26');
    circle(980, 520, 46, '#5a8a3a');
    circle(1040, 540, 34, '#6a9a45');
    rect(1000, 540, 10, 80, '#6e4525');
    circle(420, 530, 40, '#6a9a45');
    rect(414, 540, 9, 80, '#6e4525');
  }

  function drawBarnBackdrop(state) {
    const t = state.elapsed;
    // Wooden plank wall, beams and hanging lanterns.
    for (let x = 0; x < FIELD.width; x += 86) {
      rect(x, 0, 80, FIELD.groundY, x % 172 === 0 ? '#6e4525' : '#7a5130');
      rect(x, 0, 3, FIELD.groundY, 'rgba(0,0,0,0.25)');
    }
    rect(0, 150, FIELD.width, 22, '#4a2c14');
    rect(0, 420, FIELD.width, 18, '#4a2c14');
    for (const lx of [220, 640, 1060]) {
      const sway = Math.sin(t * 1.2 + lx) * 4;
      context.strokeStyle = '#3a2410';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(lx, 150);
      context.lineTo(lx + sway, 210);
      context.stroke();
      circle(lx + sway, 232, 26, 'rgba(255, 190, 90, 0.28)');
      ellipse(lx + sway, 232, 12, 18, '#2a1a10');
      ellipse(lx + sway, 232, 7, 11, '#ffb84d');
    }
    // Hay bales stacked at the back.
    ellipse(150, 560, 90, 46, '#c9923f');
    ellipse(240, 580, 70, 36, '#b57f33');
    ellipse(1150, 570, 80, 42, '#c9923f');
  }

  function drawKitchenBackdrop(state) {
    const t = state.elapsed;
    // Warm plaster wall, a moonlit window, hanging pots, shelves of jars.
    rect(70, 60, 240, 300, '#3a1c12');
    rect(86, 76, 208, 268, '#1c2a44');
    circle(240, 150, 34, '#ffe9b0');
    circle(140, 130, 3, '#fdf3d8');
    circle(190, 200, 3, '#fdf3d8');
    circle(270, 260, 3, '#fdf3d8');
    circle(150, 280, 3, '#fdf3d8');
    rect(60, 360, 260, 10, '#2a140c');
    for (const px of [420, 520, 620]) {
      context.strokeStyle = '#2a140c';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(px, 0);
      context.lineTo(px, 90);
      context.stroke();
      circle(px, 120, 30, '#3a3f46');
      circle(px, 120, 20, '#565d66');
    }
    // A shelf of jars and a spice rack.
    rect(880, 180, 320, 12, '#4a2c14');
    for (let i = 0; i < 5; i += 1) {
      rect(900 + i * 58, 130, 34, 50, ['#a83c22', '#c9923f', '#5a8a3a', '#b8452a', '#7a4a26'][i]);
      rect(900 + i * 58, 122, 34, 10, '#d9c9a8');
    }
    // The big oven at the back, glowing.
    const glow = 0.5 + Math.sin(t * 3) * 0.15;
    circle(1150, 470, 90, `rgba(255, 140, 40, ${glow * 0.25})`);
    rect(1060, 380, 180, 190, '#2a2d33');
    rect(1080, 410, 140, 110, '#f08a3c');
    rect(1080, 410, 140, 110, `rgba(255, 120, 30, ${glow})`);
    rect(1090, 540, 30, 12, '#565d66');
    rect(1145, 540, 30, 12, '#565d66');
  }

  function drawBackground(state) {
    const stage = STAGES[state.stage];
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, stage.skyTop);
    gradient.addColorStop(1, stage.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    if (state.stage === 0) drawFarmyardBackdrop(state);
    else if (state.stage === 1) drawBarnBackdrop(state);
    else drawKitchenBackdrop(state);
  }

  function drawGround(state) {
    const stage = STAGES[state.stage];
    if (state.stage === 2) {
      // Checkered kitchen tiles.
      for (let x = 0; x < FIELD.width; x += 64) {
        for (let y = FIELD.groundY; y < FIELD.height; y += 50) {
          rect(x, y, 64, 50, ((Math.floor(x / 64) + Math.floor(y / 50)) % 2 === 0) ? '#a06a42' : '#5f3823');
        }
      }
    } else {
      rect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY, stage.ground);
      rect(0, FIELD.groundY, FIELD.width, 10, stage.groundDark);
      // Grass tufts and pebbles in the farmyard; straw in the barn.
      for (let i = 0; i < 26; i += 1) {
        const x = ((i * 173) % FIELD.width) + 20;
        const y = FIELD.groundY + 24 + ((i * 61) % 60);
        context.strokeStyle = stage.groundDark;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - 4, y - 10);
        context.moveTo(x + 4, y);
        context.lineTo(x + 8, y - 9);
        context.stroke();
      }
    }
  }

  // ---------------------------------------------------------------- characters

  /** The turkey: tail fan, body, head, wattle, running legs; slides low, hides peeking. */
  function drawTurkey(state) {
    const turkey = state.turkey;
    const cx = turkey.x + TURKEY.width / 2;
    const feet = turkey.y;
    const blink = turkey.invulnerable > 0 && Math.floor(turkey.invulnerable * 10) % 2 === 0;
    if (blink) return;
    const run = turkey.grounded ? Math.sin(turkey.runPhase * 6) : 0;
    const airborne = !turkey.grounded;
    context.save();
    if (turkey.sliding) {
      // Low and stretched: tail back, head forward, legs tucked.
      for (let i = 0; i < 5; i += 1) {
        context.save();
        context.translate(cx - 26, feet - 16);
        context.rotate(-0.5 - i * 0.12);
        ellipse(0, -18 - i * 2, 9, 26, PALETTE.tail[i]);
        context.restore();
      }
      ellipse(cx, feet - 15, 34, 15, PALETTE.turkeyBody);
      ellipse(cx + 6, feet - 12, 22, 9, PALETTE.turkeyBelly);
      circle(cx + 30, feet - 22, 10, PALETTE.turkeyHead);
      context.fillStyle = PALETTE.turkeyBeak;
      context.beginPath();
      context.moveTo(cx + 38, feet - 24);
      context.lineTo(cx + 50, feet - 20);
      context.lineTo(cx + 38, feet - 17);
      context.closePath();
      context.fill();
      ellipse(cx + 32, feet - 12, 3, 6, PALETTE.wattle);
      circle(cx + 32, feet - 25, 2, '#1a1a1a');
    } else {
      const lift = airborne ? -8 : 0;
      // Tail fan: five feathers with eye spots, waving as it runs.
      for (let i = 0; i < 5; i += 1) {
        const angle = -1.1 + i * 0.55 + (airborne ? 0.25 : run * 0.06);
        context.save();
        context.translate(cx - 14, feet - 26 + lift);
        context.rotate(angle);
        ellipse(0, -26, 10, 28, PALETTE.tail[i]);
        circle(0, -44, 5, '#fdf3d8');
        circle(0, -44, 2.5, '#3a2a1a');
        context.restore();
      }
      // Legs: two thin legs stepping; tucked when airborne.
      context.strokeStyle = '#e8912d';
      context.lineWidth = 4;
      context.lineCap = 'round';
      if (airborne) {
        context.beginPath();
        context.moveTo(cx - 4, feet - 14);
        context.lineTo(cx - 10, feet - 2);
        context.moveTo(cx + 6, feet - 14);
        context.lineTo(cx + 12, feet - 2);
        context.stroke();
      } else {
        const a = run * 10;
        context.beginPath();
        context.moveTo(cx - 4, feet - 16);
        context.lineTo(cx - 4 + a, feet);
        context.moveTo(cx + 6, feet - 16);
        context.lineTo(cx + 6 - a, feet);
        context.stroke();
      }
      // Body and belly.
      ellipse(cx, feet - 26 + lift, 26, 24, PALETTE.turkeyBody);
      ellipse(cx + 4, feet - 20 + lift, 16, 14, PALETTE.turkeyBelly);
      // Wing, flapping when airborne.
      const flap = airborne ? -0.9 : run * 0.12;
      context.save();
      context.translate(cx - 2, feet - 28 + lift);
      context.rotate(flap);
      ellipse(-6, 0, 15, 9, '#6e3f22');
      context.restore();
      // Head, beak, wattle, eye.
      circle(cx + 20, feet - 48 + lift, 11, PALETTE.turkeyHead);
      context.fillStyle = PALETTE.turkeyBeak;
      context.beginPath();
      context.moveTo(cx + 29, feet - 51 + lift);
      context.lineTo(cx + 43, feet - 47 + lift);
      context.lineTo(cx + 29, feet - 43 + lift);
      context.closePath();
      context.fill();
      ellipse(cx + 22, feet - 38 + lift, 3.5, 7, PALETTE.wattle);
      circle(cx + 23, feet - 51 + lift, 2.2, '#1a1a1a');
      // Head feather tuft.
      context.strokeStyle = '#8a5230';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx + 18, feet - 58 + lift);
      context.lineTo(cx + 16, feet - 66 + lift);
      context.moveTo(cx + 22, feet - 58 + lift);
      context.lineTo(cx + 24, feet - 66 + lift);
      context.stroke();
    }
    context.restore();
    // Shield shimmer.
    if (turkey.shield) {
      context.strokeStyle = 'rgba(242, 201, 76, 0.9)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(cx, feet - 28, 46, 0, Math.PI * 2);
      context.stroke();
    }
  }

  /** Only the eyes and feather tips show above the haystack or barrel rim. */
  function drawHiddenPeek(state) {
    const spot = state.turkey.hideSpot;
    if (!spot) return;
    const cx = spot.x + spot.width / 2;
    const top = spot.y + 6;
    ellipse(cx - 12, top - 6, 7, 16, PALETTE.tail[2], -0.4);
    ellipse(cx + 12, top - 6, 7, 16, PALETTE.tail[0], 0.4);
    circle(cx - 7, top + 2, 4, '#fdf3d8');
    circle(cx + 7, top + 2, 4, '#fdf3d8');
    circle(cx - 7, top + 2, 2, '#1a1a1a');
    circle(cx + 7, top + 2, 2, '#1a1a1a');
  }

  /** The farmer: overalls, plaid shirt, straw hat, beard — knife raised when chasing. */
  function drawFarmer(state) {
    const f = state.farmer;
    const x = f.x;
    const feet = FIELD.groundY;
    const chasing = f.state === 'chase';
    const searching = f.state === 'search';
    const cornered = f.state === 'corner';
    const stepPhase = Math.sin(f.animTime * (chasing ? 14 : 8));
    const bob = chasing ? Math.abs(Math.sin(f.animTime * 14)) * 4 : Math.abs(Math.sin(f.animTime * 8)) * 2;
    const cx = x + 30;
    const top = feet - 96 + (chasing ? -bob : -bob * 0.5);
    context.save();
    // Legs.
    context.strokeStyle = '#2a3a5a';
    context.lineWidth = 9;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(cx - 8, feet - 34);
    context.lineTo(cx - 8 + stepPhase * 9, feet);
    context.moveTo(cx + 8, feet - 34);
    context.lineTo(cx + 8 - stepPhase * 9, feet);
    context.stroke();
    // Overalls and shirt.
    rect(cx - 20, feet - 62, 40, 32, PALETTE.farmerOveralls);
    rect(cx - 22, feet - 88, 44, 28, PALETTE.farmerShirt);
    context.strokeStyle = 'rgba(255,255,255,0.35)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(cx - 22, feet - 76);
    context.lineTo(cx + 22, feet - 76);
    context.moveTo(cx - 22, feet - 66);
    context.lineTo(cx + 22, feet - 66);
    context.stroke();
    rect(cx - 16, feet - 88, 6, 26, '#2a3a5a');
    rect(cx + 10, feet - 88, 6, 26, '#2a3a5a');
    // The arm with the carving knife: raised high when chasing, reaching when cornered.
    const armAngle = cornered ? 1.2 : chasing ? -1.9 : searching ? -0.4 : -0.2;
    context.save();
    context.translate(cx + 18, feet - 84);
    context.rotate(armAngle);
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(26, 0);
    context.stroke();
    circle(26, 0, 6, PALETTE.farmerSkin);
    // The carving knife in his hand.
    context.translate(28, -2);
    context.rotate(0.5);
    rect(-3, -4, 12, 7, PALETTE.knifeHandle);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(9, -7);
    context.lineTo(36, -3);
    context.lineTo(36, 4);
    context.lineTo(9, 5);
    context.closePath();
    context.fill();
    context.restore();
    // The other arm swings as he walks.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(cx - 18, feet - 84);
    context.lineTo(cx - 24 - stepPhase * 6, feet - 58);
    context.stroke();
    // Head: skin, beard, eyes looking where he searches, straw hat.
    const lookX = searching ? f.lookDir * 4 : 4;
    circle(cx + lookX, top + 12, 15, PALETTE.farmerSkin);
    ellipse(cx + lookX, top + 24, 12, 9, PALETTE.farmerBeard);
    circle(cx + lookX + 5, top + 9, 2, '#1a1a1a');
    circle(cx + lookX + 11, top + 9, 2, '#1a1a1a');
    ellipse(cx + lookX, top - 2, 24, 6, PALETTE.farmerHat);
    ellipse(cx + lookX, top - 8, 14, 9, PALETTE.farmerHat);
    context.restore();
    // "!" when he chases, "?" while he searches.
    if (chasing || searching) {
      const bx = cx + 8;
      const by = top - 46;
      circle(bx, by, 17, chasing ? '#e5534b' : '#f2c94c');
      context.fillStyle = chasing ? '#fff' : '#3a2a1a';
      context.font = `bold 26px ${FONT}`;
      context.textAlign = 'center';
      context.fillText(chasing ? '!' : '?', bx, by + 9);
    }
  }

  // ---------------------------------------------------------------- obstacles & pickups

  function drawFence(item) {
    rect(item.x, item.y + 10, item.width, 8, '#7a4a26');
    rect(item.x, item.y + 40, item.width, 8, '#7a4a26');
    for (const px of [item.x + 4, item.x + item.width / 2 - 4, item.x + item.width - 12]) {
      rect(px, item.y, 8, item.height, '#8a5a34');
    }
  }

  function drawHaybale(item) {
    // A round bale lying on its side: a wide golden cylinder with bands.
    ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2, '#c9923f');
    ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2 - 10, item.height / 2 - 9, '#d9a854');
    context.strokeStyle = '#8a5a34';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(item.x + 16, item.y + 12);
    context.lineTo(item.x + 16, item.y + item.height - 12);
    context.moveTo(item.x + item.width - 16, item.y + 12);
    context.lineTo(item.x + item.width - 16, item.y + item.height - 12);
    context.stroke();
  }

  function drawOven(item, state) {
    const glow = 0.6 + Math.sin(state.elapsed * 4 + item.x * 0.01) * 0.25;
    rect(item.x, item.y, item.width, item.height, '#2a2d33');
    rect(item.x + 8, item.y + 8, item.width - 16, item.height - 16, '#3a3f46');
    rect(item.x + 18, item.y + 30, item.width - 36, 52, '#f08a3c');
    rect(item.x + 18, item.y + 30, item.width - 36, 52, `rgba(255, 120, 30, ${glow})`);
    rect(item.x + 14, item.y + 12, 12, 8, '#565d66');
    rect(item.x + 40, item.y + 12, 12, 8, '#565d66');
    rect(item.x + 66, item.y + 12, 12, 8, '#565d66');
    // Heat shimmer above the oven.
    context.strokeStyle = 'rgba(255, 160, 60, 0.5)';
    context.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const sx = item.x + 24 + i * 36;
      context.beginPath();
      context.moveTo(sx, item.y - 4);
      context.quadraticCurveTo(sx + 6, item.y - 18, sx, item.y - 30);
      context.stroke();
    }
  }

  function drawCleaver(item) {
    // A wooden post with a rope; the blade swings low from it.
    rect(item.x + item.width / 2 - 5, item.y - 46, 10, 46 + item.height, '#6e4525');
    const swingX = Math.sin(item.swing) * 12;
    context.strokeStyle = '#c9b48a';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(item.x + item.width / 2, item.y - 46);
    context.lineTo(item.x + item.width / 2 + swingX, item.y - 40);
    context.stroke();
    context.save();
    context.translate(item.x + item.width / 2 + swingX, item.y + 10);
    context.rotate(Math.sin(item.swing) * 0.18);
    rect(-5, -50, 10, 50, PALETTE.knifeHandle);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(-16, 0);
    context.lineTo(16, 0);
    context.lineTo(0, 52);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawPuddle(item) {
    ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2, '#6e3f1e');
    ellipse(item.x + item.width / 2 - 12, item.y + item.height / 2 - 2, item.width / 4, 3, '#a9743a');
  }

  function drawHaystack(item) {
    ellipse(item.x + item.width / 2, item.y + item.height, item.width / 2, item.height, '#d9a854');
    ellipse(item.x + item.width / 2, item.y + item.height, item.width / 2 - 12, item.height - 14, '#c9923f');
    context.strokeStyle = '#8a5a34';
    context.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const sx = item.x + 12 + i * 12;
      context.beginPath();
      context.moveTo(sx, item.y + 30 + (i % 3) * 8);
      context.lineTo(sx + 6, item.y + 70 + (i % 3) * 6);
      context.stroke();
    }
  }

  function drawBarrel(item) {
    ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2, '#8a5a34');
    ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2 - 8, item.height / 2 - 8, '#a9743a');
    rect(item.x + 2, item.y + 18, item.width - 4, 6, '#3a3f46');
    rect(item.x + 2, item.y + item.height - 26, item.width - 4, 6, '#3a3f46');
    ellipse(item.x + item.width / 2, item.y + 8, item.width / 2 - 6, 8, '#c9a06a');
  }

  function drawObstacle(item, state) {
    if (item.kind === 'fence') drawFence(item);
    else if (item.kind === 'haybale') drawHaybale(item);
    else if (item.kind === 'oven') drawOven(item, state);
    else if (item.kind === 'cleaver') drawCleaver(item);
    else if (item.kind === 'puddle') drawPuddle(item);
    else if (item.kind === 'haystack') drawHaystack(item);
    else if (item.kind === 'barrel') drawBarrel(item);
  }

  function drawPickup(p, state) {
    const bobY = Math.sin(p.bob) * 3;
    if (p.kind === 'corn') {
      ellipse(p.x + 13, p.y + 13 + bobY, 11, 15, PALETTE.corn, 0.3);
      context.fillStyle = '#d9a41f';
      for (let i = 0; i < 5; i += 1) circle(p.x + 8 + (i % 3) * 5, p.y + 5 + Math.floor(i / 3) * 7 + bobY, 1.6, '#d9a41f');
      context.fillStyle = PALETTE.cornHusk;
      context.beginPath();
      context.moveTo(p.x + 4, p.y + 24 + bobY);
      context.lineTo(p.x + 12, p.y + 34 + bobY);
      context.lineTo(p.x + 20, p.y + 24 + bobY);
      context.closePath();
      context.fill();
    } else if (p.kind === 'gravy') {
      ellipse(p.x + 15, p.y + 16 + bobY, 15, 9, '#fdf3d8');
      ellipse(p.x + 15, p.y + 14 + bobY, 12, 6, PALETTE.gravy);
      context.fillStyle = '#fdf3d8';
      context.beginPath();
      context.moveTo(p.x + 26, p.y + 12 + bobY);
      context.lineTo(p.x + 34, p.y + 6 + bobY);
      context.lineTo(p.x + 34, p.y + 14 + bobY);
      context.closePath();
      context.fill();
    } else {
      context.save();
      context.translate(p.x + 15, p.y + 15 + bobY);
      context.rotate(-0.5 + Math.sin(state.elapsed * 2 + p.bob) * 0.15);
      ellipse(0, 0, 7, 16, PALETTE.feather);
      context.strokeStyle = '#c9b48a';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(0, -14);
      context.lineTo(0, 14);
      context.stroke();
      context.restore();
    }
  }

  function drawThrownKnife(knife) {
    context.save();
    context.translate(knife.x, knife.y);
    context.rotate(knife.angle);
    rect(-14, -3, 12, 6, PALETTE.knifeHandle);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(-2, -6);
    context.lineTo(22, -2);
    context.lineTo(22, 2);
    context.lineTo(-2, 6);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      context.globalAlpha = alpha;
      if (p.kind === 'leaf') {
        ellipse(p.x, p.y, p.size, p.size * 0.6, p.color, p.life * 2);
      } else if (p.kind === 'feather') {
        ellipse(p.x, p.y, p.size * 0.5, p.size, p.color, p.life * 3);
      } else if (p.kind === 'star') {
        context.fillStyle = p.color;
        context.beginPath();
        context.moveTo(p.x, p.y - p.size);
        context.lineTo(p.x + p.size * 0.3, p.y - p.size * 0.3);
        context.lineTo(p.x + p.size, p.y);
        context.lineTo(p.x + p.size * 0.3, p.y + p.size * 0.3);
        context.lineTo(p.x, p.y + p.size);
        context.lineTo(p.x - p.size * 0.3, p.y + p.size * 0.3);
        context.lineTo(p.x - p.size, p.y);
        context.lineTo(p.x - p.size * 0.3, p.y - p.size * 0.3);
        context.closePath();
        context.fill();
      } else {
        circle(p.x, p.y, p.size * alpha, p.color);
      }
      context.globalAlpha = 1;
    }
  }

  function drawField(state) {
    drawBackground(state);
    drawGround(state);
    if (state.turkey.hidden) drawHiddenPeek(state);
    for (const p of state.pickups) if (p.active) drawPickup(p, state);
    for (const item of state.obstacles) if (item.active) drawObstacle(item, state);
    for (const knife of state.knives) if (knife.active) drawThrownKnife(knife);
    drawFarmer(state);
    if (!state.turkey.hidden) drawTurkey(state);
    drawParticles(state);
  }

  // ---------------------------------------------------------------- HUD & panels

  function drawHeart(x, y, filled) {
    context.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
    context.beginPath();
    context.moveTo(x + 11, y + 20);
    context.bezierCurveTo(x - 2, y + 8, x + 2, y - 2, x + 11, y + 4);
    context.bezierCurveTo(x + 20, y - 2, x + 24, y + 8, x + 11, y + 20);
    context.closePath();
    context.fill();
  }

  function drawPauseIcon(x, y, size) {
    context.fillStyle = PALETTE.hudText;
    context.fillRect(x, y, size * 0.28, size);
    context.fillRect(x + size * 0.6, y, size * 0.28, size);
  }

  function drawMuteIcon(x, y, size, muted) {
    context.fillStyle = PALETTE.hudText;
    context.beginPath();
    context.moveTo(x, y + size * 0.35);
    context.lineTo(x + size * 0.35, y + size * 0.35);
    context.lineTo(x + size * 0.7, y);
    context.lineTo(x + size * 0.7, y + size);
    context.lineTo(x + size * 0.35, y + size * 0.65);
    context.lineTo(x, y + size * 0.65);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.hudText;
    context.lineWidth = 2;
    if (muted) {
      context.beginPath();
      context.moveTo(x + size * 0.8, y + size * 0.2);
      context.lineTo(x + size * 1.15, y + size * 0.8);
      context.moveTo(x + size * 1.15, y + size * 0.2);
      context.lineTo(x + size * 0.8, y + size * 0.8);
      context.stroke();
    } else {
      context.beginPath();
      context.arc(x + size * 0.75, y + size * 0.5, size * 0.28, -0.9, 0.9);
      context.stroke();
    }
  }

  function drawHud(state, best, muted) {
    const barH = 66;
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, barH);
    context.textBaseline = 'top';
    text(scoreLabel(Math.floor(state.score)), 24, 12, 30, PALETTE.hudText, 'left', 'bold');
    text(bestLabel(Math.floor(best)), 24, 44, 15, PALETTE.hudMuted, 'left');
    // Centre: stage, distance and the road to freedom.
    const stage = STAGES[state.stage];
    const dist = Math.floor(state.distance);
    text(`${stage.day.toUpperCase()} · ${stage.name} — ${dist}m / 1500m`, FIELD.width / 2, 10, 20, PALETTE.hudText, 'center', 'bold');
    const barW = 300;
    const barX = FIELD.width / 2 - barW / 2;
    rect(barX, 38, barW, 12, 'rgba(255,255,255,0.18)');
    rect(barX, 38, barW * Math.min(1, state.distance / 1500), 12, PALETTE.corn);
    ellipse(barX + barW * Math.min(1, state.distance / 1500), 44, 9, 7, PALETTE.turkeyBody);
    // Right: lives, shield and dash icons, and the farmer meter.
    const firstLife = FIELD.width - 24 - LIVES * (LIFE_SIZE + LIFE_GAP) + LIFE_GAP - 96;
    text('LIVES', firstLife - 12, 14, 18, PALETTE.hudText, 'right', 'bold');
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(firstLife + life * (LIFE_SIZE + LIFE_GAP), 12, life < state.lives);
    }
    // A gold shield when the gravy boat is up, a white feather while dashing:
    // left of the LIVES label, so they never cover its letters.
    let iconX = firstLife - 112;
    if (state.turkey.shield) {
      context.fillStyle = PALETTE.corn;
      context.beginPath();
      context.moveTo(iconX, 14);
      context.lineTo(iconX + 16, 14);
      context.lineTo(iconX + 16, 25);
      context.quadraticCurveTo(iconX + 16, 33, iconX + 8, 37);
      context.quadraticCurveTo(iconX, 33, iconX, 25);
      context.closePath();
      context.fill();
      iconX -= 28;
    }
    if (state.turkey.dashTimer > 0) {
      ellipse(iconX + 8, 26, 5, 11, PALETTE.feather, -0.5);
      iconX -= 28;
    }
    // The farmer meter: how close he is, green to red; label above its bar.
    const gap = state.farmer.gap;
    const meterW = 150;
    const meterX = FIELD.width - 24 - meterW;
    text('FARMER', meterX, 38, 13, PALETTE.hudMuted, 'left', 'bold');
    rect(meterX, 53, meterW, 10, 'rgba(255,255,255,0.18)');
    const closeness = Math.max(0, Math.min(1, 1 - gap / 320));
    rect(meterX, 53, meterW * closeness, 10, closeness > 0.75 ? '#e5534b' : closeness > 0.45 ? '#e8912d' : '#5a8a3a');
    // Pause and mute buttons, top-right corner.
    drawPauseIcon(FIELD.width - 88, 16, 18);
    drawMuteIcon(FIELD.width - 52, 14, 22, muted);
    // Hide prompt above a nearby hiding spot.
    if (state.elapsed < 6) {
      text('SPACE / CLICK jump  •  ↓ slide & hide  •  P pause  •  M mute', FIELD.width / 2, FIELD.height - 34, 18, PALETTE.toast, 'center');
    }
  }

  function drawToasts(state) {
    if (state.toasts.length === 0) return;
    const toast = state.toasts[state.toasts.length - 1];
    const alpha = Math.min(1, (toast.t / toast.max) * 3, (toast.max - toast.t) * 4 + 0.4);
    context.globalAlpha = Math.max(0, Math.min(1, alpha));
    context.textBaseline = 'alphabetic';
    const size = 26;
    context.font = `bold ${size}px ${FONT}`;
    const w = context.measureText(toast.text).width + 48;
    const x = (FIELD.width - w) / 2;
    const y = 96;
    context.fillStyle = 'rgba(30, 16, 10, 0.78)';
    context.beginPath();
    context.roundRect(x, y, w, 46, 23);
    context.fill();
    text(toast.text, FIELD.width / 2, y + 31, size, PALETTE.toast, 'center', 'bold');
    context.globalAlpha = 1;
  }

  function drawHidePrompt(state) {
    if (state.turkey.hidden || !state.turkey.grounded || state.over) return;
    for (const item of state.obstacles) {
      if (!item.active || !HIDE_KINDS.has(item.kind)) continue;
      const d = Math.abs(item.x + item.width / 2 - (state.turkey.x + TURKEY.width / 2));
      if (d < 130) {
        const bounce = Math.sin(state.elapsed * 6) * 4;
        text('▼  HIDE!  press ↓', item.x + item.width / 2, item.y - 18 + bounce, 22, PALETTE.toast, 'center', 'bold');
        return;
      }
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 18);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 18);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 23, PALETTE.corn, 'center', 'bold');
  }

  const TITLE_LINES = [
    'Thanksgiving is tomorrow. You are the turkey.',
    'Outrun the farmer through the farmyard,',
    'the barn and the kitchen.',
    'Jump the fences and ovens. Slide under the cleavers.',
    'Hide in haystacks and barrels when he gets too close.',
    'Corn scores. Gravy shields. Feathers make you fly.',
    '',
  ];
  const PAUSED_LINES = ['The farmer waits. The oven stays hot.'];
  const ESCAPED_LINES = ['', 'The woods are safe. For now.', ''];
  const CAUGHT_LINES = ['', 'The farmer is already preheating the oven…', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 10 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[6] = bestLabel(Math.floor(best));
      drawPanel('GOBBLE RUN', TITLE_LINES, 'Press SPACE or click to start');
      return;
    }
    drawHud(state, best, muted);
    drawToasts(state);
    drawHidePrompt(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const lines = state.escaped ? ESCAPED_LINES : CAUGHT_LINES;
      lines[0] = finalLabel(Math.floor(state.score));
      lines[2] = bestLabel(Math.floor(best));
      drawPanel(state.escaped ? 'YOU ESCAPED!' : 'CAUGHT FOR DINNER', lines, 'Press SPACE or click to run again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, fieldPoint };
}
