// v1.41: binary files (.glb) are sent by GitHub Pages as they are, without compression. Next to each such file there is
// a gzipped copy (name + '.gz'); it is fetched and unpacked here with DecompressionStream (Chrome 80+, Safari 16.4+).
// Browsers without it, or any failure, get the plain file. Nothing else changes: the bytes are the same file.
export async function fetchBin(url) {
  const ok = (r) => { if (!r.ok) throw new Error(url + ' ' + r.status); return r; };
  if (typeof DecompressionStream === 'function') {
    try {
      const u = new URL(url, location.href); u.pathname += '.gz';
      const b = new Uint8Array(await ok(await fetch(u.href)).arrayBuffer());
      if (b[0] !== 0x1f || b[1] !== 0x8b) return b.buffer;   // already unpacked on the way (a server that sent it as Content-Encoding: gzip)
      return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    } catch (e) { console.warn('[gz] plain file instead', url, e); }
  }
  return (await ok(await fetch(url))).arrayBuffer();
}
/** GLTFLoader.loadAsync(url), fetching through fetchBin (textures referenced by the file resolve next to `url`). */
export async function loadGlb(loader, url) {
  const buf = await fetchBin(url);
  return new Promise((res, rej) => loader.parse(buf, new URL('.', new URL(url, location.href)).href, res, rej));
}
