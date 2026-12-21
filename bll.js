/* BLL Mémory : lecture et écriture du fichier chiffré photos.bll (AES-256-GCM, clé dérivée du code) */
const BLL = (() => {
  const MAGIC = "BLL1", TOURS = 1000000;
  const norm = c => (c || "").normalize("NFD").toUpperCase().replace(/[^A-Z0-9]/g, "");
  async function cle(code, sel) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(norm(code)), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: sel, iterations: TOURS, hash: "SHA-256" }, base,
      { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function ouvrir(buf, code) {
    const b = new Uint8Array(buf);
    if (new TextDecoder().decode(b.slice(0, 4)) !== MAGIC) throw new Error("fichier");
    let clair;
    try { clair = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(20, 32) }, await cle(code, b.slice(4, 20)), b.slice(32)); }
    catch (e) { throw new Error("code"); }
    const n = new DataView(clair).getUint32(0, true);
    const d = JSON.parse(new TextDecoder().decode(new Uint8Array(clair, 4, n)));
    for (const p of d.photos) { p.blob = new Blob([new Uint8Array(clair, 4 + n + p.o, p.l)], { type: "image/jpeg" }); p.url = URL.createObjectURL(p.blob); }
    return d;
  }
  async function fermer(d, code) {
    const bl = []; let o = 0;
    const photos = [];
    for (const p of d.photos) { const u = new Uint8Array(await p.blob.arrayBuffer()); photos.push({ y: p.y, q: p.q, m: p.m ? 1 : 0, o, l: u.length }); o += u.length; bl.push(u); }
    const j = new TextEncoder().encode(JSON.stringify({ lieux: d.lieux, photos }));
    const clair = new Uint8Array(4 + j.length + o);
    new DataView(clair.buffer).setUint32(0, j.length, true); clair.set(j, 4);
    let k = 4 + j.length; for (const u of bl) { clair.set(u, k); k += u.length; }
    const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await cle(code, sel), clair);
    return new Blob([new TextEncoder().encode(MAGIC), sel, iv, ct], { type: "application/octet-stream" });
  }
  return { ouvrir, fermer, norm };
})();
