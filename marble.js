// 水底的金绿大理石纹：赭金、深绿、近黑的流纹，夹几点铁锈红。
// 同一份代码生成网页纹理和耳环固件里的 RGB565 贴图。
'use strict';
const Marble = (() => {
  function makeNoise(seed) {
    const hash = (x, y) => {
      let h = Math.imul((x * 374761393 + y * 668265263 + seed * 1442695041) | 0, 1274126177);
      h ^= h >>> 13; h = Math.imul(h, 1103515245);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    const n = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    };
    return (x, y, oct = 5) => {
      let v = 0, amp = .5, f = 1;
      for (let i = 0; i < oct; i++) { v += amp * n(x * f, y * f); amp *= .5; f *= 2.03; }
      return v;
    };
  }
  const stops = [            // 位置, 颜色
    [0.00, [4, 10, 8]],
    [0.30, [10, 38, 26]],      // 深绿
    [0.42, [22, 62, 40]],
    [0.50, [70, 52, 22]],      // 过渡
    [0.60, [150, 108, 46]],    // 赭金
    [0.74, [205, 160, 86]],    // 亮金
    [0.86, [168, 118, 56]],
    [1.00, [96, 60, 26]],
  ];
  function palette(t) {
    t = Math.max(0, Math.min(1, t));
    for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) {
      const [a, ca] = stops[i - 1], [b, cb] = stops[i], u = (t - a) / (b - a);
      return ca.map((c, k) => c + (cb[k] - c) * u);
    }
    return stops[stops.length - 1][1];
  }
  // 返回 RGBA Uint8ClampedArray（w*h*4）
  function generate(w, h, seed = 7, scale = 1 / 150) {
    const fbm = makeNoise(seed), fbm2 = makeNoise(seed + 11);
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x * scale, v = y * scale;
      const qx = fbm(u + 1.7, v + 9.2), qy = fbm(u + 8.3, v + 2.8);
      const val = fbm(u + 2.6 * qx, v + 2.6 * qy);
      const vein = Math.abs(Math.sin((u * 3 + qx * 6) * 3.1));
      let c = palette(val * 1.55 - .22);
      if (vein < .06) c = c.map(k => k * .55);              // 细暗纹
      const speck = fbm2(u * 9, v * 9, 3);
      if (speck > .72 && val > .45) c = [c[0] * .9 + 40, c[1] * .55, c[2] * .4];   // 铁锈红点
      const i = (y * w + x) * 4;
      out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255;
    }
    return out;
  }
  return { generate };
})();
if (typeof module !== 'undefined') module.exports = Marble;
