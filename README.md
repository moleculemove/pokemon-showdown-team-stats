# Showdown Team Stats

**中文** | [English](README.en.md)

把一串 **Pokémon Showdown** 回放链接变成阵容一览与使用率统计。整个应用是一个 HTML 文件：不需要安装、不需要服务端；清单与统计都在本地完成，不上传服务器，只有使用 *从 fulllifegames.com 新建 / 追加* 时才会把查询条件发给该第三方公开接口。

清单可以是本地 `.txt` 或 `.csv`（每行一条链接，可带阶段标题行），也可以让 *从 fulllifegames.com 新建* 按玩家与分级直接取回链接。之后应用逐条抓取回放，读出目标玩家每场带上的 6 只宝可梦，把相同阵容归并成一支队伍，并渲染三种可视结果，可导出为 PNG。**Gen 1–9、任意分级**的回放可以混在同一份清单里：每条回放自带分级，统计可按分级切分。

抓取、解析、归并、计数、渲染全部在浏览器本地完成，结果缓存在 IndexedDB 中。

<p align="center">
  <img src="docs/screenshot-games.png" alt="对局一览" width="820"><br>
  <em>对局一览 — 每场 6 只，右上角是分级与队伍编号，每页 50 场</em>
</p>

<p align="center">
  <img src="docs/screenshot-teams.png" alt="队伍一览" width="820"><br>
  <em>队伍一览 — 一张卡片一支队伍，标注它用过的分级</em>
</p>

<p align="center">
  <img src="docs/screenshot-usage.png" alt="使用率" width="820"><br>
  <em>使用率 — 按分级统计，出场场次 ÷ 对局数，并附队伍占比</em>
</p>

## 快速开始

1. 下载仓库，或只取 [`app/`](app/) 这个文件夹 —— 它只有一份 `index.html`，就是整个应用。
2. 双击其中的 `index.html`。

就这些。JS、CSS 和全部 1,673 个图标文件（归一化后 1,671 个唯一键，2 处同名形态已合并）都内联在那一个约 2.6 MB 的 HTML 里，因此可以从 `file://` 直接运行，也能离线使用。抓取回放本身仍然需要联网。

图标取自 Showdown 的 `gen5` 目录，覆盖**绝大多数种类与形态**；极少数图集里没有的未实装形态用灰色占位图标，混世代清单也能完整显示。

> 图标之所以内联，是因为在 `file://` 下，相对路径加载的图片会污染 `<canvas>`，随后 `canvas.toBlob()` 会抛 `SecurityError`；base64 data URL 不会，导出 PNG 才能继续工作。

## 从源码构建

需要 Node.js 20.19+ 或 22.12+（Vite 7）。

```bash
npm install

npm run dev           # 开发服务器 → http://127.0.0.1:5180
npm run check         # vue-tsc 类型检查
npm run sprites:index # 改动 public/sprites 后重建 src/lib/sprite-map.json
npm run build:single  # → app/index.html（交付用的单文件）
npm run build         # → dist/（多文件构建，需要静态服务器）
```

根目录的 `index.html` 只是 Vite 入口：它指向 `/src/main.ts`，必须由开发服务器编译，所以直接双击只会看到一段开发入口说明，不会显示应用。要实际运行请用 `app/index.html`。

## 使用

### 创建清单

三种方式，之后都可以继续追加：

