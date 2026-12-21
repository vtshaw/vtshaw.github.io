/* A 星座 · 星盘。星盘和问答终端读取同一份技能清单。 */
(function () {
  "use strict";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const two = (n) => String(n).padStart(2, "0");
  // a repeatable 0..1 number from a string, so a layout is the same on every visit
  const rnd = (seed) => { let h = 2166136261; for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };

  HC.skillsLab = function (col) {
    const groups = [...col.querySelectorAll(".skp")].map((g) => ({
      name: g.querySelector("legend").textContent.trim(),
      rows: [...g.querySelectorAll(".skr")].map((r) => ({ name: r.querySelector("dt").textContent.trim(), items: [...r.querySelectorAll(".s")].map((s) => ({ name: s.textContent.trim(), pro: s.classList.contains("pro") })) })),
    }));
    const all = groups.flatMap((g) => g.rows.flatMap((r) => r.items));
    const nPro = all.filter((x) => x.pro).length;
    const item = (x) => `<span class="s${x.pro ? " pro" : ""}">${esc(x.name)}</span>`;

    // the lines `tree skills/` prints in the terminal
    const treeLines = () => {
      const L = (html, cls = "") => `<div class="tl ${cls}">${html}</div>`;
      const lines = [L(`<span class="td">skills/</span>`)];
      groups.forEach((g, gi) => {
        const lastG = gi === groups.length - 1;
        lines.push(L(`<span class="tb">${lastG ? "└── " : "├── "}</span><span class="td">${esc(g.name)}/</span>`));
        g.rows.forEach((r, ri) => lines.push(L(`<span class="tb">${lastG ? "    " : "│   "}${ri === g.rows.length - 1 ? "└── " : "├── "}</span><span class="tn">${esc(r.name)}</span><span class="ti">${r.items.map(item).join("")}</span>`, "row")));
      });
      lines.push(L("&nbsp;"), L(`${groups.length} directories, ${all.length} skills　<span class="s pro">常用 ${nPro}</span>　<span class="s">用过 ${all.length - nPro}</span>`, "sum"));
      return lines;
    };

    const SPARK = `<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle class="halo" r="11"/><path d="M0-10.5C.9-3.4 3.4-.9 10.5 0 3.4.9.9 3.4 0 10.5-.9 3.4-3.4.9-10.5 0-3.4-.9-.9-3.4 0-10.5Z"/></svg>`;
    const DOT = `<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle class="ring" r="5.5"/><circle class="core" r="2"/></svg>`;
    // 星盘: everything on one round chart
    const ringChart = () => {
      const rows = groups.flatMap((g) => g.rows.map((r) => ({ g, r })));
      const total = all.length, GAP = 0.07, R_PRO = 21, R_EXP = 35.5, R_NAME = 44.5, R_RIM = 49;
      const P = (r, a) => [50 + Math.cos(a) * r, 50 + Math.sin(a) * r];
      let a = -Math.PI / 2, k = 0, wedges = "", links = "", stars = "", names = "";
      rows.forEach(({ r }, si) => {
        const span = (r.items.length / total) * Math.PI * 2, a0 = a + GAP / 2, a1 = a + span - GAP / 2; a += span;
        const pro = r.items.filter((x) => x.pro), exp = r.items.filter((x) => !x.pro);
        const place = (list, rad) => list.map((x, i) => ({ x, p: P(rad + (rnd(x.name + i + si) - 0.5) * 3, a0 + ((i + 0.5) / list.length) * (a1 - a0)) }));
        const pts = [...place(pro, R_PRO), ...place(exp, R_EXP).reverse()];
        const [w0, w1] = [P(R_RIM, a0), P(R_RIM, a1)];
        wedges += `<path class="wedge" data-sec="${si}" d="M50 50L${w0[0].toFixed(2)} ${w0[1].toFixed(2)}A${R_RIM} ${R_RIM} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${w1[0].toFixed(2)} ${w1[1].toFixed(2)}Z"/>`;
        const seg = (cls) => pts.slice(1).map((q, i) => `<line data-sec="${si}" x1="${pts[i].p[0].toFixed(2)}" y1="${pts[i].p[1].toFixed(2)}" x2="${q.p[0].toFixed(2)}" y2="${q.p[1].toFixed(2)}" pathLength="1" class="${cls}${pts[i].x.pro && q.x.pro ? " pro" : ""}" style="--k:${k + i}"/>`).join("");
        links += seg("l") + seg("flow");
        stars += pts.map((q, i) => `<span class="kn${q.x.pro ? " pro" : ""}${q.x.pro && pro.length > 1 && i === 1 ? " pair" : ""}" data-sec="${si}" style="left:${q.p[0].toFixed(2)}%;top:${q.p[1].toFixed(2)}%;--k:${k + i};--tw:${(rnd(q.x.name + i) * 3).toFixed(2)}s">${q.x.pro ? SPARK : DOT}<b>${esc(q.x.name)}</b></span>`).join("");
        const nm = P(Math.sin((a0+a1)/2)>0.5 ? 47 : R_NAME, (a0 + a1) / 2);
        const cx = Math.cos((a0 + a1) / 2);     // names on the right end at their point, names on the left start at it, so none runs off the chart
        names += `<span class="kr-name" data-sec="${si}" style="left:${nm[0].toFixed(2)}%;top:${nm[1].toFixed(2)}%;translate:${cx > 0.8 ? "-100%" : cx < -0.8 ? "0" : "-50%"} -50%"><b>${two(si + 1)}</b>${esc(r.name)}</span>`;
        k += pts.length;
      });
      return `<div class="kcs ringc" data-reveal="fade"><div class="kcs-dust" aria-hidden="true"></div><div class="kr">
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="rim" cx="50" cy="50" r="${R_RIM}"/><circle class="ticks" cx="50" cy="50" r="${R_RIM - 1.4}"/><circle class="orbit" cx="50" cy="50" r="${R_PRO}"/><circle class="orbit" cx="50" cy="50" r="${R_EXP}"/>${wedges}${links}</svg>
        ${stars}${names}
        <p class="kr-mid"><b>${nPro}</b><span>/ ${total}</span><small><span>内圈常用</span><i> · </i><span>外圈用过</span></small></p>
      </div></div>`;
    };


    const view = document.createElement("div");
    view.className = "sk-view vA";
    view.innerHTML = ringChart() + '<dl class="kr-list">' + groups.flatMap(g => g.rows).map((r, i) =>
      `<div data-sec="${i}"><dt>${esc(r.name)}</dt><dd>${r.items.map(x => `<span class="${x.pro ? "primary" : ""}">${esc(x.name)}</span>`).join("")}</dd></div>`
    ).join("") + "</dl>";
    col.replaceChildren(view);
    const lit = (sec) => view.querySelectorAll("[data-sec]").forEach((el) => {
      el.classList.toggle("dim", sec !== null && el.dataset.sec !== sec);
      el.classList.toggle("hot", el.dataset.sec === sec);
    });
    view.addEventListener("pointerover", (e) => lit(e.target.closest("[data-sec]")?.dataset.sec ?? null));
    view.addEventListener("pointerleave", () => lit(null));
    if (!HC.reduce) {     // the chart leans a few pixels toward the pointer
      const chart = view.querySelector(".kcs");
      chart.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const r = chart.getBoundingClientRect(); chart.style.setProperty("--px", ((e.clientX - r.left) / r.width - 0.5).toFixed(3)); chart.style.setProperty("--py", ((e.clientY - r.top) / r.height - 0.5).toFixed(3)); });
      chart.addEventListener("pointerleave", () => { chart.style.setProperty("--px", 0); chart.style.setProperty("--py", 0); });
    }
    if (HC.motion) HC.motion.scan();
    return { treeLines };
  };
})();
