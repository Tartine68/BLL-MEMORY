/* Liaison de secours : quand un téléphone ne peut pas joindre la télé en direct (4G, wifi filtré),
   les messages passent par un relais public. Ils sont chiffrés avec une clé tirée du code : le relais ne voit que du bruit. */
const RELAIS = (() => {
  const SERVEURS = window.BLLM_RELAIS || ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
  const alea = () => [...crypto.getRandomValues(new Uint8Array(9))].map(x => x.toString(16).padStart(2, "0")).join("");
  let memo;
  /* Nom de salle et clé, dérivés lentement du code pour qu'on ne puisse pas le retrouver */
  function secrets(code) {
    const n = BLL.norm(code); if (memo && memo.n === n) return memo.p;
    const p = (async () => {
      const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(n), "PBKDF2", false, ["deriveBits"]);
      const b = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: new TextEncoder().encode("bllm-salle-2"), iterations: 1000000, hash: "SHA-512" }, base, 512));
      return { salle: "bllm" + [...b.slice(0, 12)].map(x => x.toString(16).padStart(2, "0")).join(""), cle: await crypto.subtle.importKey("raw", b.slice(32), "AES-GCM", false, ["encrypt", "decrypt"]) };
    })(); memo = { n, p }; return p;
  }
  async function chiffrer(cle, o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cle, new TextEncoder().encode(JSON.stringify(o)))), r = new Uint8Array(12 + c.length); r.set(iv); r.set(c, 12); return r }
  async function lire(cle, u) { try { u = new Uint8Array(u); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.slice(0, 12) }, cle, u.slice(12)))) } catch (e) { return null } }
  const brancher = url => mqtt.connect(url, { clientId: "bllm" + alea(), clean: true, reconnectPeriod: 3000, connectTimeout: 8000, keepalive: 20, protocolVersion: 4 });
  /* Même forme qu'une connexion PeerJS : open, send, close, on */
  function faireConn(emettre) {
    const f = {}; let n = 0, file = Promise.resolve(), recu = 0;
    const c = { open: true, relais: true, on(e, g) { (f[e] ||= []).push(g) }, dire(e, x) { (f[e] || []).forEach(g => g(x)) }, brut(k, m) { const s = ++n; file = file.then(() => emettre({ k, s, m })).catch(() => {}) },
      send(m) { if (c.open) c.brut("m", m) }, close() { if (!c.open) return; c.brut("fin"); c.couper() }, couper() { if (c.open) { c.open = false; c.dire("close") } },
      arrive(x) { if (!c.open || x.s <= recu) return; recu = x.s; c.vu = Date.now(); if (x.k === "m") c.dire("data", x.m); else if (x.k === "fin") c.couper() }, vu: Date.now() };
    return c;
  }
  async function tele(code, surConn, surEtat) {
    const { salle, cle } = await secrets(code), clients = [], conns = {};
    SERVEURS.forEach((url, i) => { const cl = brancher(url); clients.push(cl); let file = Promise.resolve();
      cl.on("connect", () => cl.subscribe(salle + "/t", { qos: 1 }, () => surEtat())); cl.on("close", surEtat); cl.on("error", () => {});
      cl.on("message", (t, u) => { file = file.then(async () => { const x = await lire(cle, u); if (!x || typeof x.de !== "string" || !/^[0-9a-f]{18}$/.test(x.de)) return; const id = i + x.de;
        if (!conns[id]) { if (x.k !== "salut") return; const c = conns[id] = faireConn(async o => cl.publish(salle + "/p/" + x.de, await chiffrer(cle, o), { qos: 1 })); c.on("close", () => setTimeout(() => delete conns[id], 5000)); surConn(c); c.brut("ok") }
        else if (x.k === "salut") { conns[id].vu = Date.now(); if (conns[id].open) conns[id].brut("ok") } else conns[id].arrive(x) }) }) });
    const ronde = setInterval(() => Object.values(conns).forEach(c => { if (Date.now() - c.vu > 14000) c.couper() }), 3000);
    return { pret: () => clients.some(c => c.connected), fermer() { clearInterval(ronde); clients.forEach(c => c.end(true)) } };
  }
  function telephone(code, surConn) {
    let fini = false, gagnant = null; const clients = [], minuteurs = [];
    const arreter = garde => { clients.forEach(c => { if (c !== garde) c.end(true) }) };
    secrets(code).then(({ salle, cle }) => { if (fini) return; SERVEURS.forEach(url => { const cl = brancher(url), moi = alea(); clients.push(cl); let file = Promise.resolve();
      const emettre = async o => cl.publish(salle + "/t", await chiffrer(cle, { ...o, de: moi }), { qos: 1 }), c = faireConn(emettre);
      cl.on("error", () => {}); cl.on("connect", () => cl.subscribe(salle + "/p/" + moi, { qos: 1 }, () => { if (!gagnant && !fini) emettre({ k: "salut" }) }));
      minuteurs.push(setInterval(() => { if (fini || !cl.connected) return; if (!gagnant) emettre({ k: "salut" }); else if (gagnant === c) c.brut("vivant") }, 3000));
      cl.on("message", (t, u) => { file = file.then(async () => { const x = await lire(cle, u); if (!x || fini) return; if (!gagnant) { gagnant = c; arreter(cl); surConn(c) } if (gagnant === c) c.arrive(x) }) }) }) });
    return { fermer() { if (fini) return; if (gagnant) gagnant.close(); minuteurs.forEach(clearInterval); fini = true; setTimeout(() => arreter(), gagnant ? 400 : 0) } };
  }
  return { secrets, tele, telephone };
})();
