/* ux.js — the things that make the site easier to get around, on all three pages.
   1. reading progress   a thin line at the very top fills as the page scrolls.
   2. back to top        a button that appears once the visitor is well down the page.
   3. the top bar steps aside while scrolling down and comes back on the first scroll up.
   4. jump menu          Ctrl/⌘ + K (or "/", or the button in the top bar; on a phone it is the menu):
                         type to filter pages, sections and every project, ↑ ↓ to move, Enter to go, Esc to close.
   5. seen marks         a project whose case page has been opened is remembered (localStorage) so the
                         portfolio can mark its card.
   6. the other pages are fetched ahead when a link to them is hovered, so going there feels instant.
   Styles are in site.css under "ux". */
(function () {
  "use strict";
  const smooth = () => (HC.reduce ? "auto" : "smooth");
  const page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  const here = (name) => page === name || (name === "index.html" && !/\.html$/.test(page));

  /* ---------- 1–3. progress, back to top, top bar ---------- */
  const prog = document.createElement("div"); prog.className = "prog"; prog.setAttribute("aria-hidden", "true"); prog.innerHTML = "<i></i>";
  const top = document.createElement("button"); top.type = "button"; top.className = "totop"; top.setAttribute("aria-label", "回到顶部"); top.textContent = "↑";
  top.addEventListener("click", () => scrollTo({ top: 0, behavior: smooth() }));
  document.body.append(prog, top);
  let queued = false;
  function onScroll() {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight, y = scrollY;
    prog.firstChild.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    top.classList.toggle("show", y > innerHeight * 1.2);
  }
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener("load", onScroll);

  /* ---------- 5. seen marks ---------- */
  const SEEN = "hc-seen";
  HC.seen = {
    list() { try { return JSON.parse(localStorage.getItem(SEEN)) || []; } catch (e) { return []; } },
    add(id) { const l = this.list(); if (!l.includes(id)) { l.push(id); try { localStorage.setItem(SEEN, JSON.stringify(l)); } catch (e) { /* private mode */ } } },
  };

  /* ---------- 4. jump menu ---------- */
  function entries() {
    const on = (file, hash) => (here(file) ? hash || "#top" : file + (hash || ""));
    const list = [
      ["页面", "首页", on("index.html", ""), "home index"],
      ["页面", "作品集", on("portfolio.html", ""), "portfolio"],
      ["首页", "关于我", on("index.html", "#me"), "about"],
      ["首页", "经历", on("index.html", "#exp"), "experience 实习"],
      ["首页", "技能 · 问我终端", on("index.html", "#skills"), "skills terminal"],
      ["首页", "联系方式", on(page, "#contact"), "contact email 邮箱"],
      ...(HC.DIRS || []).map((n, i) => ["方向", `0${i + 1} ${n}`, on("portfolio.html", "#dir-" + (i + 1)), ""]),
      ["作品集", "项目库", on("portfolio.html", "#library"), "library all 全部"],
      ...(HC.PROJECTS || []).map((p) => ["项目", p.name, "project.html#" + p.id, p.id + " " + p.tags.join(" ")]),
      ["动作", "换一套配色", () => HC.setPalette(HC.palIndex + 1), "color theme palette 颜色"],
    ];
    if (here("index.html") && document.querySelector(".game-start")) list.push(["动作", "开飞船打小行星", () => { scrollTo({ top: 0, behavior: smooth() }); setTimeout(() => document.querySelector(".game-start").click(), 500); }, "game play 游戏"]);
    return list;
  }
  let box = null, input, listEl, items = [], shown = [], sel = 0, opener = null;
  function build() {
    box = document.createElement("div"); box.className = "jump"; box.hidden = true;
    box.innerHTML = `<div class="jump-p" role="dialog" aria-modal="true" aria-label="搜索和跳转">
      <div class="jump-in"><span aria-hidden="true">&gt;</span><input type="text" placeholder="去哪儿？输入页面、方向或项目名" aria-label="搜索" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="jump-list"><kbd>Esc</kbd></div>
      <ul class="jump-l" id="jump-list" role="listbox"></ul>
      <p class="jump-h"><kbd>↑</kbd><kbd>↓</kbd> 选择　<kbd>Enter</kbd> 前往</p></div>`;
    document.body.append(box);
    input = box.querySelector("input"); listEl = box.querySelector(".jump-l");
    box.addEventListener("pointerdown", (e) => { if (e.target === box) close(); });
    input.addEventListener("input", () => { sel = 0; paint(); });
    listEl.addEventListener("click", (e) => { const li = e.target.closest("li"); if (li) go(shown[Number(li.dataset.i)]); });
    listEl.addEventListener("pointermove", (e) => { const li = e.target.closest("li"); if (li && Number(li.dataset.i) !== sel) { sel = Number(li.dataset.i); mark(); } });
    box.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.stopPropagation(); close(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); sel = (sel + 1) % Math.max(1, shown.length); mark(true); }
      else if (e.key === "ArrowUp") { e.preventDefault(); sel = (sel - 1 + shown.length) % Math.max(1, shown.length); mark(true); }
      else if (e.key === "Enter") { e.preventDefault(); if (shown[sel]) go(shown[sel]); }
      else if (e.key === "Tab") e.preventDefault();     // the field is the only stop while the menu is open
    });
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function paint() {
    const q = input.value.trim().toLowerCase(), seen = HC.seen.list();
    shown = items.filter(([g, label, , keys]) => !q || (g + " " + label + " " + keys).toLowerCase().includes(q));
    listEl.innerHTML = shown.length ? shown.map(([g, label, to], i) => `<li role="option" id="jump-${i}" data-i="${i}"><small>${esc(g)}</small><span>${esc(label)}</span>${typeof to === "string" && seen.includes(to.split("#")[1]) && g === "项目" ? "<em>看过</em>" : ""}</li>`).join("")
      : `<li class="none">没有找到「${esc(input.value)}」。试试项目名或方向名。</li>`;
    mark();
  }
  function mark(scroll) {
    [...listEl.children].forEach((li, i) => li.setAttribute("aria-selected", String(i === sel)));
    input.setAttribute("aria-activedescendant", shown.length ? "jump-" + sel : "");
    if (scroll && listEl.children[sel]) listEl.children[sel].scrollIntoView({ block: "nearest" });
  }
  function open() {
    if (!box) build();
    if (!box.hidden) return;
    opener = document.activeElement; items = entries(); input.value = ""; sel = 0; box.hidden = false; paint(); input.focus();
    document.documentElement.classList.add("jump-open");
  }
  function close() {
    if (!box || box.hidden) return;
    box.hidden = true; document.documentElement.classList.remove("jump-open");
    if (opener && opener.focus) opener.focus();
  }
  function go([, , to]) {
    close();
    if (typeof to === "function") return to();
    if (to.startsWith("#")) { const el = document.querySelector(to); if (el) el.scrollIntoView({ behavior: smooth() }); return; }
    location.href = to;
  }
  HC.jump = { open, close };
  const typing = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); box && !box.hidden ? close() : open(); }
    else if (e.key === "/" && !typing(e.target) && !e.ctrlKey && !e.metaKey && !document.querySelector(".opening.playing")) { e.preventDefault(); open(); }
  });
  // the button in the top bar: "搜索 ⌘K" on a wide screen, the menu on a phone (where the nav links are hidden)
  addEventListener("DOMContentLoaded", addButton); if (document.readyState !== "loading") setTimeout(addButton);
  function addButton() {
    const nav = document.querySelector(".topbar .nav"); if (!nav || nav.querySelector(".nav-k")) return;
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    const b = document.createElement("button"); b.type = "button"; b.className = "nav-k"; b.setAttribute("aria-label", "搜索和跳转");
    b.innerHTML = `<span class="w">搜索</span><kbd class="w">${mac ? "⌘" : "Ctrl "}K</kbd><span class="n">菜单</span>`;
    b.addEventListener("click", open);
    (nav.querySelector(".soc") || nav.querySelector(".nav-cta")).before(b);
  }

  /* ---------- 6. fetch the other pages ahead ---------- */
  if (HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) {
    const s = document.createElement("script"); s.type = "speculationrules";
    s.textContent = JSON.stringify({ prefetch: [{ where: { selector_matches: "a[href*='.html']" }, eagerness: "moderate" }] });
    document.head.append(s);
  }
})();
