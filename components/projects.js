/* projects.js — the one list of projects, shared by the portfolio page (cards, library) and the case page (project.html).
   One entry per project:
     id      short name used in the link: project.html#<id>
     in      which directions it belongs to, each with its own one-liner (the same project told from that angle)
     role, tags
     cover   optional picture path ("covers/kestrel.jpg"); without it a glyph pattern is drawn
     detail  optional: the case page's content (see HC.projectDetail below for every field). Anything left out
             falls back to a bracketed placeholder, so every project already has a page.
   A project with a written article in components/cases.js shows that article instead. */
(function () {
  "use strict";
  HC.DIRS = ["游戏设计", "让 AI 做游戏", "团队与智能体", "AI 产品与实践"];
  HC.PROJECTS = [
    { id: "gods-draft", name: "神的草稿纸", in: { 1: "你是雷神，却不能命令任何人。用 12 次天象变化，帮一个还不会生火的 20 人部落熬过冬天。" }, role: "游戏设计 · AI 交互设计", tags: ["AI 卡牌", "生存策略"], cover: "images/gods-draft/board.jpg" },
    { id: "fetch-duel", name: "汪汪冰壶", in: { 1: "黑客松上做的同屏物理投球游戏：裁判是一只能被玩家引走的狗，全场 10 支队伍第一。" }, role: "玩法设计 · 全栈", tags: ["黑客松", "本地多人"], thumbnail: "images/fetch-duel-card.webp", cover: "images/fetch-duel.jpg" },
    { id: "kestrel", name: "Operation Kestrel", in: { 1: "我设计的浏览器写实 FPS：试玩 10 分钟列出 13 个问题，之后以人的试玩为准，再换上资产工厂的建模道具迭代到 v17。", 2: "交给 AI 自主迭代 15 轮：出题的 AI 和做题的 AI 分开，我的试玩当标准答案；全过程整理成了题库案例。" }, role: "设计 · 评测", tags: ["FPS", "three.js"], cover: "images/kestrel-v16.jpg" },
    { id: "shangui", name: "山鬼", in: { 1: "ASCII 字符风格的东方志怪动作冒险：没用 AI 给的 12 个题材，自己写设计稿；五章能从头玩到结局。", 2: "同一份设计稿交给 Claude 和 Astra 6.3 各做一版：Claude 版视觉和流畅度更好，Astra 6.3 版更扎实。" }, role: "设计稿 · 验收", tags: ["ASCII", "两版对比"], thumbnail: "images/shangui-flood-card.webp", cover: "images/shangui-flood.jpg" },
    { id: "asset-factory", name: "资产工厂", in: { 1: "AI 写 Blender 脚本做 3D 道具，6 道工序每道都要过关；17 件里 7 件已换进 OK。难的不是形状，是“商用品质”怎么判。" }, role: "搭建 · 定标准", tags: ["3D 资产", "Blender"], cover: "images/cover-factory.jpg" },
    { id: "benchmark", asciiCard: true, name: "怎么测 AI 做的游戏", in: { 2: "AI4Games 游戏生成 benchmark 的出题和评测方法：先校准尺子，再考 AI；“测得出又不框死”还在解。" }, role: "创始成员", tags: ["评测", "AI4Games"], cover: "images/cover-benchmark.jpg" },
    { id: "rubric-mining", asciiCard: true, name: "game-rubric-mining", in: { 2: "从真实的开发对话里挖出评分项：每条都能追到原话和游戏版本，一条命令生成报告。" }, role: "设计 · 开发", tags: ["评测", "工具"], cover: "images/cover-rubric.jpg" },
    { id: "multi-agent", asciiCard: true, name: "多 Agent 协作架构", in: { 2: "让多个 AI 分工做游戏：出题和做题分开，调度规矩写进机制，常用流程做成共享技能。" }, role: "架构设计", tags: ["Multi-Agent", "Claude Code"], cover: "images/cover-agents.jpg" },
    { id: "hub", asciiCard: true, name: "AI4Games 协作中台", in: { 3: "为约 30 人的志愿者社区独立搭的中台：每个人都能通过 MCP 接进自己的 AI；线上事故写成考题，部署前自动把关。" }, role: "独立负责", tags: ["MCP", "社区"], cover: "images/hub-home.jpg" },
    { id: "colleague", asciiCard: true, name: "AI Colleague", in: { 3: "住在 Slack 里的 AI 同事：回答问题、跟进每个人的任务，只在改内容、改收件人、花钱、登录授权时找人。" }, role: "独立负责", tags: ["Agent", "Slack"], cover: "images/cover-colleague.jpg" },
    { id: "minutes", asciiCard: true, name: "会议纪要流水线", in: { 3: "类似飞书的会议纪要，打通 Drive、Slack 和工单：从转录到逐人分发，发到一半出错能核对后续发。" }, role: "独立负责", tags: ["工作流", "Multica"], cover: "images/cover-minutes.jpg" },
    { id: "gpu", name: "GPU 统一管理", in: { 3: "集中管理社区的 GPU 资源，方便成员协调实验安排。" }, role: "独立负责", tags: ["GPU", "基础设施"] },
    {"id": "vvewell", "name": "Vvewell（Knowell）", "role": "算法 · 全栈开发", "tags": ["黑客松", "医疗 AI"], "in": {"4": "黑客松团队项目。从摄像头信号估计到跨境送诊，我把医院和医生资料整理成可查询、能匹配的资源库。"}},
    {"id": "easystat", "name": "EasySTAT", "role": "独立设计与开发", "tags": ["Agent", "数据分析"], "in": {"4": "给金融专业学生的数据分析智能体。用自然语言描述研究问题，让工具选择分析方法、调用函数并生成报告。"}},
    {"id": "arxivscout", "name": "ArxivScout", "role": "独立设计与开发", "tags": ["自动化", "论文推荐"], "in": {"4": "根据研究方向、手头的工作和兴趣标签筛选新论文，去重、排序，每天将论文日报发到邮箱。"}},
    { id: "personal-hub", name: "个人中台", in: { 4: "用 Google Drive 存放工作资料和日常记录，让个人智能体按需读写。" }, role: "个人项目", tags: ["Personal Agent", "Google Drive"] },
    { id: "daily-tools", name: "日常小工具", in: { 4: "把空间清理、日程管理和电视主页等工具接入个人中台。" }, role: "个人项目", tags: ["小组件", "自动化"] },
    { id: "homepage", name: "这个主页", in: { 4: "用 AI 搭的个人主页：开屏能开飞船躲小行星，终端能回答问题。" }, role: "设计 · 开发", tags: ["网页", "交互"], cover: "images/cover-homepage.jpg" },
    { id: "vi", name: "AI4Games 视觉识别", in: {}, role: "视觉设计", tags: ["Logo", "像素图标"], cover: "images/cover-vi.jpg" },
  ];

  // the case page of a project: its own `detail`, on top of placeholders that show what goes where
  HC.projectDetail = (p) => Object.assign({
    facts: [["角色", p.role], ["时间", "[起止时间]"], ["团队", "[独立 / 几个人]"], ["工具", "[引擎、模型、工具]"]],
    links: [["▶ 试玩", "#"], ["源码", "#"]],                       // buttons under the title; [] for none
    media: { src: "", cap: "[一张最能代表项目的截图、GIF 或视频]" },   // src: .jpg/.png/.gif/.webp or .mp4/.webm
    sections: [
      { type: "text", title: "背景与目标", body: ["[这个项目为什么做：当时的问题或契机。]", "[目标是什么，怎样算做成。]"] },
      { type: "points", title: "我做了什么", points: [["[一件具体的事]", "[怎么做的，一两句话]"], ["[一件具体的事]", "[怎么做的，一两句话]"], ["[一件具体的事]", "[怎么做的，一两句话]"]], media: { src: "", cap: "[过程截图或录屏]" } },
      { type: "decisions", title: "关键决策", items: [{ q: "[遇到的问题]", pick: "[我的选择]", why: "[为什么这样选，放弃了什么]" }, { q: "[遇到的问题]", pick: "[我的选择]", why: "[为什么这样选，放弃了什么]" }, { q: "[遇到的问题]", pick: "[我的选择]", why: "[为什么这样选，放弃了什么]" }] },
      { type: "log", title: "迭代过程", rows: [["v1", "[第一版是什么样]"], ["v2", "[试玩后发现了什么，改了什么]"], ["v3", "[又改了什么]"], ["现在", "[当前状态]"]] },
      { type: "result", title: "结果与复盘", nums: [["[N]", "[一个能验证的数字]"], ["[N]", "[一个能验证的数字]"], ["[N]", "[一个能验证的数字]"]], body: ["[做成了什么。]", "[如果重做，会改什么。]"] },
    ],
  }, p.detail || {});
})();
