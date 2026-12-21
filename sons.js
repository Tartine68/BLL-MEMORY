/* Bruitages fabriqués par le téléphone (Web Audio) : aucun fichier son à charger */
const SONS = (() => {
  const CLE = location.pathname.includes("animateur") ? "bllm_son_tv" : "bllm_son"; let c, bus, actif = true;
  try { actif = localStorage.getItem(CLE) !== "0" } catch (e) {}
  function brancher(ctx) { c = ctx; const k = c.createDynamicsCompressor(); bus = c.createGain(); bus.gain.value = .55; bus.connect(k); k.connect(c.destination) }
  function reveil() { if (!c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; brancher(new A()) } if (c.state !== "running") c.resume && c.resume() }
  function note(f, t, d, v, type = "sine", f2) {
    const o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + .008); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
    o.connect(g); g.connect(bus); o.start(t0); o.stop(t0 + d + .02);
  }
  const cloche = (f, t, v = .35) => { note(f, t, 1.1, v); note(f * 2.76, t, .5, v * .35); note(f * 5.4, t, .22, v * .15) };
  function souffle(t, d, v, f1, f2) {
    const n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(), t0 = c.currentTime + t; s.buffer = b; q.type = "bandpass"; q.Q.value = .8;
    q.frequency.setValueAtTime(f1, t0); q.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + d * .45); g.gain.exponentialRampToValueAtTime(.0001, t0 + d); s.connect(q); q.connect(g); g.connect(bus); s.start(t0);
  }
  const L = {
    page() { souffle(0, .26, .5, 700, 4200); souffle(.2, .12, .35, 2500, 500) },
    tic(pair) { note(pair ? 1500 : 1050, 0, .05, .3, "square"); note(260, 0, .06, .3, "triangle") },
    bon() { [784, 988, 1175, 1568].forEach((f, i) => cloche(f, i * .09)) },
    faux() { note(233, 0, .3, .3, "sawtooth", 208); note(196, .3, .65, .3, "sawtooth", 139) },
    temps() { for (let i = 0; i < 9; i++) note(i % 2 ? 1760 : 2093, i * .055, .09, .28, "triangle"); note(150, .55, .4, .5, "sine", 70) },
    fin() { [[523, 0], [659, .16], [784, .32], [1047, .5], [880, .74], [1047, .9], [1319, 1.08]].forEach(([f, t]) => { cloche(f, t, .32); note(f / 2, t, .3, .16, "triangle") }); [523, 659, 784].forEach(f => note(f, 1.08, 1.3, .13, "triangle")) }
  };
  return { reveil, brancher, L, jouer(n, x) { if (!actif || !c) return; try { L[n](x) } catch (e) {} }, get actif() { return actif }, basculer() { actif = !actif; try { localStorage.setItem(CLE, actif ? "1" : "0") } catch (e) {} if (actif) { reveil(); this.jouer("bon") } } };
})();
