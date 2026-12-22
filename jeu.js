/* Règles communes au téléphone et à l'écran télé */
const N = 30, DUREE = 30000, AIDE = 15000, MONTAGES = 4;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const mem = { get: k => { try { return localStorage.getItem("bllm_" + k) } catch (e) { return null } }, set: (k, v) => { try { localStorage.setItem("bllm_" + k, v) } catch (e) {} } };
const ANNEES = ["Deux mille dinde", "Deux mille houx", "Deux mille bûches", "Mille neuf cent sapin-dix", "L'an-guirlande", "L'an-dormi du canapé", "Deux mille treize à table", "L'an de graisse d'oie", "Deux mille neige", "Mille neuf cent quatre-vin-chaud"];
const QUEST = { annee: "C'était en quelle année ?", lieu: "C'était où ?", dept: "C'était dans quel département ?" };
const LOGO = '<div class="etiq"><h1>BLL<br>Mémory</h1><p>Les Noëls de la famille</p></div>';
const CHRONO = `<div class="chrono" role="timer"><svg viewBox="0 0 66 66" aria-hidden="true"><circle cx="33" cy="33" r="29"/><circle cx="33" cy="33" r="29" pathLength="100"/></svg><span>${DUREE / 1000}</span></div>`;
const points = (juste, e) => juste ? 500 + Math.round(500 * (1 - Math.min(DUREE, Math.max(0, e)) / DUREE)) : 0;
function alea(g) { return () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
function melange(a, r) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }
/* Chaque série est tirée au hasard par la télé, qui envoie les mêmes questions à tous les téléphones.
   Quatre montages par série, et deux photos au plus par Noël, sauf s'il n'y a pas assez de photos. */
/* evite : photos déjà sorties dans la soirée, reprises seulement s'il n'en reste plus assez */
function tirer(D, evite = new Set()) {
  const rm = alea(crypto.getRandomValues(new Uint32Array(1))[0]), parAn = {}, gardees = [], reste = [];
  const tout = melange(D.photos.map((_, i) => i), rm), ordre = tout.filter(i => !evite.has(i)).concat(tout.filter(i => evite.has(i))), mont = ordre.filter(i => D.photos[i].m).slice(0, MONTAGES);
  mont.concat(ordre.filter(i => !D.photos[i].m), ordre.filter(i => D.photos[i].m && !mont.includes(i))).forEach(i => { const y = D.photos[i].y; parAn[y] = (parAn[y] || 0) + 1; (parAn[y] <= 2 ? gardees : reste).push(i) });
  const lot = melange(gardees.concat(reste).slice(0, N), rm), nb = { annee: 0, lieu: 0, dept: 0 }, types = {};
  lot.slice().sort((a, b) => D.photos[a].q.length - D.photos[b].q.length).forEach(i => { const t = melange(D.photos[i].q, rm).sort((a, b) => nb[a] - nb[b])[0]; nb[t]++; types[i] = t });
  const vus = new Set();
  return lot.map(i => fabriquer(D, i, types[i], rm, vus));
}
/* Une seule réponse en jeu de mots par question : un leurre (année fantaisiste, ou lieu détourné) */
function fabriquer(D, ph, type, r, vus = new Set()) {
  const p = D.photos[ph], L = D.lieux, moi = L[p.y]; let bon, choix;
  if (type === "annee") {
    const y = +p.y, ans = Object.keys(L).map(Number).filter(a => a !== y && L[a].lieu !== moi.lieu && Math.abs(a - y) <= 6), g = ANNEES[Math.floor(r() * ANNEES.length)];
    bon = String(y); choix = [bon, ...melange(ans, r).slice(0, 2).map(String), g].map(v => ({ vrai: v, jeu: v }));
  } else {
    const vu = new Set([moi[type]]); bon = moi[type]; choix = [{ vrai: bon, jeu: bon }];
    for (const a of melange(Object.keys(L), r)) { const l = L[a]; if (!vu.has(l[type])) { vu.add(l[type]); choix.push({ vrai: l[type], jeu: l[type], j: l[type + "J"] }) } if (choix.length === 4) break }
    const leurre = choix[1 + Math.floor(r() * (choix.length - 1))]; if (leurre && leurre.j) leurre.jeu = leurre.j; choix.forEach(c => delete c.j);
  }
  choix = melange(choix, r); const b = choix.findIndex(c => c.vrai === bon);
  /* off : mauvaise réponse barrée à mi-temps (jamais l'année fantaisiste, trop facile à écarter) */
  const off = melange([0, 1, 2, 3].filter(k => k !== b && choix[k].jeu === choix[k].vrai && !(type === "annee" && !/^\d+$/.test(choix[k].vrai))), r)[0];
  /* indice : on prend un indice pas encore vu dans la série */
  let li = (moi.ind || {})[type] || []; if (!Array.isArray(li)) li = [li]; li = melange(li, r); const ind = li.find(t => !vus.has(t)) || li[0] || ""; vus.add(ind);
  return { ph, type, choix, bon: b, ind, off };
}
const ligneIndice = t => t ? `<p class="indice">Indice : ${esc(t)}</p>` : "";
function solution(D, ph) { const p = D.photos[ph], l = D.lieux[p.y]; return [p.q.includes("annee") && "Noël " + p.y, p.q.includes("lieu") && l.lieu, (p.q.includes("lieu") || p.q.includes("dept")) && l.dept].filter(Boolean).join(", ") }
/* Compte à rebours : dessine l'arc et le chiffre, tic-tac sur les 5 dernières secondes */
function lancerChrono(racine, dejaPasse, fin, aide) {
  const ch = racine.querySelector(".chrono"), arc = ch.querySelectorAll("circle")[1], chif = ch.querySelector("span"), t0 = performance.now() - dejaPasse; let sec = -1, raf, arret = false, aidee = false;
  const tic = () => { if (arret) return; const e = performance.now() - t0, n = Math.max(0, Math.ceil((DUREE - e) / 1000)); arc.style.strokeDashoffset = Math.min(100, e / DUREE * 100);
    if (n !== sec) { sec = n; chif.textContent = n; if (n <= 5 && n > 0) { ch.classList.add("vite"); SONS.jouer("tic", n % 2 === 0) } }
    if (aide && !aidee && e >= AIDE) { aidee = true; aide() }
    if (e >= DUREE) { arret = true; ch.classList.remove("vite"); return fin() } raf = requestAnimationFrame(tic) };
  tic(); return { ecoule: () => performance.now() - t0, stop() { arret = true; cancelAnimationFrame(raf); ch.classList.remove("vite") } };
}
const idSalle = async code => (await RELAIS.secrets(code)).salle;
const creerPeer = id => { const o = window.BLLM_PEER || {}; return id ? new Peer(id, o) : new Peer(o) };
/* QR code d'invitation : mène à la page des joueurs, code compris */
function qrInvitation(code) { const q = qrcode(0, "M"); q.addData(new URL("./", location.href).href + "#" + encodeURIComponent(code)); q.make(); return q.createSvgTag({ cellSize: 8, margin: 16, scalable: true }) }
async function garderAllume() { try { await navigator.wakeLock?.request("screen") } catch (e) {} }
async function chargerPack(code) { const r = await fetch("photos.bll", { cache: "no-cache" }); if (!r.ok) throw new Error("reseau"); return BLL.ouvrir(await r.arrayBuffer(), code) }
