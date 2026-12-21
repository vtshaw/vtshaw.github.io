/* game.js — the one playable thing on the homepage: an endless ASCII shooter in the opening strip.
   The whole game is played with LEFT and RIGHT (← → / A D, the mouse, or a finger). Nothing else is ever
   pressed: the ship fires by itself, picks things up by itself, and even choosing an upgrade is done by
   steering. Space only starts a run; Esc or P toggles pause, M toggles sound — none of them is needed to play.

   The loop
     - Things fall, the ship shoots them. Everything destroyed leaves experience (·). Enough of it and the
       ship levels up: three GATES come down the screen, each a different upgrade, and the gate the ship
       flies through is the one it takes. A run starts with one such choice.
     - 16 upgrades, each with several levels, so no two runs build the same ship (see UPS): more barrels,
       fire rate, damage, piercing, homing missiles, wingmen, blades that circle the ship, chain lightning,
       a laser, frost, a magnet, a shield that grows back, more hull, a bomb that goes off by itself when
       the ship would be hit, engines, critical hits.
     - A wave lasts 25 seconds, and each wave the whole site moves to its next palette. New enemies keep
       arriving (see FOES): rocks that split, drones, divers, gunners, splitters, bombers, mines, snipers,
       and from wave 6 elite versions that drop a chest (a free gate choice).
     - Some waves carry an event: a meteor shower (double experience), a swarm in formation, a supply ship.
     - Every fifth wave is a boss, of four kinds in turn: a carrier that launches drones, a wall of blocks
       that creeps down, a spiral gun, and twins. After the fourth the cycle starts again, tougher.
     - Pairs of upgrades make synergies (see SYN): own both and a third effect switches on, e.g. frost + piercing =
       frozen enemies burst into shards; homing + more barrels = missiles explode. A gate that would complete one says so.
     - It never ends: enemy hull, speed and numbers grow with the wave, and so does the ship.

   Everything on screen is drawn from characters, one at a time on a fixed pitch (the font would otherwise
   join pairs like <= into ligatures). The strip can be made taller or shorter with the grip on its bottom
   edge. Best score, best wave, the height and the sound setting are kept in localStorage. */