| 方式 | 操作 |
| --- | --- |
| **上传清单** | 把 `.txt`（也接受 `.csv`）拖进窗口，或点 *上传清单*。 |
| **粘贴链接** | 点 *粘贴链接新建*，填清单名，粘贴链接。 |
| **从 fulllifegames.com 新建** | 点 *从 fulllifegames.com 新建*，给玩家、分级（可选日期），由 [ReplayScouter](https://fulllifegames.com/Tools/ReplayScouter/) 找链接。 |

```text
Mastermind
https://replay.pokemonshowdown.com/smogtours-gen5ou-995198
https://replay.pokemonshowdown.com/gen5ou-2702166062
```

不是链接的行当作阶段标题，用于分组与配色；同一行可以放多条链接。

**追加**对两种清单都适用：*追加链接* 接受粘贴的链接或文件，先预览会加入多少条，已存在的自动跳过（显示「新增 N 条，M 条重复已忽略」）。

### 从 fulllifegames.com 取链接

<p align="center">
  <img src="docs/screenshot-scout.png" alt="侦察对话框" width="620"><br>
  <em>玩家 + 分级 + 可选日期，换回一串链接</em>
</p>

*从 fulllifegames.com 新建* / *从 fulllifegames.com 追加* 会要求填玩家名、分级 id 和可选的日期范围，然后查询公开的 **ReplayScouter** 接口（`replayscouter.api.fulllifegames.com/Scout`），把结果作为新的阶段插入。其余流程不变：日志仍然逐条从 Showdown 抓取，所有计算都在本地。

玩家与分级都是**标签输入**：输入内容后按 <kbd>Enter</kbd> 提交，点 ✕ 删除。没有分隔符要记，名字里带逗号也不会被切开。

- **玩家名**可以填多个账号，接口逐个查询后合并去重，这就是把小号并进同一份清单的方式。
- **分级**填格式 id，即回放链接里的 `gen5ou` 这一段。输入框会提示 `gen1ou … gen9doublesou`，可以叠加多个（同一次请求内按 OR 处理），手填的 id 也接受。
- **日期**按回放上传时间过滤，可留空；*近 30 天* / *近 90 天* / *不限时间* 只是快速填这两个字段。
- **最多**限制导入条数（200 / 500 / 全部）。结果按时间从新到旧排序，所以截断丢掉的是最旧的比赛。
- 阶段名形如 `<分级名> · <起>~<止>`，同一个分级用不同时间窗导入两次也不会混淆。
- 结果预览按时间从新到旧列出前几条，每一行都先标出回放的上传日期。

需要知道的一点：接口只返回**链接，不返回日志**——它省去的是收集清单的功夫，回放仍然要逐条抓。

### 统计谁

目标玩家按三步确定，工具条上的胶囊会显示当前生效的是哪一步：

1. **显式指定的玩家名**（*指定…* 对话框）——可以填多个别名，用来把一个玩家的多个小号合并成一份数据。
2. 否则用**清单名**——例如 `Raiza.txt` → `Raiza`。
3. 再否则取**回放里出现次数最多的玩家**。

匹配不区分大小写，并忽略空格与非 ASCII 字符（全角字母先做 NFKC 折叠），所以 `Raiza`、`raiza`、`R A I Z A`、`Ｒａｉｚａ` 是同一个人。玩家名在对话框里按 <kbd>Enter</kbd> 一个一个添加。

如果一个名字都没匹配上，应用会提示，并提供一键改用清单名。工具条的下拉框可以切到回放里出现的其他玩家。

### 三个视图

- **对局一览** — 每场一张卡片（带来的 6 只 + 对手），卡片底部是回放 ID 与它的上传日期，每页 50 场，点 ID 打开原始回放。
- **队伍一览** — 每支不同阵容一张卡片，卡片内可展开该队伍的全部回放（每场都带日期），每页 12 支。
- **使用率** — 按宝可梦列出使用率并排名，附「队伍数」作为次要指标。

每个视图都有 *下载本页图片*：按与当前页相同的版式（双列卡片或使用率条形图）渲染，对局卡片上的日期也会一并画进去；同时留一份在 IndexedDB 里，可用 *清除下载产物* 统一清理。

### 分级

每条回放都声明了它所在的格式（回放 JSON 里的 `formatid` / `format`），例如 `gen5ou` / `[Gen 5] OU`。这就是应用里通篇使用的**分级**。

- 对局卡片与队伍卡片带分级徽标；同一支队伍出现在多个分级时会全部列出。
- 清单里一旦超过一个分级，标签页下方会出现分级条：*全部* 加上每个分级一枚胶囊，并显示各自场次。
- 选中某个分级后，一切都按该子集重算——对局、队伍、使用率都以这个分级的对局数为分母，队伍编号也在分级内重新从 `T01` 开始。
- 导出的 PNG 跟随当前选择：分级名进标题，分级 id 进文件名（英文界面 `ABR_usage_gen3ou.png`，中文界面 `ABR_使用率_gen3ou.png`）。

分级优先读自回放本身，不从宝可梦反推，所以 Gen 5 OU 与 Gen 9 UU 即使出现同样的 6 只也不会混在一起。

### 「同一支队伍」怎么算

一支队伍由玩家带上的**6 只种类集合**确定。性别、等级、配招都不参与判断，所以同样的 6 只无论怎么配都算同一支。重复出场不会被折叠掉：它们累加到同一支队伍上，使用率才真实。

**Gen 1–4 没有队伍预览，首发本身就是战术**，所以这几个世代还会按首发再分一层：同样是这 6 只，首发不同就算两支队伍（首发相同、其余排列不同的仍算一支）。**Gen 5 及以后**有队伍预览，顺序不代表首发，因此只看种类集合，卡片上沿用第一次遇到时的那份排列。

因此使用率是 **出场场次 ÷ 对局数**（28 场里出现 11 场就是 39.3%），次要指标是「队伍数 ÷ 队伍总数」。选中某个分级时，两个分母都缩小到该分级。

### 界面语言

界面提供中文与英文。顶栏的语言选择器会记住选择；*自动* 会清掉记录，重新跟随浏览器。

没有保存过选择时，应用按顺序读 `navigator.languages`，取基础语言标签（`zh-CN` 与 `zh-TW` 都映射到 `zh`），都不匹配则回落到**英文**。切换语言会同时更新 `<html lang>`、文档标题、提示、对话框，以及导出 PNG 里的文字与文件名。

#### 新增一种语言

1. 复制 `src/i18n/en.ts` 为 `src/i18n/ja.ts`，翻译值（键保持不动）。
2. 在 `src/i18n/index.ts` 注册：
   ```ts
   { code: 'ja', label: '日本語', dict: ja }
   ```
3. `npm run build:single`（或 `npm run dev`）。

约定：

- `zh.ts` 是键的唯一来源，`MessageKey` 由它推导。其它词典声明为 `Record<MessageKey, string>`，漏翻译会**编译报错**，不会静默回落。
- 插值写作 `{name}`，调用 `t('key', { name })`。
- 复数写作 `'单数|复数'`，由 `n` 参数（或 `count`）选择。中文没有复数形态，直接不写 `|`。
- 分隔符与标点放在翻译里（例如 `common.listSep` 中文为 `、`，英文为 `, `），不要硬编码在组件中。

### 缓存与清理

| 数据 | 存放位置 | 清除方式 |
| --- | --- | --- |
| 清单（上传或粘贴） | IndexedDB `files` | 清单胶囊上的 ✕ |
| 已解析回放（每场 6 只） | IndexedDB `replays` | *清除缓存*（随后重抓） |
| 单份清单的结果（对局 / 队伍 / 使用率） | IndexedDB `computed` | *清除缓存* |
| 导出的 PNG | IndexedDB `images` | *清除下载产物 (N)* |

点掉清单胶囊只会删除这份清单本身，**已抓取的回放与计算结果仍然留在缓存里**。没有选中任何清单时（首页）会列出「历史查询」：可以一键恢复清单，或只清掉它独占的回放缓存；顶栏的 *历史 N* 胶囊随时能回到这个页面。「全部清除」会删掉**所有**回放缓存（包括仍被其它清单使用的）、计算结果与历史记录，保存的清单本身不动；只想清掉某份历史清单独占的回放、保留共享部分，请用那条历史上的「清除缓存」。

同一份清单重新上传会复用同一个 `fileId`，不会产生重复；切换清单只加载该清单的回放。抓取按清单排队，两次导入不会互相覆盖。

## 项目结构

```text
.
├─ app/index.html             # 单文件应用 —— 双击这个（`app/` 可单独分发）
├─ index.html                 # Vite 入口（仅开发用）
├─ src/
│  ├─ main.ts                 # 启动
│  ├─ App.vue                 # 界面骨架：分页 / 弹窗 / 导出
│  ├─ env.d.ts                # Vite 客户端类型与 .vue 模块声明
│  ├─ style.css
│  ├─ stores/
│  │  ├─ files.ts             # 清单与历史存档
│  │  ├─ replays.ts           # 回放缓存与抓取队列
│  │  ├─ session.ts           # 打开 / 切换清单的调用顺序
│  │  ├─ stats.ts             # 派生统计与分级选择
│  │  └─ ui.ts                # 全局轻提示
│  ├─ components/
│  │  ├─ GamesView.vue        # 对局卡片
│  │  ├─ TeamsView.vue        # 队伍卡片，回放列表可折叠
│  │  ├─ UsageView.vue        # 使用率条形图
│  │  ├─ ViewHead.vue         # 三个视图共用的标题栏
│  │  ├─ MonGrid.vue          # 六只宝可梦的精灵网格
│  │  ├─ HistoryPanel.vue     # 首页的历史查询与缓存清理
│  │  ├─ Pager.vue
│  │  ├─ Modal.vue
│  │  ├─ PickerDialog.vue     # 新建 / 追加，带去重预览
│  │  ├─ PlayersDialog.vue    # 指定玩家名
│  │  ├─ ScoutDialog.vue      # 从 fulllifegames.com 取链接
│  │  └─ TagInput.vue         # 回车提交、✕ 删除的标签输入
│  ├─ i18n/
│  │  ├─ index.ts             # 语言注册、浏览器探测、t()
│  │  ├─ zh.ts                # 中文 —— 键的唯一来源
│  │  └─ en.ts                # 英文
│  └─ lib/
│     ├─ types.ts             # 共享数据模型（Game / Team / Bucket / Dataset）
│     ├─ cache.ts             # 派生统计缓存的 key 约定
│     ├─ parser.ts            # 清单解析（阶段 + 链接，去重）
│     ├─ replay.ts            # 抓取回放、修正 id、解析 |player| / |poke| / |switch| / |drag|
│     ├─ analyze.ts           # 按分级分组、阵容去重、使用率、玩家解析
│     ├─ tier.ts              # 从回放得到分级 id 与显示名
│     ├─ names.ts             # 玩家名归一化
│     ├─ render.ts            # 导出 PNG 的 canvas 渲染 + 图标查找
│     ├─ sprite-map.json      # 生成物：种类键 → 图标文件（npm run sprites:index）
│     ├─ scout.ts             # ReplayScouter 客户端（玩家 + 分级 + 日期 → 链接）
│     ├─ db.ts                # IndexedDB 封装（不可用时降级到内存）
│     ├─ time.ts              # 时间戳格式化（界面与导出共用）
│     └─ palette.ts           # 阶段配色
├─ public/sprites/gen5/       # 1,673 个图标文件（1,671 个唯一键），构建时内联
├─ scripts/
│  ├─ build-standalone.mjs    # vite build → 内联 JS/CSS/图标 → app/index.html
│  ├─ gen-sprite-index.mjs    # 重建 src/lib/sprite-map.json
│  ├─ lib/sprite-index.mjs    # 共用的「图标名 → 键」规则
│  ├─ fetch-sprites.py        # 从 Showdown 刷新 public/sprites/gen5
│  └─ temp-open-port.ps1      # 临时放行局域网端口（调试用）
├─ docs/                      # 本 README 使用的截图
├─ vite.config.ts
├─ tsconfig.json
└─ package.json
```

## 实现说明

- `replay.pokemonshowdown.com` 的回放 JSON 带 `Access-Control-Allow-Origin: *`，浏览器可以直接取——不需要代理，从 `file://`（origin 为 `null`）也能用。
- 有些清单里的 id 少了连字符（`smogtours-gen5ou987231`），抓取时会补上再试一次（`-987231`），卡片显示修正后的链接。
- 读取队伍有两条路径：
  - **Gen 5 及以后** — 队伍预览的 `|poke|` 行给出全部 6 只，顺序是预览顺序、与首发无关。
  - **Gen 1–4** — 没有队伍预览，也就没有 `|poke|` 行，改为从 `|switch|` / `|drag|` 行重建。日志里第一个上场的就是首发，所以这个顺序有意义（首发不同算不同队伍）；按种类去重依赖这些分级的 Species Clause。全程没上场过的宝可梦无法从日志还原。
- 队伍预览会把未公开的形态写成 `Urshifu-*`，末尾的 `-*` 会被去掉，按基础种类计数与显示。
- 图标通过生成好的索引（`src/lib/sprite-map.json`）查找，而不是拼字符串，因为 Showdown 的文件名并不规则（`mrmime.png`、`urshifu-rapidstrike.png`）。查找键是「小写、去重音、只保留字母数字」，所以 `Mr. Mime` 与 `Mime Jr.` 都能对上。Showdown 没有素材的极少数形态会画一个小占位符，而不是裂图。
- 分级取自回放 JSON 的 `formatid` / `format`；若这两个字段暂时取不到，就从链接推断（`smogtours-gen5ou-995198` → `gen5ou`）。
- 回放日期取自回放 JSON 的 `uploadtime`（Unix 秒），界面与导出的 PNG 按本地时区显示为 `YYYY-MM-DD`。缓存记录带结构版本，版本不符的记录会自动重抓一次以补上新字段，不需要手动清缓存。
- ReplayScouter 是一个生成的 OpenAPI 客户端（`GET/POST /Scout`），带 `Access-Control-Allow-Origin: *`（含预检），可直接从 `file://` 调用。它偶尔会断连（空响应），因此 `scout.ts` 会隔一小段时间重试一次，90 秒后放弃，并把 400 的 `ProblemDetails` 转成可读信息。同一次查询会按玩家重复返回同一场战斗，用 `canonId` 去重。
- 取链接只省下整理清单这一步：响应里没有战斗日志，应用仍会逐条请求 `replay.pokemonshowdown.com`。
- 部分浏览器会禁止 `file://` 页面使用 IndexedDB，此时 `db.ts` 降级为内存缓存——功能不受影响，但关闭标签页后缓存不再保留。
- 语言偏好存在 `localStorage` 的 `showdown-team-stats:locale`，删掉它（或换个浏览器）就回到 *自动*。

## AI 使用声明

本项目的代码、文档与界面文案在 AI 编程助手（WorkBuddy）辅助下完成，功能设计与结果经人工核验；数据取自第三方公开接口，请自行判断是否适用于你的用途。

**AI disclosure** — This project's code, documentation and UI copy were produced with the help of an AI coding assistant (WorkBuddy); features and results were reviewed by a human. Data comes from third-party public APIs — judge for yourself whether it fits your use.

## 致谢

Pokémon 及宝可梦名称是 Nintendo、Creatures Inc. 与 GAME FREAK Inc. 的商标。图标由 [Pokémon Showdown](https://pokemonshowdown.com/) 提供。回放检索使用 FullLifeGames 的 [ReplayScouter](https://fulllifegames.com/Tools/ReplayScouter/) 背后的公开接口。本项目是非官方粉丝工具，与上述各方无隶属或背书关系。

---

[English version →](README.en.md)
