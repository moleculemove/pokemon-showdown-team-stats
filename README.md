# Pokemon Showdown Team Stats

**中文** | [English](README.en.md)

针对性地统计一个玩家的回放中队伍/宝可梦使用情况，可保存为图片。

仍然需要手动筛选出你想要统计的回放。通常是近期、比赛场景的回放。

统计结果会被缓存，便于在同时统计多个对手时（如，参与多个比赛时）切换。

## 快速开始

它是一个单文件网页应用，`app/index.html`就是整个应用。只需要下载它并用浏览器打开就可以使用。

你也可以在线使用我部署的版本：https://moleculemove.github.io/pokemon-showdown-team-stats

除*从 fulllifegames.com 获取链接*外，抓取、解析、归并、计数、渲染全部在浏览器本地完成，结果缓存在 IndexedDB 中。

目前，此工具支持**中文**与**英文**。

### 添加回放

| 方式 | 操作 |
| --- | --- |
| **上传清单** | 自行将回放集合在一个文件中之后集中上传。<br>把 `.txt` / `.csv`拖进窗口，或点 *上传清单*。 |
| **粘贴链接** | 点 *粘贴链接*，可直接粘贴回放链接；玩家名可留空，留空时清单名取「未命名清单」。 |
| **从 fulllifegames.com 获取链接** | 点 *从 fulllifegames.com 获取链接*，给玩家、分级（可选日期），由 [ReplayScouter](https://fulllifegames.com/Tools/ReplayScouter/) 找链接。 |

添加回放后，应用逐条抓取回放，读出目标玩家每场带上的 6 只宝可梦，把相同阵容归并成一支队伍，并渲染三种可视结果，可导出为 PNG。**Gen 1–9、任意分级**的回放可以混在同一份清单里：每条回放自带分级，统计可按分级切分。

> 注：在没有队伍预览（Gen1~4）的分级中，应用会将相同六只宝可梦、但首发不同视作**不同队伍**。Gen5及之后不再考虑顺序。

- 格式
```
标题
https://replay.pokemonshowdown.com/smogtours-gen5ou-995198
https://replay.pokemonshowdown.com/gen5ou-2702166062
```

上传文件和直接粘贴使用相同的格式：每行一个链接，可选标题。应用将非链接行当作随后一批链接的标题。

清单通过名字区分，**同名清单只有一份**。新回放合并进已有清单时，已存在的链接会自动跳过。

<p align="center">
  <img src="docs/screenshot-scout.png" alt="从 fulllifegames.com 获取链接" width="620"><br>
  <em>从 fulllifegames.com 获取链接</em>
</p>

### 视图

<p align="center">
  <img src="docs/screenshot-games.png" alt="对局一览" width="820"><br>
  <em>对局一览</em>
</p>

<p align="center">
  <img src="docs/screenshot-teams.png" alt="队伍一览" width="820"><br>
  <em>队伍一览</em>
</p>

<p align="center">
  <img src="docs/screenshot-usage.png" alt="使用率" width="820"><br>
  <em>使用率</em>
</p>

- **对局一览** — 每场一张卡片（带来的 6 只 + 对手），卡片底部是回放 ID 与它的上传日期，每页 50 场，点 ID 打开原始回放。
- **队伍一览** — 每支不同阵容一张卡片，卡片内可展开该队伍的全部回放（每场都带日期），每页 12 支。
- **使用率** — 按宝可梦列出使用率并排名，附「队伍数」作为次要指标。

可通过**下载本页图片**导出当前页PNG。

使用率口径是 **出场场次 ÷ 对局数**（28 场里出现 11 场就是 39.3%），次要指标是「队伍数 ÷ 队伍总数」。选中某个分级时，两个分母都缩小到该分级。

### 统计谁

目标玩家按三步确定，工具条上的胶囊会显示当前生效的是哪一步：

1. **显式指定的玩家名**（*指定…* 对话框）——可以填多个别名，用来把一个玩家的多个小号合并成一份数据。
2. 否则用**清单名**——例如 `Raiza.txt` → `Raiza`。手动新建又没填玩家名时，清单名「未命名清单」归一化后是空字符串，不会误当作玩家名。
3. 再否则取**回放里出现次数最多的玩家**。

匹配不区分大小写，并忽略空格与非 ASCII 字符（全角字母先做 NFKC 折叠），所以 `Raiza`、`raiza`、`R A I Z A`、`Ｒａｉｚａ` 是同一个人。玩家名在对话框里按 <kbd>Enter</kbd> 一个一个添加。

如果一个名字都没匹配上，应用会提示，并提供一键改用清单名。工具条的下拉框可以切到回放里出现的其他玩家。

### 缓存与清理

> 注：部分浏览器会禁止 `file://` 页面使用 IndexedDB，此时降级为内存缓存——功能不受影响，但关闭标签页后缓存不再保留。

| 数据 | 存放位置 | 清除方式 |
| --- | --- | --- |
| 清单（上传或粘贴） | IndexedDB `files` | 清单胶囊上的 ✕ |
| 已解析回放（每场 6 只） | IndexedDB `replays` | *清除缓存*（随后重抓） |
| 单份清单的结果（对局 / 队伍 / 使用率） | IndexedDB `computed` | *清除缓存* |
| 导出的 PNG | IndexedDB `images` | *清除下载产物 (N)* |

点掉清单胶囊只是关闭它，**它所对应的回放与计算结果仍然留在缓存里**，可以从`历史`中重新打开。

`历史`中可以清理已缓存的回放。每一条历史清单都可以单独清理。「全部清除」会删掉**所有**回放缓存（包括仍被其它清单使用的）、计算结果与历史记录。不过，它并不会将已打开的清单以及其对应哪些回放的信息清理掉（会重新抓取）。

## 开发

### 构建

需要 Node.js 20.19+ 或 22.12+（Vite 7）。

```bash
npm install

npm run dev           # 开发服务器 → http://127.0.0.1:5180
npm run dev:lan       # 局域网调试（手机访问）→ http://<本机 IP>:5173
npm run check         # vue-tsc 类型检查
npm run sprites:index # 改动 public/sprites 后重建 src/lib/sprite-map.json
npm run build:single  # → app/index.html（交付用的单文件）
npm run build         # → dist/（多文件构建，需要静态服务器）
npm run shots         # 重截 docs/ 里的界面图（需要本机 Edge/Chrome）
```

根目录的 `index.html` 只是 Vite 入口：它指向 `/src/main.ts`，必须由开发服务器编译，所以直接双击只会看到一段开发入口说明，不会显示应用。要实际运行请用 `app/index.html`。

`npm run shots` 会拿 `scripts/shot-list.txt` 里的真实回放把成品跑一遍，按中英文各截一套界面图直接写进 `docs/`，README 引用的是这一批文件。

### 实现说明

- 关于抓取：

  - 每条回放请求 `https://replay.pokemonshowdown.com/<id>.json`。这个接口带 `Access-Control-Allow-Origin: *`，浏览器可以直接取，不需要代理，从 `file://`（origin 为 `null`）也能用。请求显式带 `no-store`，不会命中浏览器自己的旧副本。
  - 一份清单里没缓存的链接会一次抓完，**同时 4 条**（`replay.ts` 的 `pool`）；不同清单的抓取任务在 `replays.ts` 里串行排队，切清单不会让两批结果互相覆盖。
  - 抓过的回放写进 IndexedDB，下次打开不再请求。只有两种情况会重抓：缓存结构版本过时、上次这条失败了。抓取成功但日志里没有宝可梦的空回放也会记下、不再重抓——它会出现在「未纳入统计」里，标着「抓过·无队伍」，要再试就点 *清除缓存*。
  - 单条失败（4xx/5xx、断网、返回的不是合法 JSON）不会中断整批：失败的链接汇总到工具条上，并弹一条「N 条回放抓取失败」，下次打开这份清单再试。没有退避重试，所以一次导入几百条时是稳定的 4 并发。

**请合理利用工具，不要滥用抓取。**

- *从 fulllifegames.com 获取链接*就只是字面意思上的取链接，具体内容仍旧需要从 `replay.pokemonshowdown.com` 逐条获取。

- 分级取自回放 JSON 的 `formatid` / `format`；若这两个字段暂时取不到，就从链接推断（`smogtours-gen5ou-995198` → `gen5ou`）。

- 回放日期取自回放 JSON 的 `uploadtime`（Unix 秒），界面与导出的 PNG 按本地时区显示为 `YYYY-MM-DD`。缓存记录带结构版本，版本不符的记录会在下次加载时重抓以补上新字段，不需要手动清缓存。

- ReplayScouter 是一个生成的 OpenAPI 客户端（`GET/POST /Scout`），带 `Access-Control-Allow-Origin: *`（含预检），可直接从 `file://` 调用。它偶尔会断连（空响应），因此 `scout.ts` 会隔一小段时间重试一次，90 秒后放弃，并把 400 的 `ProblemDetails` 转成可读信息。同一次查询会按玩家重复返回同一场战斗，用 `canonId` 去重。

### 新增一种语言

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
- 分隔符与标点放在翻译里（例如 `common.listSep` 中文为 `、`，英文为 `, `），不硬编码在组件中。

### 项目结构

```text
.
├─ .github/workflows/pages.yml # GitHub Pages 发布（Actions，直接把 app/ 当站点根）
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
│  │  ├─ MissingPanel.vue     # 未纳入统计的折叠清单
│  │  ├─ Pager.vue
│  │  ├─ Modal.vue
│  │  ├─ PickerDialog.vue     # 粘贴链接建清单，同名合并与去重预览
│  │  ├─ PlayerPicker.vue     # 工具条的玩家选择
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
│  ├─ dev-lan.mjs             # 局域网调试启动（固定 5173，绑定 0.0.0.0）
│  ├─ gen-sprite-index.mjs    # 重建 src/lib/sprite-map.json
│  ├─ lib/sprite-index.mjs    # 共用的「图标名 → 键」规则
│  ├─ screenshot.mjs          # 重截 docs/ 里的界面图（中英各一套）
│  ├─ lib/cdp.mjs             # 截图脚本用的极简 CDP 客户端
│  ├─ shot-list.txt           # 截图用的示例回放清单
│  ├─ fetch-sprites.py        # 从 Showdown 刷新 public/sprites/gen5
│  └─ temp-open-port.ps1      # 临时放行局域网端口（调试用）
├─ docs/                      # 界面截图
├─ vite.config.ts
├─ tsconfig.json
└─ package.json
```

## 声明

本项目以 MIT 许可证发布，见 [LICENSE](LICENSE)。

界面用 [Vue 3](https://vuejs.org/)（MIT 许可）写成，构建用 Vite。运行时除 Vue 外没有第三方依赖；图标素材来自 Pokémon Showdown，回放与检索结果都来自公开接口。

本项目在 AI 辅助下完成，功能设计与结果经人工测试与核验；数据取自第三方公开接口，请自行判断是否适用于你的用途。

Pokémon 及宝可梦名称是 Nintendo、Creatures Inc. 与 GAME FREAK Inc. 的商标。图标由 [Pokémon Showdown](https://pokemonshowdown.com/) 提供。回放检索使用 FullLifeGames 的 [ReplayScouter](https://fulllifegames.com/Tools/ReplayScouter/) 背后的公开接口。

本项目是非官方粉丝工具，与上述各方无隶属或背书关系。
