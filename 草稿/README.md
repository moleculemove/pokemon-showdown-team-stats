# Pokemon Showdown Team Stats

针对性地统计一个玩家的回放中队伍/宝可梦使用情况。

针对性是指，仍然需要手动筛选出你想要统计的回放。通常是近期、比赛场景的回放。

统计结果会被缓存，便于在同时统计多个对手时（如，参与多个比赛时）切换。

## 快速开始

它是一个单网页应用。app/index.html就是它的全部了。只需要下载app/index.html，并在浏览器中打开它就可以。

目前，此工具支持**中文**与**英文**。

### 添加回放

| 方式 | 操作 |
| --- | --- |
| **上传清单** | 自行将回放集合在一个文件中之后打包上传。<br>把 `.txt` / `.csv`）拖进窗口，或点 *上传清单*。 |
| **粘贴链接** | 点 *粘贴链接新建*，可直接粘贴回放链接。 |
| **从 fulllifegames.com 新建** | 点 *从 fulllifegames.com 新建*，给玩家、分级（可选日期），由 [ReplayScouter](https://fulllifegames.com/Tools/ReplayScouter/) 找链接。 |

添加回放后，应用逐条抓取回放，读出目标玩家每场带上的 6 只宝可梦，把相同阵容归并成一支队伍，并渲染三种可视结果，可导出为 PNG。**Gen 1–9、任意分级**的回放可以混在同一份清单里：每条回放自带分级，统计可按分级切分。

抓取、解析、归并、计数、渲染全部在浏览器本地完成，结果缓存在 IndexedDB 中。

### 视图

> 注：在Gen1~4的分级中，应用会将相同六只宝可梦、但首发不同视作**不同队伍**。Gen5及之后不再考虑顺序。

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

- **对局一览** — 每场一张卡片（带来的 6 只 + 对手），卡片底部是回放 ID 与它的上传日期，每页 50 场，点 ID 打开原始回放。
- **队伍一览** — 每支不同阵容一张卡片，卡片内可展开该队伍的全部回放（每场都带日期），每页 12 支。
- **使用率** — 按宝可梦列出使用率并排名，附「队伍数」作为次要指标。

每个视图都有 *下载本页图片*：按与当前页相同的版式（双列卡片或使用率条形图）渲染，对局卡片上的日期也会一并画进去；同时留一份在 IndexedDB 里，可用 *清除下载产物* 统一清理。

使用率口径是 **出场场次 ÷ 对局数**（28 场里出现 11 场就是 39.3%），次要指标是「队伍数 ÷ 队伍总数」。选中某个分级时，两个分母都缩小到该分级。

### 统计谁

目标玩家按三步确定，工具条上的胶囊会显示当前生效的是哪一步：

1. **显式指定的玩家名**（*指定…* 对话框）——可以填多个别名，用来把一个玩家的多个小号合并成一份数据。
2. 否则用**清单名**——例如 `Raiza.txt` → `Raiza`。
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

「全部清除」会删掉**所有**回放缓存（包括仍被其它清单使用的）、计算结果与历史记录，保存的清单本身不动；只想清掉某份历史清单独占的回放、保留共享部分，请用那条历史上的「清除缓存」。

同一份清单重新上传会复用同一个 `fileId`，不会产生重复；切换清单只加载该清单的回放。抓取按清单排队，两次导入不会互相覆盖。






## 开发

### 构建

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

### 实现说明

- 关于抓取：（补充抓取细节）


**请合理利用工具，不要滥用抓取。**

- 取链接只省下整理清单这一步：响应里没有战斗日志，应用仍会逐条请求 `replay.pokemonshowdown.com`。

- 对清单做了容错处理，缺少连字符的情况会尝试补上重试（如为`smogtours-gen5ou987231` 补上 `-987231`）。

- 分级取自回放 JSON 的 `formatid` / `format`；若这两个字段暂时取不到，就从链接推断（`smogtours-gen5ou-995198` → `gen5ou`）。

- 回放日期取自回放 JSON 的 `uploadtime`（Unix 秒），界面与导出的 PNG 按本地时区显示为 `YYYY-MM-DD`。缓存记录带结构版本，版本不符的记录会自动重抓一次以补上新字段，不需要手动清缓存。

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
- 分隔符与标点放在翻译里（例如 `common.listSep` 中文为 `、`，英文为 `, `），不要硬编码在组件中。

### 项目结构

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

## 声明
本项目使用 Vue + Vite 开发，未使用第三方库。

本项目在 AI 辅助下完成，功能设计与结果经人工测试与核验；数据取自第三方公开接口，请自行判断是否适用于你的用途。

Pokémon 及宝可梦名称是 Nintendo、Creatures Inc. 与 GAME FREAK Inc. 的商标。图标由 [Pokémon Showdown](https://pokemonshowdown.com/) 提供。回放检索使用 FullLifeGames 的 [ReplayScouter](https://fulllifegames.com/Tools/ReplayScouter/) 背后的公开接口。

本项目是非官方粉丝工具，与上述各方无隶属或背书关系。