// Golden bird earring — a line-for-line JavaScript port of Camellia_Earring.ino
// (same constants, same RGB565 blending, same arrays from earring_data.js).
'use strict';
const Earring = (() => {
  const Screen = 466, Center = 233, StripRows = 466, TwoPi = 6.28318530718;
  const D = window.EARRING_DATA;
  const dec = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
  const birdRgb = new Uint16Array(dec(D.birdRgb).buffer), birdAlpha = dec(D.birdAlpha);
  const emblemArt = new Uint16Array(dec(D.emblem).buffer);
  const BW = D.birdW, BH = D.birdH, EW = D.emblemW, EH = D.emblemH;
  const limit = (x, a, b) => Math.max(a, Math.min(b, x));
  const ease = x => { x = limit(x, 0, 1); return x * x * (3 - 2 * x); };
  const remainderf = (x, m) => x - m * Math.round(x / m);
  const constrain = limit;
  const State = { Rest: 0, Leaving: 1, Emblem: 2, Returning: 3 };

  const st = {
    tilt: 0, tiltSpeed: 0, wave: 0, waveSpeed: 76, targetTilt: 0,
    state: State.Rest, stateTime: 0, emblem: 0, birdVisible: 1, splashed: false, flySide: 1, searchLeft: 0,
    birdOffX: 0, birdOffY: 0, birdCos: 4096, birdSin: 0, birdInvScale: 4096,
    drops: Array.from({ length: 16 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, radius: 0, age: 0 })), splashDelay: 0,
    onState: null,
  };
  const waterline = new Int32Array(Screen), refractX = new Int32Array(Screen), refractY = new Int32Array(Screen), glimmer = new Int32Array(Screen);
  const metalRamp = new Uint16Array(EW + (EH >> 1));

  function blend(a, b, t) {
    const u = 32 - t;
    const rb = ((((a & 0xf81f) * u + (b & 0xf81f) * t) >>> 5) & 0xf81f);
    const g = ((((a & 0x07e0) * u + (b & 0x07e0) * t) >>> 5) & 0x07e0);
    return (rb | g) & 0xffff;
  }

  function setState(next) { st.state = next; st.stateTime = 0; st.splashed = false; if (st.onState) st.onState(next); }
  function command(what) {
    if (what === 'S') st.searchLeft = 20;
    if (what === 'F') st.searchLeft = 0;
    if (what === 'F' && st.state === State.Rest) { st.flySide = Math.random() < .5 ? 1 : -1; setState(State.Leaving); }
    else if (what === 'R' && st.state === State.Emblem) setState(State.Returning);
  }
  function tap() { command(st.state === State.Emblem ? 'R' : 'F'); }

  function updateMotion(dt, targetTilt, force) {
    const angleChange = remainderf(targetTilt - st.targetTilt, TwoPi);
    st.targetTilt = targetTilt;
    const error = remainderf(st.targetTilt - st.tilt, TwoPi);
    st.tiltSpeed += (error * 110 - st.tiltSpeed * 11 + force * 16) * dt;
    st.tiltSpeed = limit(st.tiltSpeed, -18, 18);
    st.tilt = remainderf(st.tilt + st.tiltSpeed * dt, TwoPi);
    st.waveSpeed += ((limit(angleChange / dt, -10, 10) * 8 - st.wave) * 40 - st.waveSpeed * 3.2 + force * 620) * dt;
    st.wave = limit(st.wave + st.waveSpeed * dt, -45, 45);
  }

  function waterSurface(along, time) {
    const u = limit((along - Center) / Center, -1.06, 1.06), edge = u * u;
    const ripple = .35 + Math.min(1.3, Math.abs(st.wave) * .16 + Math.abs(st.waveSpeed) * .03);
    return st.wave * (edge - .33) + Math.sin(u * 5 - time * 2.4) * ripple + Math.sin(u * 11 + time * 3.4 + Math.sin(u * 4 - time)) * ripple * .48;
  }

  function updateDrops(dt, time) {
    const nx = Math.sin(st.tilt), ny = Math.cos(st.tilt);
    st.splashDelay -= dt;
    if (Math.abs(st.tiltSpeed) > 3.1 && st.splashDelay <= 0) {
      st.splashDelay = .26;
      const side = st.tiltSpeed > 0 ? 1 : -1;
      let i = 0;
      for (const d of st.drops) {
        if (d.radius > 0) continue;
        const a = side * (66 + 24 * i), n = waterSurface(Center + Math.trunc(a), time) - 10 - i * 4, sp = 175 + i * 40, ac = side * (50 - i * 13);
        Object.assign(d, { x: a * ny + n * nx, y: -a * nx + n * ny, vx: -nx * sp - ny * ac, vy: -ny * sp + nx * ac, radius: 5 + i * 2.5, age: 0 });
        if (++i === 4) break;
      }
    }
    for (const d of st.drops) {
      if (d.radius <= 0) continue;
      d.age += dt; d.vx += nx * 510 * dt; d.vy += ny * 510 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      const rim = Center - 1.7 * d.radius, dist = Math.hypot(d.x, d.y);
      if (dist > rim) { const ax = d.x / dist, ay = d.y / dist, o = Math.max(0, d.vx * ax + d.vy * ay); d.x = ax * rim; d.y = ay * rim; d.vx -= o * 1.32 * ax; d.vy -= o * 1.32 * ay; }
      const a = d.x * ny - d.y * nx, n = d.x * nx + d.y * ny;
      const merged = d.age > .09 && n + .48 * d.radius >= waterSurface(Center + Math.trunc(a), time);
      if (merged) st.waveSpeed += (a >= 0 ? 1 : -1) * d.radius * 1.5;
      if (merged || d.age > 1.55) d.radius = 0;
    }
  }

  function splashAtBird(time, strength) {
    const nx = Math.sin(st.tilt), ny = Math.cos(st.tilt);
    for (let i = 0; i < 5; i++) {
      const d = st.drops.find(d => d.radius <= 0); if (!d) break;
      const a = (i - 2) * 34, n = waterSurface(Center + Math.trunc(a), time) - 6, sp = (170 + i * 25) * strength, ac = (i - 2) * 48;
      Object.assign(d, { x: a * ny + n * nx, y: -a * nx + n * ny, vx: -nx * sp + ny * ac, vy: -ny * sp - nx * ac, radius: 4 + (i % 3) * 2, age: 0 });
    }
    st.waveSpeed += st.flySide * 120 * strength;
  }

  function updateBird(dt, time) {
    st.stateTime += dt; st.searchLeft = Math.max(0, st.searchLeft - dt);
    const nx = Math.sin(st.tilt), ny = Math.cos(st.tilt);
    let lift = 0, scale = 1;
    const sway = st.wave * .45 + Math.sin(time * .7) * 4, bob = Math.sin(time * 1.15) * 3 + st.wave * .06;
    let roll = -st.wave * .0055 + Math.sin(time * .9) * .035;
    if (st.state === State.Leaving) {
      const p = st.stateTime / 1.25;
      lift = 560 * p * p; roll += st.flySide * .28 * ease(p * 1.4); scale = 1 + .14 * ease(p); st.birdVisible = 1;
      if (!st.splashed && st.stateTime > .14) { st.splashed = true; splashAtBird(time, 1); }
      st.emblem = ease((st.stateTime - .55) / 1.3);
      if (p >= 1) setState(State.Emblem);
    } else if (st.state === State.Emblem) {
      st.birdVisible = 0; st.emblem = Math.min(1, st.emblem + dt / 1.3);
    } else if (st.state === State.Returning) {
      const p = Math.min(1, st.stateTime / 1.05), k = 1 - p;
      lift = 560 * k * k; roll += st.flySide * .22 * k; scale = 1 + .14 * k; st.birdVisible = 1;
      st.emblem = Math.max(0, 1 - st.stateTime / .7);
      if (!st.splashed && p > .86) { st.splashed = true; splashAtBird(time, .8); }
      if (p >= 1) setState(State.Rest);
    } else { st.birdVisible = 1; st.emblem = Math.max(0, st.emblem - dt / .7); }
    const along = sway + st.flySide * lift * .22, up = lift - bob;
    st.birdOffX = Math.trunc(along * ny - up * nx); st.birdOffY = Math.trunc(-along * nx - up * ny);
    st.birdCos = Math.trunc(Math.cos(roll) * 4096); st.birdSin = Math.trunc(Math.sin(roll) * 4096);
    st.birdInvScale = Math.trunc(4096 / scale);
  }

  function updateMetal(time, roll) {
    const shades = [0x6143, 0xbd0c, 0xf6d6, 0x9bc8, 0x6245, 0xef15, 0xb4ab, 0x6245];
    const gleam = limit(.52 + .23 * Math.sin(time * .85) + .18 * Math.sin(roll), .18, .83), count = metalRamp.length;
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1), shade = u * 7, index = Math.min(6, Math.trunc(shade));
      const base = blend(shades[index], shades[index + 1], Math.trunc(32 * (shade - index)));
      const glint = limit(1 - Math.abs(u - gleam) * 12, 0, 1);
      metalRamp[i] = blend(base, 0xffbd, Math.trunc(28 * glint * glint));
    }
  }

  function scenePixel(x, y, flowerAlpha, emblemAlpha) {
    let color = 0;
    if (flowerAlpha) {
      const bx = x - st.birdOffX, by = y - st.birdOffY;
      const u = ((((bx * st.birdCos + by * st.birdSin) >> 12) * st.birdInvScale) >> 12) + (BW >> 1);
      const v = ((((by * st.birdCos - bx * st.birdSin) >> 12) * st.birdInvScale) >> 12) + (BH >> 1);
      if (u >= 0 && v >= 0 && u < BW && v < BH) {
        const i = v * BW + u, a = birdAlpha[i];
        if (a > 6) color = blend(color, birdRgb[i], (a * flowerAlpha + 128) >> 8);
      }
    }
    const lx = x + (EW >> 1), ly = y + (EH >> 1);
    if (emblemAlpha && lx >= 0 && ly >= 0 && lx < EW && ly < EH) {
      const pixel = ly * EW + lx, mask = emblemArt[pixel];
      if (mask) {
        let metal = metalRamp[lx + (ly >> 1)];
        if (lx < 2 || ly < 2 || !emblemArt[pixel - 2 * EW - 2]) metal = blend(metal, 0xffbd, 14);
        else if (lx >= EW - 2 || ly >= EH - 2 || !emblemArt[pixel + 2 * EW + 2]) metal = blend(metal, 0x3984, 13);
        const coverage = Math.min(32, Math.trunc((mask >> 11) * 32 / 25));
        color = blend(color, metal, (emblemAlpha * coverage) >> 5);
      }
    }
    return color;
  }

  function render(time, out /* Uint16Array 466*466 */) {
    const Basis = 256, nx = Math.sin(st.tilt), ny = Math.cos(st.tilt);
    const gx = Math.trunc(Basis * nx), gy = Math.trunc(Basis * ny);
    const subjectX = Center - Math.trunc(nx * 7), subjectY = 239 + Math.trunc(st.wave * .10);
    const flowerAlpha = Math.trunc(32 * st.birdVisible + .5), emblemAlpha = Math.trunc(32 * st.emblem + .5);
    if (emblemAlpha) updateMetal(time, st.tilt);
    const glow = Center - Math.trunc(st.wave * 2.6);
    const pulse = Math.sin(time * TwoPi * 2);
    const beacon = st.searchLeft > 0 ? Math.trunc(17 + 13 * pulse) : 0, wash = st.searchLeft > 0 ? Math.trunc(2.5 + 2.5 * pulse) : 0;
    for (let i = 0; i < Screen; i++) {
      waterline[i] = Math.trunc(waterSurface(i, time));
      const bend = 3 + Math.sin(i * .076 - time * 5.3) * (3.6 + Math.abs(st.wave) * .26);
      refractX[i] = Math.trunc(ny * bend - nx * 2); refractY[i] = Math.trunc(-nx * bend - ny * 2);
      glimmer[i] = Math.max(8, 27 - Math.trunc(Math.abs(i - glow) / 12));
    }
    let o = 0;
    for (let y = 0; y < Screen; y++) {
      const sy = y - subjectY, cy = y - Center;
      let normal = -Center * gx + cy * gy, tangent = -Center * gy - cy * gx;
      for (let x = 0; x < Screen; x++, normal += gx, tangent += gy) {
        const cx = x - Center;
        if (cx * cx + cy * cy >= Center * Center) { out[o++] = 0; continue; }
        const along = constrain((tangent >> 8) + Center, 0, Screen - 1);
        const depth = (normal >> 8) - waterline[along];
        const refraction = constrain(depth + Center, 0, Screen - 1);
        const sx = x - subjectX;
        let color = scenePixel(sx + (depth > 0 ? refractX[refraction] : 0), sy + (depth > 0 ? refractY[refraction] : 0), flowerAlpha, emblemAlpha);
        if (depth > 0) {
          const caustic = Math.abs(((depth + (along >> 2) + refractX[refraction] * 3) & 63) - 31);
          if (caustic < 12) {
            const offset = Math.min(145, depth * 2 + 8);
            const pearl = scenePixel(sx - ((gx * offset) >> 8), sy - ((gy * offset) >> 8), flowerAlpha, emblemAlpha);
            if (pearl !== 0) color = blend(color, blend(pearl, 0xffff, 6), Math.trunc((12 - caustic) * Math.max(1, 12 - Math.trunc(depth / 20)) / 12));
          }
        }
        if (Math.abs(depth) <= 2) {
          const intensity = glimmer[along];
          const pearl = scenePixel(sx - ((gx * 8) >> 8), sy - ((gy * 8) >> 8), flowerAlpha, emblemAlpha);
          const edge = pearl !== 0 ? blend(pearl, 0xffff, 8) : 0x4208;
          color = blend(color, edge, Math.abs(depth) <= 1 ? intensity : Math.trunc(intensity / 3));
        }
        if (beacon) color = blend(color, 0xfef4, cx * cx + cy * cy >= (Center - 18) * (Center - 18) ? beacon : wash);
        out[o++] = color;
      }
    }
    // drops
    for (const d of st.drops) {
      if (d.radius <= 0) continue;
      const cx = Center + Math.trunc(d.x), cy = Center + Math.trunc(d.y), ext = Math.trunc(d.radius * 2.5) + 1;
      const sp = Math.hypot(d.vx, d.vy), ux = sp > 1 ? d.vx / sp : 0, uy = sp > 1 ? d.vy / sp : 1;
      const invL = 1 / (d.radius * (1 + Math.min(.8, sp / 400))), invW = 1 / (d.radius * .79);
      for (let y = Math.max(0, cy - ext); y < Math.min(Screen, cy + ext + 1); y++) for (let x = Math.max(0, cx - ext); x < Math.min(Screen, cx + ext + 1); x++) {
        const sx = x - Center, sy = y - Center;
        if (sx * sx + sy * sy >= Center * Center) continue;
        const dx = x - cx, dy = y - cy, a = (dx * ux + dy * uy) * invL, b = (dy * ux - dx * uy) * invW;
        const shape = a * a * (a < 0 ? .58 : 1) + b * b * (a < 0 ? 1 - a * .58 : 1);
        if (shape >= 1) continue;
        let color = scenePixel(cx + Math.trunc(dx * .68) - subjectX, cy + Math.trunc(dy * .68) - subjectY, flowerAlpha, emblemAlpha);
        color = blend(color, 0x0000, shape > .75 ? 6 : 2);
        if (shape > .76 || (dx < 0 && dy < 0 && shape > .12 && shape < .36)) color = blend(color, 0xffff, shape > .88 ? 15 : 10);
        out[y * Screen + x] = color;
      }
    }
  }

  function step(dt, targetTilt, force, time) {
    updateMotion(dt, targetTilt, force);
    updateDrops(dt, time);
    updateBird(dt, time);
  }
  return { st, step, render, command, tap, State, Screen };
})();
