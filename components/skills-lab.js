/* Each star links to a project that demonstrates the skill. */
HC.skillsLab = function (view) {
    const sectors = [
      ["游戏设计", "玩法设计", "fetch-duel@1", "关卡设计", "shangui@1"],
      ["AI 评测", "评测任务设计", "benchmark@2", "评测标准设计", "rubric-mining@2"],
      ["智能体开发", "多智能体协作", "multi-agent@2", "智能体权限控制", "colleague@3"],
      ["全栈开发", "前后端集成", "vvewell@4", "协作系统开发", "hub@3"],
    ];
    const SPARK = `<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle class="halo" r="11"/><path d="M0-10.5C.9-3.4 3.4-.9 10.5 0 3.4.9.9 3.4 0 10.5-.9 3.4-3.4.9-10.5 0-3.4-.9-.9-3.4 0-10.5Z"/></svg>`;

    const chart = sectors.map(([title, first, url, second, other], i) => {
      const dx = i === 0 || i === 3 ? -1 : 1;
      const dy = i < 2 ? -1 : 1;
      const x = n => 50 + dx*n, y = n => 50 + dy*n;
      const star = (name, path, u, v, k) =>
        `<a class="kn pro" href="project.html#${path}" data-sec="${i}" style="left:${x(u)}%;top:${y(v)}%;--k:${k};--tw:${-k*.7}s">${SPARK}<b>${name}</b></a>`;
      const line = `data-sec="${i}" x1="${x(15)}" y1="${y(36)}" x2="${x(32)}" y2="${y(15)}" pathLength="1"`;
      return {
        lines: `<path class="wedge" data-sec="${i}" d="M50 50 V${y(49)} A49 49 0 0 ${dx===dy?0:1} ${x(49)} 50 Z"/>
          <line class="l pro" ${line} style="--k:${i}"/><line class="flow" ${line}/>`,
        labels: `<span class="kr-name" data-sec="${i}" style="left:${x(14)}%;top:${y(14)}%">${title}</span>`
          + star(first,url,15,33,i*2) + star(second,other,32,15,i*2+1)
      };
    });
    view.innerHTML = `<div class="kcs ringc" data-reveal="fade"><div class="kcs-dust" aria-hidden="true"></div><div class="kr">
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="rim" cx="50" cy="50" r="49"/><circle class="ticks" cx="50" cy="50" r="47.6"/>
      <circle class="orbit" cx="50" cy="50" r="20"/><circle class="orbit" cx="50" cy="50" r="38"/>
      ${chart.map(c=>c.lines).join("")}</svg>
      ${chart.map(c=>c.labels).join("")}
      <p class="kr-mid">点星看项目</p></div></div>`;
    view.addEventListener("focusin", e => lit(e.target.dataset.sec));
    view.addEventListener("focusout", () => lit(null));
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
};