(function () {
  "use strict";
  const KEY = "hc-best-score", WKEY = "hc-best-wave", HKEY = "hc-open-h", SKEY = "hc-sound", WAVE = 25;
  const S = {
    ship: [" /^\\ ", "<=A=>"], wing: ["/v\\"],
    s: [["@"], ["#"], ["%"]],      // never * + or o: those are what the stars behind the game are made of
    m: [[".-.", "'-'"], ["/#\\", "\\#/"], ["(@)", "`-'"]],
    l: [[" .--. ", "( @@ )", " '--' "], [" /##\\ ", "|####|", " \\##/ "], [" ,%%. ", "{%%%%}", " `%%' "]],
    drone: ["<o>"], diver: ["\\=V=/", "  V  "], gunner: ["[=#=]", " | | "], splitter: ["<%%>", " \\/ "],
    bomber: ["(=O=)"], mine: [" _ ", "(*)", " ^ "], sniper: ["|=T=|", "  |  "], bee: ["\\v/"], supply: ["<[+]>"],
    block: ["[##]", "[##]"],
    boss: [" /==[###]==\\ ", "<=={ @@@ }==>", " \\__/VVV\\__/ "],
    boss2: ["  __/=[#####]=\\__  ", " /==<{ @@#@@ }>==\\ ", "<===\\_/VV^VV\\_/===>", "    '--'   '--'    "],
  };
  // upgrades: id, name on the gate, what it does, how many levels
  const UPS = [
    ["multi", "多重弹道", "子弹 +1 发", 4], ["rate", "射速", "射击间隔 -14%", 5], ["dmg", "火力", "伤害 +50%", 5], ["pierce", "穿甲", "多穿透 1 个目标", 3],
    ["homing", "追踪导弹", "周期发射 · 自动锁定", 5], ["wing", "僚机", "两翼各 1 架 · 同步开火", 2], ["orbit", "环绕刃", "环绕切割 · 抵消敌弹", 4], ["bolt", "连锁闪电", "周期放电 · 弹跳 +1", 5],
    ["beam", "聚能激光", "周期贯穿射击", 3], ["frost", "冰霜弹", "命中减速 22%", 3], ["magnet", "磁力场", "拾取范围 +70", 3], ["shield", "再生护盾", "抵挡 1 次 · 自动恢复", 3],
    ["hull", "强化船体", "生命上限 +1 · 回满", 3], ["bomb", "应急炸弹", "受击前自动引爆", 3], ["engine", "推进器", "移动速度 +30%", 3], ["crit", "暴击", "暴击率 +12% · 伤害 x2", 3],
  ];
  // synergies: own both upgrades of a pair and a third effect switches on by itself. A gate that would complete one says so.
  const SYN = [
    ["shatter", "frost", "pierce", "碎冰", "被减速的敌人被击毁时炸出冰片"],
    ["conduct", "bolt", "frost", "超导", "闪电对减速目标伤害 x2 并冻结"],
    ["cluster", "homing", "multi", "集束弹头", "导弹命中后范围爆炸"],
    ["reactive", "orbit", "shield", "反应装甲", "护盾击破时释放冲击波"],
    ["cross", "wing", "beam", "交叉火力", "僚机同步发射激光"],
    ["overload", "crit", "rate", "过载", "暴击后 1.5 秒射速 +40%"],
    ["collapse", "magnet", "bomb", "引力坍缩", "拾取经验缩短炸弹冷却"],
    ["rail", "pierce", "dmg", "轨道炮", "每穿透 1 个目标伤害 +35%"],
  ];
  const UP = Object.fromEntries(UPS.map(([id, name, desc, max]) => [id, { id, name, desc, max }]));
  // enemy craft: first wave they appear, hull, experience, points
  const FOES = { drone: [2, 1, 1, 30], diver: [3, 2, 2, 50], gunner: [4, 4, 3, 80], splitter: [6, 3, 2, 60], bomber: [7, 5, 4, 100], mine: [8, 2, 2, 40], sniper: [9, 3, 3, 90] };
  const NEW_AT = { 2: "新敌人 · 无人机", 3: "新敌人 · 俯冲机", 4: "新敌人 · 炮艇", 6: "新敌人 · 分裂机 / 精英", 7: "新敌人 · 轰炸机", 8: "新敌人 · 水雷", 9: "新敌人 · 狙击手" };
  const BOSS_NAME = ["母舰", "壁垒", "旋臂", "双子"];
  // fixed colours by role, the same in every palette, so each thing on screen can be told apart at a glance:
  // white = you and your shots, cyan = your other weapons, red = anything that hurts, green = experience, pink = repair, gold = upgrade
  const K = { me: "#F4F8FF", shot: "#FFFFFF", ally: "#6FD6FF", bullet: "#FF3B5C", xp: "#4FE39A", heal: "#FF8FB3", gold: "#FFD24A", rock: "#AAB2C2", rock2: "#B3A58A", foe: "#FF9A3D", elite: "#E05CFF", boss: "#FF5A5A", ice: "#A9DCFF" };
  const num = (n) => Math.round(n).toLocaleString("en-US");
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  HC.spaceGame = function (host, { onStart = () => {}, onLeave = () => {} } = {}) {
    const cv = document.createElement("canvas"); cv.className = "game-cv"; cv.setAttribute("aria-hidden", "true");
    host.append(cv);
    const g = cv.getContext("2d");
    const ui = host.querySelector(".game-ui"), msg = host.querySelector(".game-msg"), hud = host.querySelector(".game-hud");
    const trigger = host.querySelector(".pause-trigger"), menu = host.querySelector(".pause-menu");
    const resume = menu.querySelector("[data-resume]");
    let pausedAt = 0;
    const toast = document.createElement("p"); toast.className = "game-toast"; toast.setAttribute("role", "status"); host.append(toast);
    let W = 0, H = 0, dpr = 1, state = "idle", raf = 0, last = 0, onScreen = true, dragX = null, mouseX = null, overAt = 0;
    let t = 0, wave = 1, waveEnd = WAVE, score = 0, kills = 0, best = 0, bestWave = 0, hp = 3, maxHp = 3, shield = false, safe = 0;
    let xp = 0, need = 12, plv = 1, pending = 0, gates = null, gateWait = 0, lv = {}, event = null;
    let rockIn = 0, foeIn = 0, beeIn = 0, combo = 0, comboT = 0, shake = 0, freeze = 0, flash = 0, paused = false, sound = false, ac = null;
    let cool = 0, wingT = 0, missT = 0, boltT = 0, beamT = 0, beamOn = 0, shieldT = 0, bombT = 0, orbitA = 0, bossMax = 0, spiral = 0;
    let hudHtml = "", overT = 0;
    let ship = { x: 0, v: 0 }, foes = [], shots = [], bullets = [], gems = [], drops = [], missiles = [], zaps = [], sparks = [], floats = [], debris = [], ring = null, banner = null;
    const keys = { l: false, r: false };
    try { best = Number(localStorage.getItem(KEY)) || 0; bestWave = Number(localStorage.getItem(WKEY)) || 0; sound = localStorage.getItem(SKEY) === "1"; } catch (e) { /* defaults */ }
    const shipY = () => H - 54;     // clear of the grip on the bottom edge
    const L = (id) => lv[id] || 0;

    // sound: one oscillator per blip, nothing loaded; silent until M turns it on
    function beep(freq, dur = 0.08, type = "square", vol = 0.05, slide = 0) {
      if (!sound) return;
      try {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        const o = ac.createOscillator(), v = ac.createGain(), now = ac.currentTime;
        o.type = type; o.frequency.setValueAtTime(freq, now); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + dur);
        v.gain.setValueAtTime(vol, now); v.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        o.connect(v); v.connect(ac.destination); o.start(now); o.stop(now + dur + 0.02);
      } catch (e) { sound = false; }
    }

    const size = () => {
      dpr = Math.min(2, devicePixelRatio || 1); W = host.clientWidth; H = host.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
      if (!ship.x) ship.x = W / 2;
      ship.x = clamp(ship.x, 24, W - 24);
      if (state !== "run" || paused) draw();
    };
    new ResizeObserver(size).observe(host);
    new IntersectionObserver(([e]) => { onScreen = e.intersectionRatio > 0.4; if (!onScreen && state === "run") pause(true); }, { threshold: [0, 0.4, 1] }).observe(host);

    const setMsg = (html) => { msg.innerHTML = html; };
    const say = (text) => { toast.textContent = text; toast.classList.remove("show"); void toast.offsetWidth; toast.classList.add("show"); };
    const burst = (x, y, n, speed = 160) => { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = speed * (0.35 + Math.random() * 0.65); sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.4 }); } };
    const float = (x, y, text, big) => floats.push({ x, y, text, life: 0.9, big });
    const syn = (id) => { const y = SYN.find((x) => x[0] === id); return !!(L(y[1]) && L(y[2])); };
    const synNames = () => SYN.filter((y) => L(y[1]) && L(y[2])).map((y) => y[3]).join(" · ");
    const build = () => UPS.filter(([id]) => L(id)).map(([id, name]) => name + " " + L(id)).join(" · ");

    function start() {
      if (state === "run") return;
      trigger.hidden = false;
      state = "run"; t = 0; wave = 1; waveEnd = WAVE; score = 0; kills = 0; hp = maxHp = 3; shield = false; safe = 0;
      xp = 0; need = 12; plv = 1; overT = 0; pending = 0; gates = null; gateWait = 0; lv = {}; event = null;
      rockIn = 1.2; foeIn = 2; beeIn = 0; combo = 0; comboT = 0; shake = 0; freeze = 0; flash = 0; paused = false;
      cool = 0; wingT = 0; missT = 1; boltT = 1; beamT = 2; beamOn = 0; shieldT = 0; bombT = 0; orbitA = 0; bossMax = 0; spiral = 0; mouseX = null;
      foes = []; shots = []; bullets = []; gems = []; drops = []; missiles = []; zaps = []; sparks = []; floats = []; debris = []; ring = null; ship.x = W / 2; ship.v = 0;
      banner = { text: "WAVE 01", sub: "选择初始强化", life: 2.4 };
      pending = 1; gateWait = 0.5;       // a run begins with a choice, which also teaches the gates
      host.classList.add("playing"); host.classList.remove("paused"); ui.hidden = true; hud.hidden = false; onStart();
      last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    }
    function over() {
      trigger.hidden = true;
      state = "over"; overAt = performance.now();
      const record = score > best;
      if (record) best = score; bestWave = Math.max(bestWave, wave);
      try { localStorage.setItem(KEY, String(best)); localStorage.setItem(WKEY, String(bestWave)); } catch (e) { /* private mode */ }
      burst(ship.x, shipY(), 30, 240); shatter({ lines: S.ship, size: 15, x: ship.x, y: shipY() }, 260); beep(140, 0.5, "sawtooth", 0.07, -100);
      setMsg(`${record ? "新纪录" : "任务结束"}　<b>WAVE ${wave}</b> · <b>LV ${plv}</b> · <b>${num(score)}</b> 分 · 击落 <b>${kills}</b><br>最佳 <b>${num(best)}</b> 分 · WAVE ${bestWave}<br><span class="game-hint">${build() ? "配置　" + build() + "<br>" : ""}${synNames() ? "协同　" + synNames() + "<br>" : ""}<kbd>空格</kbd> 重新开始　<kbd>Esc</kbd> 退出</span>`);
      ui.hidden = false;
    }
    function leave() {
      menu.hidden = trigger.hidden = true;
      state = "idle"; paused = false; cancelAnimationFrame(raf); raf = 0; foes = []; shots = []; bullets = []; gems = []; drops = []; missiles = []; zaps = []; sparks = []; floats = []; debris = []; ring = null; banner = null; gates = null;
      toast.classList.remove("show"); host.classList.remove("playing", "paused"); hud.hidden = true; ui.hidden = false;
      setMsg(host.dataset.idle); draw(); onLeave();
    }
    function pause(on) {
      if (state !== "run" || paused === on) return;
      paused = on; host.classList.toggle("paused", on); keys.l = keys.r = false;
      dragX = mouseX = null;
      trigger.hidden = on;
      menu.hidden = !on;
      if (on) {
        pausedAt = performance.now();
        cancelAnimationFrame(raf); raf = 0;
        toast.classList.remove("show");
      } else {
        comboT += performance.now() - pausedAt;
        last = 0; raf = requestAnimationFrame(frame);
      }
    }

    /* ---------- waves, events, bosses ---------- */
    const cycle = () => Math.floor((wave - 1) / 20);
    const tough = (base) => Math.max(1, Math.ceil(base * (1 + (wave - 1) * 0.24 + (wave - 1) * (wave - 1) * 0.014 + cycle() * 0.8)));
    function nextWave() {
      wave++; waveEnd = t + WAVE; event = null;
      HC.setPalette(HC.palIndex + 1);
      ring = { x: ship.x, y: shipY(), r: 0 };
      const isBoss = wave % 5 === 0;
      if (isBoss) { const k = (wave / 5 - 1) % 4; spawnBoss(k); banner = { text: "WARNING", sub: "BOSS · " + BOSS_NAME[k], life: 2.2, warn: true }; }
      else {
        if (wave >= 3 && Math.random() < 0.4) event = pick(["meteor", "swarm", "supply"]);
        const what = event === "meteor" ? "事件 · 流星雨　经验 x2" : event === "swarm" ? "事件 · 蜂群" : event === "supply" ? "事件 · 补给船" : NEW_AT[wave] || "敌方强度提升";
        banner = { text: "WAVE " + String(wave).padStart(2, "0"), sub: what, life: 2 };
        if (event === "supply") spawn("supply");
      }
      beep(isBoss ? 180 : 520, 0.18, "square", 0.06, isBoss ? -60 : 400);
    }
    function spawnBoss(k) {
      const hpOf = (b) => Math.ceil(b * (1 + (wave / 5 - 1) * 0.9));
      const mk = (o) => { const f = spawn("boss", o.x, -40, o); f.hp = f.max = hpOf(o.base); f.r = spriteR(f.lines, f.size); return f; };
      if (k === 0) mk({ x: W / 2, base: 190, lines: S.boss, style: "carrier", stop: 150, fire: 1.2, call: 3, alt: 2 });
      else if (k === 1) { const n = Math.max(5, Math.min(9, Math.floor(W / 150))); for (let i = 0; i < n; i++) mk({ x: ((i + 0.5) / n) * W, base: 34, lines: S.block, style: "wall", stop: 120, fire: 1 + Math.random() * 2, size: 15 }); }
      else if (k === 2) mk({ x: W / 2, base: 260, lines: S.boss2, style: "spiral", stop: 150, fire: 0.5, alt: 2.5 });
      else { mk({ x: W * 0.3, base: 130, lines: S.boss, style: "twin", stop: 140, fire: 1, mirror: 1, alt: 2 }); mk({ x: W * 0.7, base: 130, lines: S.boss, style: "twin", stop: 170, fire: 1.6, mirror: -1, alt: 3.4 }); }
      bossMax = foes.filter((f) => f.boss).reduce((a, f) => a + f.max, 0);
    }

    /* ---------- things that fall ---------- */
    const spriteR = (lines, s) => Math.max(lines[0].length * s * 0.6, lines.length * s) * 0.42;
    function spawn(kind, x, y, extra = {}) {
      const sp = 1 + (wave - 1) * 0.06;
      const f = { kind, x: x ?? 30 + Math.random() * (W - 60), y: y ?? -24, vx: 0, vy: 0, hit: 0, age: 0, near: false, slow: 0, ocd: 0, k: Math.random(), size: 15, xp: 1, pts: 10 };
      if (kind === "s" || kind === "m" || kind === "l") {
        f.rock = true; f.lines = pick(S[kind]); f.size = kind === "s" ? 18 : 15;
        f.hp = tough(kind === "s" ? 1 : kind === "m" ? 2 : 5); f.pts = kind === "s" ? 10 : kind === "m" ? 20 : 40; f.xp = kind === "l" ? 2 : 1;
        f.vy = (kind === "s" ? 115 : kind === "m" ? 92 : 68) * sp + Math.random() * 50;
      } else if (kind === "boss") { f.boss = true; f.lines = S.boss; f.size = 16; f.vy = 70; f.pts = 300 + wave * 30; f.xp = 5; f.dir = 1; }
      else if (kind === "bee") { f.lines = S.bee; f.hp = tough(1); f.pts = 15; f.vy = 110 * sp; f.x0 = f.x; f.amp = 26; }
      else if (kind === "supply") { f.lines = S.supply; f.size = 16; f.hp = tough(4); f.pts = 0; f.xp = 0; f.dir = Math.random() < 0.5 ? -1 : 1; f.x = f.dir > 0 ? -30 : W + 30; f.y = 100; f.friendly = true; }
      else {
        const [, hull, xpv, pts] = FOES[kind]; f.lines = S[kind]; f.hp = tough(hull); f.xp = xpv; f.pts = pts; f.size = kind === "drone" ? 17 : 14;
        if (kind === "drone") { f.vy = 80 * sp; f.x0 = f.x; f.amp = 60 + Math.random() * 90; }
        else if (kind === "diver") f.vy = 70 * sp;
        else if (kind === "gunner") { f.vy = 90; f.stop = 96 + Math.random() * Math.max(20, H * 0.2); f.dir = Math.random() < 0.5 ? -1 : 1; f.fire = 1 + Math.random(); }
        else if (kind === "splitter") f.vy = 62 * sp;
        else if (kind === "bomber") { f.dir = Math.random() < 0.5 ? -1 : 1; f.x = f.dir > 0 ? -30 : W + 30; f.y = 92 + Math.random() * 40; f.fire = 0.6; }
        else if (kind === "mine") f.vy = 46 * sp;
        else if (kind === "sniper") { f.vy = 90; f.stop = 90 + Math.random() * 50; f.aim = 1.6; }
        if (wave >= 6 && extra.elite !== false && Math.random() < Math.min(0.24, 0.07 + wave * 0.01)) { f.elite = true; f.hp *= 3; f.size += 3; f.pts *= 3; f.xp *= 3; }
      }
      Object.assign(f, extra); f.max = f.max || f.hp; f.r = spriteR(f.lines, f.size);
      foes.push(f); return f;
    }
    // a sprite breaks into its own characters, which fly apart
    function shatter(f, speed) {
      if (HC.reduce) return;
      const w = f.size * 0.6;
      f.lines.forEach((row, i) => [...row].forEach((ch, c) => {
        if (ch === " ") return;
        const ox = (c - (row.length - 1) / 2) * w, oy = (i - (f.lines.length - 1) / 2) * f.size, a = Math.atan2(oy, ox) + (Math.random() - 0.5) * 0.9, v = speed * (0.4 + Math.random() * 0.6);
        debris.push({ ch, x: f.x + ox, y: f.y + oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, s: f.size, life: 0.7 + Math.random() * 0.3 });
      }));
    }
    function hit(f, dmg, steady) {       // steady: damage dealt every frame (the laser), which neither crits nor chills
      if (f.hp <= 0) return;
      if (!steady && L("crit") && Math.random() < 0.12 * L("crit")) { dmg *= 2; float(f.x, f.y - f.r, "CRIT"); if (syn("overload")) overT = 1.5; }
      f.hp -= dmg; f.hit = 0.09; if (L("frost")) f.slow = 1.6;
      if (f.hp <= 0) kill(f);
    }
    function kill(f) {
      f.hp = 0; kills++;
      if (performance.now() - comboT < 1200) combo = Math.min(9, combo + 1); else combo = 1;
      comboT = performance.now();
      if (f.pts) { const pts = f.pts * (1 + (combo - 1) * 0.25); score += pts; float(f.x, f.y, "+" + num(pts) + (combo > 2 ? " x" + combo : ""), combo >= 5 || f.boss); }
      burst(f.x, f.y, f.boss ? 40 : f.kind === "l" ? 16 : 8, f.boss ? 300 : 160); shatter(f, f.boss ? 320 : 170);
      if (f.slow > 0 && !f.boss && syn("shatter")) { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; zaps.push({ x1: f.x, y1: f.y, x2: f.x + Math.cos(a) * 70, y2: f.y + Math.sin(a) * 70, life: 0.18 }); } for (const q of foes) if (q !== f && q.hp > 0 && !q.friendly && Math.hypot(q.x - f.x, q.y - f.y) < 78 + q.r) { q.slow = 1.6; hit(q, 1.5 + L("frost") * 0.8, true); } }
      for (let i = 0; i < f.xp * (event === "meteor" && f.rock ? 2 : 1); i++) gems.push({ x: f.x + (Math.random() - 0.5) * f.r * 2, y: f.y + (Math.random() - 0.5) * 14, v: 1, vy: -40 - Math.random() * 60 });
      if (f.kind === "l") { spawn("m", f.x - 14, f.y, { vx: -80 }); spawn("m", f.x + 14, f.y, { vx: 80 }); shake = Math.max(shake, 0.14); }
      if (f.kind === "m") { spawn("s", f.x - 8, f.y, { vx: -70 }); spawn("s", f.x + 8, f.y, { vx: 70 }); }
      if (f.kind === "splitter") { spawn("drone", f.x - 20, f.y, { elite: false }); spawn("drone", f.x + 20, f.y, { elite: false }); }
      if (f.kind === "mine") for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; bullets.push({ x: f.x, y: f.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, ch: "*" }); }
      if (f.elite || f.friendly) drops.push({ x: f.x, y: f.y, kind: "chest", ph: 0 });
      if (f.friendly || (!f.boss && hp < maxHp && Math.random() < 0.018)) drops.push({ x: f.x + 16, y: f.y, kind: "heart", ph: 0 });
      if (f.boss) {
        freeze = 0.12; beep(120, 0.3, "sawtooth", 0.07, -50);
        if (!foes.some((q) => q.boss && q.hp > 0)) {          // the last piece of the boss
          freeze = 0.24; flash = 0.35; shake = 0.5; bullets = []; waveEnd = Math.min(waveEnd, t + 2.5);
          drops.push({ x: f.x - 24, y: f.y, kind: "chest", ph: 0 }, { x: f.x + 24, y: f.y, kind: "heart", ph: 0 });
          banner = { text: "BOSS DESTROYED", sub: "掉落　强化 x1 · 修复 x1", life: 2 }; beep(90, 0.6, "sawtooth", 0.08, 200);
        }
      } else if (f.kind === "l" || !f.rock) { freeze = Math.max(freeze, 0.03); beep(f.rock ? 150 : 240, 0.12, "square", 0.045, -90); }
      else beep(330, 0.05, "square", 0.03, -120);
    }
    function blast() {       // the automatic bomb
      bullets = []; shake = 0.45; flash = 0.3; ring = { x: ship.x, y: shipY(), r: 0 }; safe = Math.max(safe, 1); beep(70, 0.5, "sawtooth", 0.09, 300);
      for (const f of [...foes]) if (!f.friendly) hit(f, f.boss ? 8 + plv : 6 + plv);
    }
    function hurt() {
      if (safe > 0) return;
      if (L("bomb") && bombT <= 0) { bombT = 52 - L("bomb") * 12; float(ship.x, shipY() - 30, "应急炸弹", true); blast(); return; }
      if (shield) {
        shield = false; shieldT = 0; safe = 0.6; burst(ship.x, shipY(), 14); float(ship.x, shipY() - 30, "护盾击破"); shake = 0.15;
        if (syn("reactive")) { ring = { x: ship.x, y: shipY(), r: 0 }; bullets = bullets.filter((b) => Math.hypot(b.x - ship.x, b.y - shipY()) > 190); for (const f of [...foes]) if (!f.friendly && Math.hypot(f.x - ship.x, f.y - shipY()) < 190 + f.r) hit(f, 5 + L("orbit") * 1.5); }
        return;
      }
      hp--; combo = 0; shake = 0.35; flash = 0.2; burst(ship.x, shipY(), 16, 200); beep(110, 0.25, "sawtooth", 0.07, -60);
      if (hp <= 0) return over();
      safe = 1.2; bullets = [];
      foes = foes.filter((f) => f.boss || Math.hypot(f.x - ship.x, f.y - shipY()) > 120 || (burst(f.x, f.y, 4), false));
    }

    /* ---------- levelling: three gates, steer through one ---------- */
    function openGates() {
      const pool = UPS.map(([id]) => id).filter((id) => L(id) < UP[id].max && !(id === "hull" && maxHp >= 6));
      const opts = [];
      while (opts.length < 3 && pool.length) opts.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
      while (opts.length < 3) opts.push("heal");
      gates = { y: -50, opts }; bullets = bullets.filter((b) => b.y > shipY() - 160);
      beep(440, 0.1, "triangle", 0.05, 200);
    }
    function take(id) {
      if (id === "heal") { hp = maxHp; score += 200; float(ship.x, shipY() - 30, "修复完成 +200", true); }
      else {
        const first = !L(id); lv[id] = L(id) + 1;
        if (first) for (const y of SYN) if ((y[1] === id && L(y[2])) || (y[2] === id && L(y[1]))) { banner = { text: "SYNERGY", sub: y[3] + "　" + y[4], life: 3, gold: true }; beep(880, 0.25, "triangle", 0.07, 700); }
        if (id === "hull") { maxHp++; hp = maxHp; }
        if (id === "shield") shield = true;
        float(ship.x, shipY() - 30, UP[id].name + " Lv" + L(id), true);
      }
      burst(ship.x, shipY() - 20, 18, 200); flash = 0.12; beep(660, 0.14, "triangle", 0.07, 600);
    }
    function gain(v) {
      xp += v;
      while (xp >= need) { xp -= need; plv++; need = Math.round(8 + plv * 6 + plv * plv * 0.6); pending++; }      // 22, 31, 42, 53, 66 ... each level asks clearly more than the last
    }

    /* ---------- the ship's weapons ---------- */
    const dmg = () => 1 + L("dmg") * 0.5;
    function fire() {
      const n = 1 + L("multi"), sy = shipY() - 18;
      for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2, a = (o * 5 * Math.PI) / 180; shots.push({ x: ship.x + o * 9, y: sy, vx: Math.sin(a) * 640, vy: -Math.cos(a) * 640, left: L("pierce"), seen: [] }); }
      cool = 0.24 * Math.pow(0.88, L("rate")) * (overT > 0 ? 0.7 : 1);
    }
    const nearest = (x, y, not = [], reach = 1e9) => { let best = null, bd = reach; for (const f of foes) { if (f.hp <= 0 || f.friendly || not.includes(f)) continue; const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; best = f; } } return best; };

    function frame(now) {
      raf = 0;
      const real = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
      if (freeze > 0) { freeze -= real; draw(); raf = requestAnimationFrame(frame); return; }      // a beat of stopped time on a big kill
      if (state === "run") {
        t += real; const dt = real, sy = shipY();
        const bossUp = foes.some((f) => f.boss);
        if (t >= waveEnd && !bossUp && !gates) nextWave();
        safe = Math.max(0, safe - real); bombT = Math.max(0, bombT - real); overT = Math.max(0, overT - real);
        // steering: keys, the mouse, or a finger
        const dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), eng = 1 + L("engine") * 0.3;
        if (dir) mouseX = null;
        if (dragX !== null) ship.x += (dragX - ship.x) * Math.min(1, real * 14 * eng);
        else if (mouseX !== null) { const nx = ship.x + (mouseX - ship.x) * Math.min(1, real * 11 * eng); ship.v = (nx - ship.x) / real; ship.x = nx; }
        else { ship.v += (dir * 1200 * eng - ship.v * 7) * real; ship.x += ship.v * real; }
        ship.x = clamp(ship.x, 24, W - 24);

        // gates: while they come down nothing new spawns
        if (!gates && pending > 0) { gateWait -= real; if (gateWait <= 0) openGates(); }
        if (gates) {
          gates.y += Math.min(150, (sy + 24) / 2.4) * real;      // a short strip still leaves time to choose
          if (gates.y >= sy - 26) { take(gates.opts[clamp(Math.floor(ship.x / (W / 3)), 0, 2)]); gates = null; pending--; gateWait = 0.5; }
        }

        // weapons
        cool -= real; if (cool <= 0) fire();
        if (L("wing")) { wingT -= real; if (wingT <= 0) { wingT = 0.42; for (let i = 0; i < L("wing"); i++) shots.push({ x: ship.x + (i ? 38 : -38), y: sy - 8, vx: 0, vy: -600, left: 0, seen: [], small: true }); } }
        if (L("homing")) { missT -= real; if (missT <= 0) { missT = 2.6 - L("homing") * 0.2; for (let i = 0; i < Math.min(3, Math.ceil(L("homing") / 2)); i++) missiles.push({ x: ship.x + (i - 1) * 14, y: sy - 10, vx: (i - 1) * 120, vy: -260, life: 3 }); } }
        if (L("bolt")) {
          boltT -= real;
          if (boltT <= 0) {
            boltT = 3.2 - L("bolt") * 0.3; let from = { x: ship.x, y: sy - 14 }, done = [];
            for (let i = 0; i < 1 + L("bolt"); i++) { const f = nearest(from.x, from.y, done, i ? 240 : 520); if (!f) break; zaps.push({ x1: from.x, y1: from.y, x2: f.x, y2: f.y, life: 0.2 }); done.push(f); from = { x: f.x, y: f.y }; const sc = syn("conduct"); hit(f, (2 + L("bolt") * 0.5 + L("dmg") * 0.5) * (sc && f.slow > 0 ? 2 : 1)); if (sc) f.slow = 3; }
            if (done.length) beep(900, 0.07, "sawtooth", 0.03, -500);
          }
        }
        if (L("beam")) { beamT -= real; if (beamT <= 0) { beamT = 7.5 - L("beam"); beamOn = 0.9; beep(240, 0.5, "sawtooth", 0.04, 400); } }
        if (beamOn > 0) { beamOn -= real; const xs = syn("cross") ? [0, -38, 38].slice(0, 1 + L("wing")) : [0]; for (const f of foes) if (!f.friendly && f.y < sy) for (const ox of xs) if (Math.abs(f.x - ship.x - ox) < f.r + 12) hit(f, (9 + L("beam") * 5) * real * dmg() * (ox ? 0.6 : 1), true); }
        if (L("shield") && !shield) { shieldT += real; if (shieldT >= 18 - L("shield") * 4) { shield = true; shieldT = 0; float(ship.x, sy - 30, "护盾就绪"); } }
        orbitA += real * 3.4;

        for (const s of shots) { s.x += s.vx * real; s.y += s.vy * real; }
        shots = shots.filter((s) => s.y > -12 && s.x > -10 && s.x < W + 10);
        for (const m of missiles) {
          m.life -= real; const f = nearest(m.x, m.y);
          if (f) { const a = Math.atan2(f.y - m.y, f.x - m.x); m.vx += Math.cos(a) * 1400 * real; m.vy += Math.sin(a) * 1400 * real; const v = Math.hypot(m.vx, m.vy), top = 430; if (v > top) { m.vx *= top / v; m.vy *= top / v; } if (Math.hypot(f.x - m.x, f.y - m.y) < f.r + 8) { hit(f, 3 + L("homing") + L("dmg")); burst(m.x, m.y, 5, 120); m.life = 0; if (syn("cluster")) { burst(m.x, m.y, 14, 220); for (const q of foes) if (q !== f && q.hp > 0 && !q.friendly && Math.hypot(q.x - m.x, q.y - m.y) < 80 + q.r) hit(q, 2 + L("multi") * 0.7 + L("dmg") * 0.5); } } }
          m.x += m.vx * real; m.y += m.vy * real;
        }
        missiles = missiles.filter((m) => m.life > 0 && m.y > -20 && m.y < H + 20);

        // spawning (paused while gates are on screen)
        if (!gates) {
          const wide = 900 / Math.max(520, W), thin = bossUp ? 1.7 : 1;
          rockIn -= dt;
          if (rockIn <= 0) {
            rockIn = Math.max(0.12, 0.58 - wave * 0.035) * (0.6 + Math.random() * 0.8) * wide * thin * (event === "meteor" ? 0.45 : 1);
            const x = Math.random() < 0.55 ? ship.x + (Math.random() - 0.5) * 560 : 30 + Math.random() * (W - 60);
            const roll = Math.random(), big = Math.min(0.22, 0.05 + wave * 0.015), mid = Math.min(0.4, 0.18 + wave * 0.02);
            spawn(roll < big ? "l" : roll < big + mid ? "m" : "s", clamp(x, 30, W - 30));
          }
          if (wave >= 2) {
            foeIn -= dt;
            if (foeIn <= 0) {
              foeIn = Math.max(0.38, 2.7 - wave * 0.2) * (0.7 + Math.random() * 0.6) * wide * thin;
              const pool = Object.keys(FOES).filter((k) => FOES[k][0] <= wave && !(k === "gunner" && foes.filter((f) => f.kind === "gunner").length >= 2 + Math.floor(wave / 6)) && !(k === "sniper" && foes.some((f) => f.kind === "sniper")) && !(k === "bomber" && foes.some((f) => f.kind === "bomber")));
              if (pool.length) spawn(pick(pool));
            }
          }
          if (event === "swarm") { beeIn -= dt; if (beeIn <= 0) { beeIn = 4.5; const cx = 120 + Math.random() * (W - 240); for (let i = -3; i <= 3; i++) spawn("bee", cx + i * 30, -20 - Math.abs(i) * 22); } }
        }

        // movement and enemy fire
        for (const f of foes) {
          f.slow = Math.max(0, f.slow - real); f.ocd = Math.max(0, f.ocd - real); f.hit = Math.max(0, f.hit - real);
          const d = dt * (f.slow > 0 ? 1 - 0.22 * L("frost") : 1); f.age += d;
          if (f.rock) { f.y += f.vy * d; f.x += f.vx * d; f.vx *= Math.exp(-d * 1.6); if (f.x < 14 || f.x > W - 14) f.vx *= -1; }
          else if (f.kind === "drone" || f.kind === "bee") { f.y += f.vy * d; f.x = clamp(f.x0 + Math.sin(f.age * 2.4 + (f.kind === "bee" ? 0 : f.k * 6)) * f.amp, 20, W - 20); }
          else if (f.kind === "diver") { const aim = f.y < sy - 60 ? Math.sign(ship.x - f.x) * Math.min(150, Math.abs(ship.x - f.x) * 2) : 0; f.vx += (aim - f.vx) * Math.min(1, d * 3); f.vy += 190 * d; f.x += f.vx * d; f.y += f.vy * d; }
          else if (f.kind === "splitter" || f.kind === "mine") f.y += f.vy * d;
          else if (f.kind === "bomber" || f.kind === "supply") {
            f.x += f.dir * (f.kind === "supply" ? 90 : 120 + wave * 3) * d;
            if (f.kind === "bomber") { f.fire -= d; if (f.fire <= 0 && f.x > 20 && f.x < W - 20) { bullets.push({ x: f.x, y: f.y + 12, vx: 0, vy: 170 + wave * 4, ch: "!" }); f.fire = 0.55; } }
            if ((f.dir > 0 && f.x > W + 40) || (f.dir < 0 && f.x < -40)) f.gone = true;
          } else if (f.kind === "sniper") {
            if (f.y < f.stop) f.y += f.vy * d;
            else { f.aim -= d; if (f.aim > 0.45) f.x += clamp(ship.x - f.x, -1, 1) * 150 * d; if (f.aim <= 0) { for (let i = 0; i < 6; i++) bullets.push({ x: f.x, y: f.y + 14 + i * 16, vx: 0, vy: 720, ch: "!" }); f.aim = 2.6; beep(700, 0.08, "square", 0.04, -400); } }
          } else if (f.kind === "gunner") {
            if (f.y < f.stop) f.y += f.vy * d;
            else { f.x += f.dir * 60 * d; if (f.x < f.r + 10) f.dir = 1; if (f.x > W - f.r - 10) f.dir = -1; f.fire -= d; if (f.fire <= 0) { for (const k of wave >= 8 ? [-1, 0, 1] : [0]) bullets.push({ x: f.x, y: f.y + 14, vx: (ship.x - f.x) * 0.25 + k * 70, vy: 210 + wave * 5 }); f.fire = Math.max(0.65, 1.9 - wave * 0.07); } }
          } else if (f.boss) {
            if (f.y < f.stop) f.y += f.vy * d;
            else {
              f.fire -= d; f.alt = (f.alt || 0) - d;
              const rage = f.hp < f.max * 0.5, bs = 1 + cycle() * 0.15, aim = Math.atan2(ship.x - f.x, sy - f.y);
              const shoot = (a, v, ch, ox = 0) => bullets.push({ x: f.x + ox, y: f.y + 22, vx: Math.sin(a) * v * bs, vy: Math.cos(a) * v * bs, ch });
              if (f.style === "wall") {
                f.y += 7 * d;
                if (f.fire <= 0) { shoot(aim, 215); if (wave >= 10) { shoot(aim - 0.28, 195); shoot(aim + 0.28, 195); } f.fire = 1.1 + Math.random() * 1.5; }
                if (f.y > sy - 46) { f.hp = 0; f.gone = true; burst(f.x, f.y, 10); hurt(); }
              } else {
                const speed = f.style === "spiral" ? 60 : 90 + wave * 2; f.x += f.dir * speed * (f.mirror || 1) * d;
                if (f.x < f.r + 10) f.dir = f.mirror || 1; if (f.x > W - f.r - 10) f.dir = -(f.mirror || 1);
                if (f.style === "carrier") {
                  f.call -= d; if (f.call <= 0) { f.call = rage ? 2.8 : 3.8; spawn("drone", f.x - 60, f.y + 20, { elite: false }); spawn("drone", f.x + 60, f.y + 20, { elite: false }); if (rage) spawn("diver", f.x, f.y + 26, { elite: false }); }
                  if (f.fire <= 0) { const n = rage ? 9 : 7; for (let i = 0; i < n; i++) shoot(((i - (n - 1) / 2) * 13 * Math.PI) / 180, 215); f.fire = rage ? 0.8 : 1.05; }
                  if (f.alt <= 0) { for (let i = 0; i < 3; i++) bullets.push({ x: f.x, y: f.y + 22 - i * 18, vx: Math.sin(aim) * 330 * bs, vy: Math.cos(aim) * 330 * bs, ch: "!" }); f.alt = rage ? 1.6 : 2.4; }
                } else if (f.style === "spiral") {
                  if (f.fire <= 0) { spiral += 0.3; const arms = rage ? 4 : 2; for (let k = 0; k < arms; k++) shoot(Math.sin(spiral + k * 1.7) * 1.3, 205, "o"); f.fire = 0.11; }
                  if (f.alt <= 0) { for (let i = 0; i < 15; i++) shoot(-1.4 + i * 0.2, 165, "*"); f.alt = rage ? 2.2 : 3.2; }
                } else {
                  if (f.fire <= 0) { for (let i = -2; i <= 2; i++) shoot(aim + i * 0.2, 230); f.fire = rage ? 0.85 : 1.25; }
                  if (f.alt <= 0) { for (let i = 0; i < 5; i++) bullets.push({ x: f.x, y: f.y + 22 - i * 16, vx: 0, vy: 390 * bs, ch: "!" }); f.alt = rage ? 2 : 2.8; }
                }
              }
            }
          }
        }
        for (const b of bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
        bullets = bullets.filter((b) => b.y < H + 10 && b.y > -30 && b.x > -10 && b.x < W + 10);

        // the ship's shots, and its blades
        for (const s of shots) for (const f of foes) {
          if (f.hp > 0 && !s.dead && !s.seen.includes(f) && Math.abs(f.x - s.x) < f.r + 4 && Math.abs(f.y - s.y) < Math.max(10, f.lines.length * f.size * 0.5) + 4) {
            hit(f, dmg() * (s.small ? 0.7 : 1) * (s.amp || 1)); if (f.hp > 0) burst(s.x, s.y, 2, 70);
            if (s.left > 0) { s.left--; s.seen.push(f); if (syn("rail")) s.amp = (s.amp || 1) * 1.35; } else s.dead = true;
          }
        }
        shots = shots.filter((s) => !s.dead);
        const blades = [];
        for (let i = 0; i < L("orbit"); i++) { const a = orbitA + (i / L("orbit")) * Math.PI * 2; blades.push({ x: ship.x + Math.cos(a) * 52, y: sy + Math.sin(a) * 30 - 6 }); }
        for (const b of blades) {
          for (const f of foes) if (f.hp > 0 && !f.friendly && f.ocd <= 0 && Math.hypot(f.x - b.x, f.y - b.y) < f.r + 12) { f.ocd = 0.3; hit(f, 1.5 * dmg()); }
          for (const q of bullets) if (Math.hypot(q.x - b.x, q.y - b.y) < 13) { q.y = H + 99; burst(q.x, b.y, 2, 60); }
        }
        frame.blades = blades;
        foes = foes.filter((f) => f.hp > 0 && !f.gone);

        // what reaches the ship
        for (const f of foes) {
          if (f.friendly) continue;
          const d = Math.hypot(f.x - ship.x, f.y - sy);
          if (d < f.r * 0.8 + 10) { if (!f.boss) { if (f.kind === "mine") kill(f); else { f.hp = 0; burst(f.x, f.y, 6); } } hurt(); if (state !== "run") break; }
          else if (f.rock && !f.near && f.y > sy && d < f.r + 36 && safe <= 0) { f.near = true; score += 5; float(ship.x, sy - 28, "擦弹 +5"); }
        }
        if (state === "run") for (const b of bullets) if (Math.hypot(b.x - ship.x, b.y - sy) < 11) { b.y = H + 99; hurt(); if (state !== "run") break; }
        foes = foes.filter((f) => f.hp > 0 && f.y < H + 40);

        // experience and pickups come to the ship
        const reach = 100 + L("magnet") * 70;
        for (const q of gems) { q.vy += 260 * dt; q.y += Math.min(q.vy, 90) * dt; const dx = ship.x - q.x, dy = sy - q.y, dist = Math.hypot(dx, dy) || 1; if (dist < reach) { const pull = (1.2 - dist / reach) * 640 * real; q.x += (dx / dist) * pull; q.y += (dy / dist) * pull; } }
        gems = gems.filter((q) => { if (Math.hypot(q.x - ship.x, q.y - sy) < 20) { gain(q.v); if (bombT > 0 && syn("collapse")) bombT = Math.max(0, bombT - 0.3); return false; } return q.y < H + 10; });
        for (const d of drops) { d.y += 70 * dt; d.ph += real * 5; const dx = ship.x - d.x, dy = sy - d.y, dist = Math.hypot(dx, dy) || 1; if (dist < reach + 60) { const pull = (1.1 - dist / (reach + 60)) * 520 * real; d.x += (dx / dist) * pull; d.y += (dy / dist) * pull; } }
        drops = drops.filter((d) => {
          if (Math.hypot(d.x - ship.x, d.y - sy) < 26) { if (d.kind === "heart") { hp = Math.min(maxHp, hp + 1); float(ship.x, sy - 30, "生命 +1", true); } else { pending++; float(ship.x, sy - 30, "强化 +1", true); } beep(660, 0.09, "triangle", 0.06, 500); return false; }
          return d.y < H + 20;
        });

        // status line: wave (white, a thin line), hull (pink), level and experience (green blocks), score
        const line = (v, n) => { const c = clamp(Math.round(v * n), 0, n); return "━".repeat(c) + "╌".repeat(n - c); };
        const cells = (v, n) => { const c = clamp(Math.round(v * n), 0, n); return "■".repeat(c) + "□".repeat(n - c); };
        const small = W < 620, two = (n) => String(n).padStart(2, "0");
        const bossHp = foes.filter((f) => f.boss).reduce((a, f) => a + f.hp, 0) / (bossMax || 1);
        const html = (bossUp ? `<i class="gh-b">BOSS ${line(bossHp, small ? 8 : 14)}</i>` : `<i class="gh-w">WAVE ${two(wave)} <u>${line(1 - (waveEnd - t) / WAVE, small ? 6 : 10)}</u></i>`)
          + `<i class="gh-h">${"♥".repeat(Math.max(0, hp))}${"♡".repeat(Math.max(0, maxHp - hp))}${shield ? " ◇" : ""}</i>`
          + `<i class="gh-x">LV ${two(plv)} ${cells(xp / need, small ? 5 : 8)}</i>`
          + `<i class="gh-s">${num(score)}${combo > 2 && performance.now() - comboT < 1200 ? " x" + combo : ""}</i>`
          + (small ? "" : `<i class="gh-m">BEST ${num(Math.max(best, score))}</i>`);
        if (html !== hudHtml) { hudHtml = html; hud.innerHTML = html; }
      }
      for (const s of sparks) { s.x += s.vx * real; s.y += s.vy * real; s.vy += 220 * real; s.life -= real; }
      sparks = sparks.filter((s) => s.life > 0);
      for (const d of debris) { d.x += d.vx * real; d.y += d.vy * real; d.vy += 260 * real; d.vx *= Math.exp(-real * 1.4); d.life -= real; }
      debris = debris.filter((d) => d.life > 0);
      for (const z of zaps) z.life -= real; zaps = zaps.filter((z) => z.life > 0);
      flash = Math.max(0, flash - real); if (banner) { banner.life -= real; if (banner.life <= 0) banner = null; }
      for (const f of floats) { f.y -= 34 * real; f.life -= real; }
      floats = floats.filter((f) => f.life > 0);
      shake = Math.max(0, shake - real);
      if (ring) { ring.r += 560 * real; if (ring.r > Math.hypot(W, H)) ring = null; }
      draw();
      if (state === "run" || sparks.length || floats.length || debris.length || ring) raf = requestAnimationFrame(frame);
    }

    // a sprite: its lines stacked and centred on (x, y), one character at a time on a fixed pitch
    function sprite(lines, x, y, s, weight = 700) {
      HC.font(g, s, weight);
      const w = g.measureText("M").width;
      for (let i = 0; i < lines.length; i++) {
        const row = lines[i], yy = y + (i - (lines.length - 1) / 2) * s * 1.02;
        for (let c = 0; c < row.length; c++) if (row[c] !== " ") g.fillText(row[c], x + (c - (row.length - 1) / 2) * w, yy);
      }
    }
    function draw() {
      const p = HC.pal, fade = (col, a) => HC.col(col, p.bg, 1 - clamp(a, 0, 1), 1);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      if (state === "idle") return;
      if (shake > 0 && !HC.reduce) g.translate((Math.random() - 0.5) * shake * 26, (Math.random() - 0.5) * shake * 26);
      g.textAlign = "center"; g.textBaseline = "middle";
      const sy = shipY();
      if (ring) { const n = 44, a = Math.max(0, 1 - ring.r / Math.max(W, 600)); HC.font(g, 14, 700); g.fillStyle = fade(p.active, a); for (let i = 0; i < n; i++) { const th = (i / n) * Math.PI * 2; g.fillText(i % 2 ? "+" : "·", ring.x + Math.cos(th) * ring.r, ring.y + Math.sin(th) * ring.r); } }
      // the gates: three frames across the whole width, the one over the ship lit
      if (gates) {
        const gw = W / 3, over = clamp(Math.floor(ship.x / gw), 0, 2), cw = 8.4, n = Math.max(8, Math.floor((gw - 22) / cw));
        gates.opts.forEach((id, i) => {
          const x = (i + 0.5) * gw, on = i === over, u = UP[id];
          HC.font(g, 14, 700); g.fillStyle = on ? K.gold : fade(p.muted, 0.7);
          g.fillText("╔" + "═".repeat(n) + "╗", x, gates.y - 30); g.fillText("╚" + "═".repeat(n) + "╝", x, gates.y + 30);
          for (const yy of [-15, 0, 15]) { g.fillText("║", x - ((n + 1) * cw) / 2, gates.y + yy); g.fillText("║", x + ((n + 1) * cw) / 2, gates.y + yy); }
          HC.font(g, W < 620 ? 13 : 16, 800); g.fillStyle = on ? p.ink : fade(p.ink, 0.6); g.fillText(u ? u.name : "紧急修复", x, gates.y - 9);
          HC.font(g, W < 620 ? 10 : 12, 500); g.fillStyle = on ? K.gold : fade(p.muted, 0.8);
          const pair = u && !L(id) && SYN.find((y) => (y[1] === id && L(y[2])) || (y[2] === id && L(y[1])));
          if (pair) g.fillStyle = on ? K.gold : fade(K.gold, 0.75);
          g.fillText(pair ? "协同 · " + pair[3] : u ? (W < 620 ? "LV " + L(id) + " > " + (L(id) + 1) : u.desc + "　LV " + L(id) + " > " + (L(id) + 1)) : "生命回满 · +200", x, gates.y + 12);
        });
        HC.font(g, 12, 600); g.fillStyle = fade(K.gold, 0.9); g.fillText("<  移动选择  >", W / 2, Math.min(sy - 40, gates.y + 56));
      }
      for (const f of foes) {
        if (f.kind === "sniper" && f.y >= f.stop && f.aim < 1.3) { HC.font(g, 12, 700); g.fillStyle = fade(K.bullet, f.aim < 0.45 ? 0.95 : 0.4); for (let y = f.y + 22; y < H; y += f.aim < 0.45 ? 12 : 22) g.fillText(f.aim < 0.45 ? "!" : ":", f.x, y); }
        g.fillStyle = f.hit > 0 ? "#FFFFFF" : f.friendly ? K.gold : f.boss ? K.boss : f.rock ? (f.kind === "l" ? K.rock2 : K.rock) : f.elite ? K.elite : K.foe;
        if (f.slow > 0 && f.hit <= 0) g.fillStyle = K.ice;
        if (f.elite) { g.shadowColor = K.elite; g.shadowBlur = 12; }
        sprite(f.lines, f.x, f.y, f.size, f.rock ? 700 : 800); g.shadowBlur = 0;
        if (f.elite || (f.boss && f.style === "wall")) { const c = 6, left = Math.ceil((f.hp / f.max) * c); HC.font(g, 10, 700); g.fillStyle = fade(p.ink, 0.8); g.fillText("[" + "#".repeat(left) + ".".repeat(c - left) + "]", f.x, f.y - f.r - 8); }
      }
      // enemy fire: red, larger than anything friendly, with a glow
      HC.font(g, 17, 800); g.fillStyle = K.bullet; g.shadowColor = K.bullet; g.shadowBlur = 9;
      for (const b of bullets) g.fillText(b.ch || "●", b.x, b.y);
      g.shadowBlur = 0;
      HC.font(g, 10, 800); g.fillStyle = K.xp;
      for (const q of gems) g.fillText("◆", q.x, q.y);
      for (const d of drops) { const pulse = 0.5 + 0.5 * Math.sin(d.ph); const dc = d.kind === "heart" ? K.heal : K.gold; HC.font(g, 17, 800); g.fillStyle = dc; g.shadowColor = dc; g.shadowBlur = 8 + pulse * 10; g.fillText(d.kind === "heart" ? "♥" : "?", d.x, d.y); g.shadowBlur = 0; HC.font(g, 12, 700); g.fillStyle = fade(dc, 0.5 + pulse * 0.4); g.fillText("[", d.x - 13, d.y); g.fillText("]", d.x + 13, d.y); }
      HC.font(g, 15, 800); g.fillStyle = K.shot;
      for (const s of shots) g.fillText(s.small ? "'" : Math.abs(s.vx) > 30 ? (s.vx > 0 ? "/" : "\\") : "|", s.x, s.y);
      HC.font(g, 14, 800); g.fillStyle = K.ally;
      for (const m of missiles) g.fillText(Math.abs(m.vx) > Math.abs(m.vy) ? (m.vx > 0 ? ">" : "<") : m.vy > 0 ? "v" : "^", m.x, m.y);
      // lightning: characters scattered along the path, redrawn jagged every frame
      HC.font(g, 13, 800);
      for (const z of zaps) { const len = Math.hypot(z.x2 - z.x1, z.y2 - z.y1), n = Math.max(2, Math.floor(len / 11)); g.fillStyle = fade(K.ally, z.life / 0.2); for (let k = 0; k <= n; k++) { const u = k / n; g.fillText("zZ%~"[(Math.random() * 4) | 0], z.x1 + (z.x2 - z.x1) * u + (Math.random() - 0.5) * 8, z.y1 + (z.y2 - z.y1) * u + (Math.random() - 0.5) * 8); } }
      if (beamOn > 0 && state === "run") { HC.font(g, 16, 800); g.fillStyle = K.ally; g.shadowColor = K.ally; g.shadowBlur = 14; for (let y = sy - 26; y > 0; y -= 13) g.fillText(Math.random() < 0.5 ? "‖" : "|", ship.x + (Math.random() - 0.5) * 3, y); if (syn("cross")) { HC.font(g, 12, 800); for (let i = 0; i < L("wing"); i++) for (let y = sy - 14; y > 0; y -= 13) g.fillText("|", ship.x + (i ? 38 : -38), y); } g.shadowBlur = 0; }
      if (state === "run" && !(safe > 0 && Math.floor(safe * 12) % 2)) {
        g.shadowColor = K.ally; g.shadowBlur = 12; g.fillStyle = K.me; sprite(S.ship, ship.x, sy, 15, 800); g.shadowBlur = 0;
        HC.font(g, 12, 700); g.fillStyle = HC.col(p.accent, p.bg, 0.2, (t * 20) % 2 < 1 ? 1 : 0.5); g.fillText("'", ship.x - 9, sy + 20); g.fillText("'", ship.x + 9, sy + 20);
        g.fillStyle = K.ally; for (let i = 0; i < L("wing"); i++) sprite(S.wing, ship.x + (i ? 38 : -38), sy + 4, 12, 800);
        if (shield) { HC.font(g, 34, 400); g.fillStyle = fade(K.ally, 0.75); g.fillText("(", ship.x - 30, sy); g.fillText(")", ship.x + 30, sy); }
        HC.font(g, 16, 800); g.fillStyle = K.ally; for (const b of frame.blades || []) g.fillText("*", b.x, b.y);
      }
      for (const d of debris) { HC.font(g, d.s, 700); g.fillStyle = fade(p.accent, d.life / 0.5); g.fillText(d.ch, d.x, d.y); }
      HC.font(g, 12, 700);
      for (const s of sparks) { g.fillStyle = fade(p.active, s.life / 0.6); g.fillText(Math.random() < 0.5 ? "0" : "1", s.x, s.y); }
      for (const f of floats) { HC.font(g, f.big ? 15 : 12, 700); g.fillStyle = fade(f.big ? p.ink : p.active, f.life / 0.5); g.fillText(f.text, clamp(f.x, 60, W - 60), f.y); }
      if (banner && !(gates && Math.abs(gates.y - Math.min(H * 0.4, 180)) < 80)) {      // never under a gate
        const a = Math.min(1, banner.life / 0.4), y = Math.min(H * 0.4, 180);
        HC.font(g, W < 620 ? 22 : 30, 800); g.fillStyle = fade(banner.warn ? K.boss : banner.gold ? K.gold : p.ink, a); g.fillText([...banner.text].join(" "), W / 2, y);
        HC.font(g, 13, 600); g.fillStyle = fade(p.active, a); g.fillText(banner.sub, W / 2, y + 30);
      }
      // what this run's ship is made of, the bomb's state, and a key to the colours on the right
      if (state === "run" && W >= 620) {
        g.textAlign = "left"; HC.font(g, 11, 500); g.fillStyle = fade(p.muted, 0.8); const b = build(); if (b) g.fillText(b, 24, 100);
        let by = b ? 118 : 100; const sn = synNames(); if (sn) { g.fillStyle = fade(K.gold, 0.85); g.fillText("协同　" + sn, 24, by); by += 18; g.fillStyle = fade(p.muted, 0.8); }
        if (L("bomb")) g.fillText("应急炸弹　" + (bombT > 0 ? Math.ceil(bombT) + "s" : "READY"), 24, by);
        g.textAlign = "right"; const legendY = W < 900 ? 123 : 80;
        let x = W - (W < 900 ? 24 : 154);
        for (const [ch, label, col] of [["?", "强化", K.gold], ["♥", "修复", K.heal], ["●", "敌弹", K.bullet], ["◆", "经验", K.xp]]) {
          HC.font(g, 11, 500); g.fillStyle = fade(p.muted, 0.8); g.fillText(label, x, legendY); x -= g.measureText(label).width + 6;
          HC.font(g, 12, 800); g.fillStyle = col; g.fillText(ch, x, legendY); x -= g.measureText(ch).width + 16;
        }
        g.textAlign = "center";
      }
      if (flash > 0 && !HC.reduce) { g.fillStyle = `rgba(255,255,255,${Math.min(0.22, flash * 0.6)})`; g.fillRect(-20, -20, W + 40, H + 40); }
    }

    // input: Space starts or restarts while the strip is on screen and nothing editable has focus. Playing needs only left and right.
    const typing = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName));
    addEventListener("keydown", (e) => {
      if (state === "run" && !e.ctrlKey && !e.metaKey && !e.altKey && (e.code === "Escape" || e.code === "KeyP") &&
          (host.contains(e.target) || (onScreen && !typing(e.target)))) {
        e.preventDefault();
        if (!e.repeat) {
          pause(!paused);
          if (paused) resume.focus({ preventScroll: true });
        }
        return;
      }
      if (typing(e.target) && e.target !== host.querySelector(".game-start")) return;
      if (e.target.closest && e.target.closest(".game-grip")) return;
      const side = /^(ArrowLeft|KeyA)$/.test(e.code) ? "l" : /^(ArrowRight|KeyD)$/.test(e.code) ? "r" : "";
      if (e.code === "Space" && (onScreen || state === "run")) {
        e.preventDefault();
        if (state !== "run" && !e.repeat && (state === "idle" || performance.now() - overAt > 500)) start();
      } else if (e.code === "Escape" && state === "over") leave();
      else if (e.code === "KeyM" && state !== "idle") { sound = !sound; try { localStorage.setItem(SKEY, sound ? "1" : "0"); } catch (err) { /* private mode */ } say("音效 " + (sound ? "ON" : "OFF")); beep(520, 0.08, "triangle", 0.06); }
      else if (state === "run" && !paused && side) { keys[side] = true; e.preventDefault(); }
    });
    addEventListener("keyup", (e) => {
      if (/^(ArrowLeft|KeyA)$/.test(e.code)) keys.l = false;
      if (/^(ArrowRight|KeyD)$/.test(e.code)) keys.r = false;
    });
    addEventListener("blur", () => { keys.l = keys.r = false; pause(true); });
    host.querySelector(".game-start").addEventListener("click", (e) => { e.preventDefault(); if (state !== "run") start(); });
    trigger.addEventListener("click", () => { pause(true); resume.focus({ preventScroll: true }); });
    resume.addEventListener("click", () => pause(false));
    menu.querySelector("[data-quit]").addEventListener("click", () => {
      leave(); host.querySelector(".game-start").focus({ preventScroll: true });
    });
    const onField = (e) => !e.target.closest(".game-grip, button, .pause-menu");
    host.addEventListener("pointerdown", (e) => { if (paused) return; if (state === "run" && e.pointerType !== "mouse" && onField(e)) dragX = e.clientX - host.getBoundingClientRect().left; });
    host.addEventListener("pointermove", (e) => {
      if (state !== "run" || paused) return;
      const x = e.clientX - host.getBoundingClientRect().left;
      if (dragX !== null) dragX = x; else if (e.pointerType === "mouse" && onField(e)) mouseX = x;      // on a desktop the ship follows the pointer
    });
    host.addEventListener("pointerleave", () => { mouseX = null; });
    addEventListener("pointerup", () => { dragX = null; });

    /* ---------- the grip: make the strip taller or shorter ---------- */
    const grip = document.createElement("div"); grip.className = "game-grip"; grip.tabIndex = 0;
    grip.setAttribute("role", "separator"); grip.setAttribute("aria-orientation", "horizontal"); grip.setAttribute("aria-label", "调整游戏区域的高度：拖动，或按上下方向键");
    grip.innerHTML = '<span aria-hidden="true">════ ↕ 拖动调整高度 ════</span>';
    host.append(grip);
    const MINH = 240, maxH = () => Math.max(MINH + 60, innerHeight - 70);
    const setH = (h, save = true) => {
      h = Math.round(clamp(h, MINH, maxH()));
      host.style.height = h + "px"; grip.setAttribute("aria-valuenow", h); grip.setAttribute("aria-valuemin", MINH); grip.setAttribute("aria-valuemax", Math.round(maxH()));
      if (save) try { localStorage.setItem(HKEY, String(h)); } catch (e) { /* private mode */ }
    };
    const resetH = () => { host.style.height = ""; try { localStorage.removeItem(HKEY); } catch (e) { /* private mode */ } grip.setAttribute("aria-valuenow", host.clientHeight); };
    let grab = null;
    grip.addEventListener("pointerdown", (e) => { grab = { y: e.clientY, h: host.clientHeight }; grip.setPointerCapture(e.pointerId); grip.classList.add("on"); e.preventDefault(); });
    grip.addEventListener("pointermove", (e) => { if (grab) setH(grab.h + e.clientY - grab.y, false); });
    const letGo = () => { if (grab) { grab = null; grip.classList.remove("on"); setH(host.clientHeight); } };
    grip.addEventListener("pointerup", letGo); grip.addEventListener("pointercancel", letGo);
    grip.addEventListener("dblclick", resetH);
    grip.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { setH(host.clientHeight + 24); e.preventDefault(); }
      else if (e.key === "ArrowUp") { setH(host.clientHeight - 24); e.preventDefault(); }
      else if (e.key === "Home") { resetH(); e.preventDefault(); }
    });
    try { const h = Number(localStorage.getItem(HKEY)); if (h) setH(h, false); else grip.setAttribute("aria-valuenow", host.clientHeight); } catch (e) { /* default height */ }

    host.dataset.idle = msg.innerHTML;
    size();
    return { start, leave };
  };
})();
