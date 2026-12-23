/* ============================================================
   utils.js — small helpers used across the project
   ============================================================ */

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function rand(a, b) {
  return a + Math.random() * (b - a);
}
function randInt(a, b) {
  return Math.floor(rand(a, b + 1));
}
function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function pickWeighted(items, weights) {
  let total = 0;
  for (const it of items) total += weights[it] || 0;
  if (total <= 0) return items[0];
  let r = Math.random() * total;
  for (const it of items) {
    r -= weights[it] || 0;
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

function hash2(x, y) {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    b = n & 255;
  r = clamp(Math.round(r * amt), 0, 255);
  g = clamp(Math.round(g * amt), 0, 255);
  b = clamp(Math.round(b * amt), 0, 255);
  return `rgb(${r},${g},${b})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
