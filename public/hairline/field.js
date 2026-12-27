/**
 * Field: a floor of small blocks, the model waiting to be asked. Blocks rise
 * towards the pointer, and a press sends a ring travelling out from it. The
 * slider is how far the rise reaches.
 */
const { Cam, clamp, facing, fit, prism, proj, put, rings, solid, spring, stepS, unproj, reducedMotion,
  disposer, mk, pointer, register } = HL;

const N = 7, CELL = 23, SIZE = 18, LIFT = 34, TOP = 66, SPEED = 130, BAND = 15, LIFE = 1.5;

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let reach = value;
  const C = Cam(45, 0.5, 1.34), W = (N - 1) * CELL + SIZE;
  fit(C, [[0, 0, 0], [W, W, 0], [W, 0, 0], [0, W, 0], [0, 0, TOP]], 200, 166);
  const P = proj(C), front = facing(C), g = mk("g", {}, svg);

  /* rest: a slope climbing to the far corner, so the still picture already leans somewhere */
  const rest = (i, j) => 5 + 26 * Math.exp(-((i - 1) ** 2 + (j - 2) ** 2) / 5) + 12 * Math.exp(-((i - 5) ** 2 + (j - 4) ** 2) / 3);

  const blocks = [];
  for (let d = 0; d <= 2 * (N - 1); d++) {
    for (let i = Math.max(0, d - N + 1); i <= Math.min(d, N - 1); i++) {
      const j = d - i, x = i * CELL, y = j * CELL;
      const [ring, inner] = rings(x, y, x + SIZE, y + SIZE, 5, 1.4);
      const h = rest(i, j);
      blocks.push({ i, j, cx: x + SIZE / 2, cy: y + SIZE / 2, ring, inner, h, sp: spring(h), el: solid(g), drawn: -1 });
    }
  }
  const home = blocks.find((b) => b.i === 1 && b.j === 2);
  let lit = home, waves = [];
  lit.el.sil.classList.add("hi");

  function light(b) {
    if (b === lit) return;
    lit.el.sil.classList.remove("hi");
    lit = b;
    lit.el.sil.classList.add("hi");
  }

  const loop = register(stage, (dt, now) => {
    let moving = false;
    waves = waves.filter((w) => now - w.at < LIFE * 1000);
    for (const b of blocks) {
      if (stepS(b.sp, dt)) moving = true;
      let z = b.sp.x;
      for (const w of waves) {
        const t = (now - w.at) / 1000, off = Math.hypot(b.cx - w.x, b.cy - w.y) - SPEED * t;
        z += 22 * (1 - t / LIFE) * Math.exp(-(off * off) / (2 * BAND * BAND));
      }
      z = clamp(z, 3, TOP);
      if (Math.abs(z - b.drawn) > 0.05) {
        b.drawn = z;
        put(b.el, prism(P, front, b.ring, b.inner, 0, z));
      }
    }
    return moving || waves.length > 0;
  });
  bag.add(loop.unregister);

  /* the pointer is read on the floor at a middle height, which never moves */
  function at([sx, sy]) {
    const [x, y] = unproj(C, sx, sy, 20);
    return x > -CELL && y > -CELL && x < W + CELL && y < W + CELL ? [x, y] : null;
  }

  function leave() {
    for (const b of blocks) b.sp.t = b.h;
    light(home);
    read.textContent = "rest";
    loop.wake();
  }

  function move(p) {
    const q = at(p);
    if (!q) return leave();
    let near = home, best = Infinity;
    for (const b of blocks) {
      const d = Math.hypot(b.cx - q[0], b.cy - q[1]);
      b.sp.t = b.h * 0.5 + LIFT * Math.exp(-(d * d) / (2 * reach * reach));
      if (d < best) { best = d; near = b; }
    }
    light(near);
    read.textContent = `${near.i + 1}·${near.j + 1}`;
    loop.wake();
  }

  function down(p) {
    const q = at(p);
    if (!q) return;
    move(p);
    if (!reducedMotion()) waves.push({ x: q[0], y: q[1], at: performance.now() });
    if (waves.length > 4) waves.shift();
    loop.wake();
  }

  bag.add(pointer(stage, { move, down, leave }));
  bag.add(() => svg.replaceChildren());

  return { set: (v) => { reach = v; }, destroy: bag.dispose };
}

hairline({
  name: "field",
  means: "A floor of blocks that rises towards the pointer. Press to send a ring across it.",
  rules: [1, 3, 8, 9],
  range: [18, 32, 48],
  tour: [[130, 160], [220, 200], [280, 150], null],
  mount,
});
