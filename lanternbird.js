// 光影灯笼鸟 —— 网页与耳环固件共用的同一份鸟。
// 自上而下（或自下仰望）看去的一只发光海鸟：细长的翼、后缘一排分开的飞羽、
// 像灯笼骨架一样分节的身体，喙尖一点暖橙。局部坐标：机头朝 +x，翼展沿 y。
'use strict';
const LanternBird = (() => {
  const TAU = Math.PI * 2;

  // flap: 振翅相位（弧度）。返回翼展系数与翼的前后掠。
  function pose(flap, glide = 0) {
    const c = Math.cos(flap);
    const span = 1 - glide + glide * .98;
    return {
      reach: (.42 + .58 * Math.abs(c)) * span + glide * .0,   // 俯视时翼的投影长度
      sweep: .10 + .14 * Math.sin(flap) * (1 - glide),         // 下拍时翼尖略前探
      lift: c,
    };
  }

  function wingPath(g, L, side, p) {
    const W = L * 1.18 * p.reach;                // 单侧翼展
    const root = L * .05, chord = L * .24;
    const tipX = -L * p.sweep - L * .08, tipY = side * W;
    g.moveTo(root + chord * .35, side * L * .04);
    // 前缘：先向外略前探，再向翼尖收
    g.bezierCurveTo(root + chord * .55, side * W * .35, tipX + L * .30, side * W * .85, tipX, tipY);
    // 后缘：从翼尖回来，带 5 道分开的飞羽缺口
    const inner = side * L * .07;
    const n = 4;
    let x0 = tipX - L * .02, y0 = tipY * .9;
    g.quadraticCurveTo(tipX - L * .06, tipY * .93, x0, y0);
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / (n + 1);
      const fy = mix(y0, inner, .25 + t * .62);
      const fx = mix(x0, root - chord * .55, .25 + t * .7);
      const notch = L * (.13 - i * .012);
      g.lineTo(fx - notch * .1, fy + side * L * .05);
      g.lineTo(fx - notch, fy + side * L * .035);       // 一根根分开的长羽，像梳齿
      g.lineTo(fx - notch, fy + side * L * .012);
      g.lineTo(fx - notch * .12, fy - side * L * .002);
    }
    g.lineTo(root - chord * .45, side * L * .05);
    g.closePath();
  }

  function bodyPath(g, L) {
    g.moveTo(L * .56, 0);
    g.bezierCurveTo(L * .46, -L * .05, L * .2, -L * .075, -L * .08, -L * .06);
    g.lineTo(-L * .42, -L * .03);
    g.lineTo(-L * .58, -L * .085);                  // 叉尾
    g.lineTo(-L * .50, 0);
    g.lineTo(-L * .58, L * .085);
    g.lineTo(-L * .42, L * .03);
    g.lineTo(-L * .08, L * .06);
    g.bezierCurveTo(L * .2, L * .075, L * .46, L * .05, L * .56, 0);
    g.closePath();
  }

  function mix(a, b, t) { return a + (b - a) * t; }

  // 画一只鸟。L：机身长度（像素）。light：0..1 发光强度。
  function draw(g, x, y, heading, L, flap, opt = {}) {
    const light = opt.light ?? 1, alpha = opt.alpha ?? 1, glide = opt.glide ?? 0;
    const p = pose(flap, glide);
    g.save();
    g.translate(x, y); g.rotate(heading);
    g.globalAlpha = alpha;
    // 外发光
    if (opt.glow !== false) {
      g.shadowColor = `rgba(255,226,180,${.85 * light})`;
      g.shadowBlur = L * (.35 + .25 * light) * (opt.glowScale ?? 1);
    }
    const fill = g.createLinearGradient(-L * .3, -L, L * .3, L);
    fill.addColorStop(0, `rgb(255,250,238)`);
    fill.addColorStop(.5, `rgb(${Math.round(mix(205, 255, light))},${Math.round(mix(196, 246, light))},${Math.round(mix(180, 228, light))})`);
    fill.addColorStop(1, `rgb(255,244,222)`);
    g.fillStyle = fill;
    g.beginPath();
    wingPath(g, L, -1, p); wingPath(g, L, 1, p);
    g.fill();
    g.beginPath(); bodyPath(g, L); g.fill();
    g.shadowBlur = 0;
    // 灯笼骨架：翼根与身体的细线
    g.strokeStyle = `rgba(150,118,82,${.45 * alpha})`;
    g.lineWidth = Math.max(.6, L * .012);
    g.beginPath();
    for (const s of [-1, 1]) {
      const W = L * 1.18 * p.reach;
      g.moveTo(L * .12, s * L * .06); g.lineTo(-L * p.sweep - L * .02, s * W * .78);
    }
    for (let i = 0; i < 4; i++) {
      const bx = L * (.36 - i * .16);
      g.moveTo(bx, -L * .055); g.lineTo(bx - L * .015, L * .055);
    }
    g.stroke();
    // 喙尖暖橙
    g.fillStyle = `rgba(255,140,60,${.95 * alpha})`;
    g.beginPath(); g.moveTo(L * .62, 0); g.lineTo(L * .50, -L * .022); g.lineTo(L * .50, L * .022); g.closePath(); g.fill();
    g.restore();
  }

  return { draw, pose, TAU };
})();
if (typeof module !== 'undefined') module.exports = LanternBird;
