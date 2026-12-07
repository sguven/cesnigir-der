// IP → { il, mobil } (yalnız Türkiye). Veri: tr-ip.json (araclar/konum-verisi.js üretir). IP hiçbir yere yazılmaz.
export function hazirla(veri) {
  const v4 = { a: new Float64Array(veri.v4.s.length), b: new Float64Array(veri.v4.s.length), k: veri.v4.k };
  let x = 0;
  for (let i = 0; i < veri.v4.s.length; i++) { x += veri.v4.s[i]; v4.a[i] = x; x += veri.v4.u[i]; v4.b[i] = x; }
  const v6 = { a: [], b: [], k: veri.v6.k };
  let y = 0n;
  for (let i = 0; i < veri.v6.s.length; i++) { y += BigInt('0x' + veri.v6.s[i]); v6.a.push(y); y += BigInt('0x' + veri.v6.u[i]); v6.b.push(y); }
  return { il: veri.il, v4, v6 };
}
function ara(t, n) {
  let lo = 0, hi = t.a.length - 1, bul = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (t.a[m] <= n) { bul = m; lo = m + 1; } else hi = m - 1; }
  return bul >= 0 && n <= t.b[bul] ? t.k[bul] : null;
}
function v4sayi(s) {
  const p = s.split('.');
  if (p.length !== 4) return null;
  let n = 0;
  for (const q of p) { if (!/^\d{1,3}$/.test(q) || +q > 255) return null; n = n * 256 + +q; }
  return n;
}
// IPv6 adresinin ilk 64 biti (ağ kısmı)
function v6on(s) {
  s = s.split('%')[0];
  if (!/^[0-9a-f:]+$/i.test(s) || s.split('::').length > 2) return null;
  const [sol, sag] = s.includes('::') ? s.split('::') : [s, null];
  const A = sol ? sol.split(':') : [], B = sag === null ? [] : (sag ? sag.split(':') : []);
  const gruplar = sag === null ? A : A.concat(Array(8 - A.length - B.length).fill('0'), B);
  if (gruplar.length !== 8 || gruplar.some(g => !/^[0-9a-f]{1,4}$/i.test(g))) return null;
  return BigInt('0x' + gruplar.slice(0, 4).map(g => g.padStart(4, '0')).join(''));
}
export function konumBul(t, ip) {
  ip = String(ip || '').trim();
  const m = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (m) ip = m[1];
  let k = null;
  if (ip.includes('.')) { const n = v4sayi(ip); if (n === null) return null; k = ara(t.v4, n); }
  else if (ip.includes(':')) { const n = v6on(ip); if (n === null) return null; k = ara(t.v6, n); }
  if (k === null) return null;   // Türkiye aralığında değil
  return { il: k >= 162 ? '' : t.il[k >> 1], mobil: (k & 1) === 1 };
}
