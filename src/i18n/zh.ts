/**
 * 中文词典 —— 所有文案的唯一来源。
 * `MessageKey` 由它推导，其它语言的词典必须实现同一组 key（漏了会编译报错）。
 *
 * 复数：值里用 `|` 分隔单数/复数两形（如 `'{n} game|{n} games'`），
 * 选择依据是插值参数 `n`（没有 n 时看 `count`）。中文没有复数，不写 `|` 即可。
 */
export const zh = {
  /* ---------- 文档 / 顶栏 ---------- */
  'doc.title': 'Showdown Team Stats · 回放阵容一览',
  'app.langLabel': '语言',
  'app.langAuto': '跟随浏览器语言（当前：{lang}）',
  'app.langAutoOption': '自动',
  'app.pasteNew': '粘贴链接',
  'app.pasteShort': '粘贴',
  'app.upload': '上传清单',
  'app.chipAssigned': '指定',
  'app.chipGames': '{n} 场',
  'app.remove': '移除',
  'app.historyEntry': '历史 {n}',
  'app.toTop': '回到顶部',

  /* ---------- 空状态 ---------- */
  'app.dropTitle': '把回放清单拖进来，或点击选择文件',
  'app.dropLine1': '支持 .txt / .csv：每行一个链接，出现阶段标题行即可分组（如 Mastermind / Last Chance / Seasonal）。',
  'app.dropLine2': '数据全部在本机浏览器里抓取与计算，回放来自 replay.pokemonshowdown.com。',

  /* ---------- 工具条 ---------- */
  'app.playersLabel': '玩家',
  'app.playerPending': '待识别',
  'app.assign': '指定…',
  'app.srcPlayers': '指定玩家',
  'app.srcFilename': '按清单名匹配',
  'app.srcAuto': '自动识别',
  'app.srcTitle': '玩家名来源：{src}',
  'app.mergedForms': '合并 {n} 个写法',
  'app.mergedTitle': '合并的写法：{list}',
  'app.statReplays': '回放',
  'app.statGames': '对局',
  'app.statTeams': '队伍',
  'app.statSpecies': '宝可梦',
  'app.statTiers': '分级',
  'app.statFailed': '失败 {n}',
  'app.fetchRemaining': '抓取剩余 {n} 场',
  'app.fetching': '{label} {done}/{total}',
  'app.fetchLabel': '抓取回放',
  'app.clearCache': '清除缓存',
  'app.clearCacheShort': '清除缓存',
  'app.clearArtifacts': '清除下载产物 ({n})',
  'app.clearArtifactsShort': '清除产物 ({n})',
  'app.noticeRemaining': '还有 {n} 场回放没抓取，当前统计只基于已缓存的 {cached} 场。',
  'app.warnUnmatched': '指定的玩家名「{names}」在这些回放里没找到。',
  'app.useListName': '改用清单名匹配',

  /* ---------- 标签页 ---------- */
  'app.tabGames': '对局一览',
  'app.tabTeams': '队伍一览',
  'app.tabUsage': '使用率',
  'app.exporting': '生成中…',
  'app.downloadPage': '下载本页图片',
  'app.downloadPageShort': '下载图片',

  /* ---------- 分级（回放格式，如 [Gen 5] OU） ---------- */
  'tier.label': '分级',
  'tier.all': '全部',
  'tier.hint': '按回放所在分级分割：切到某个分级后，对局、队伍、使用率都只统计这个分级',

  /* ---------- 各视图标题 ---------- */
  'app.headGames': '对局一览',
  'app.hintGames': '每页最多 {n} 场 · 点回放 ID 直接打开原回放',
  'app.headTeams': '队伍一览',
  'app.hintTeams': '按 6 只阵容去重 · 展开可看该队伍全部回放',
  'app.headUsage': '使用率',
  'app.hintUsage': '按出场场次统计，重复出场逐场计入',
  'app.missing': '未纳入统计：{list}',
  'app.fetchingData': '正在抓取回放…',
  'app.noData': '还没有数据，点击上方「抓取剩余」开始。',
  'app.unnamedList': '未命名清单',

  /* ---------- 提示 / 确认 ---------- */
  'app.toastPickTxt': '请选择 .txt 或 .csv 清单文件',
  'app.toastNoLinks': '{name} 里没找到回放链接',
  'app.toastCreated': '已创建「{name}」',
  'app.toastMerged': '已并入「{name}」，新增 {n} 场',
  'app.toastAllDup': '这些链接都已经在清单里了',
  'app.toastPlayersSet': '已指定玩家：{names}',
  'app.toastListNameMode': '已改为按清单名匹配',
  'app.confirmRemove': '从列表里移除这个清单？（已缓存的回放不受影响）',
  'app.confirmClearCache': '清除缓存？会删除已抓取的回放与计算结果，随后自动重新抓取。',
  'app.toastCacheCleared': '缓存已清除并重新抓取',
  'app.confirmClearImages': '清除已生成的图片产物？（不影响下载到本地的文件）',
  'app.toastImagesCleared': '图片产物已清除',
  'app.toastImageReady': '图片已生成并开始下载',
  'app.toastExportFailed': '导出失败：{msg}',
  'app.toastFetchFailed': '{n} 条回放抓取失败',

  /* ---------- 卡片 ---------- */
  'teams.used': '使用 {n} 场',
  'teams.hide': '收起回放',
  'teams.show': '回放 {n} 场',
  'teams.repeat': '同一阵容重复使用',
  'teams.once': '仅出场一次',
  'usage.colPokemon': '宝可梦',
  'usage.colRate': '使用率（按出场场次 / {n} 场）',
  'usage.colTeams': '队伍数',
  'usage.rowGames': '{g}/{n} 场 · {pct}',
  'usage.rowTeams': '{t}/{n} 队',

  /* ---------- 弹窗：粘贴链接 ---------- */
  'picker.createTitle': '粘贴链接',
  'picker.createSub': '不用上传文件：粘贴回放链接即可，玩家名可留空；同名清单会自动合并，重复链接直接跳过。',
  'picker.playerLabel': '玩家名（可选）',
  'picker.playerHint': '输入后按回车添加一个名字，点 ✕ 删除；留空则按回放里出现次数最多的玩家统计，之后也能在工具条上改。',
  'picker.linkLabel': '回放链接',
  'picker.fromFile': '从文件读取',
  'picker.linkPlaceholder': '每行一条链接，可带阶段标题行：\nMastermind\nhttps://replay.pokemonshowdown.com/smogtours-gen5ou-995198\nhttps://replay.pokemonshowdown.com/gen5ou-2702166062-...',
  'picker.summaryParsed': '解析到 {n} 条链接',
  'picker.summaryGroups': '{n} 个分组',
  'picker.createBtn': '创建 / 合并（{n} 场）',

  /* ---------- 弹窗：从侦察站取链接 ---------- */
  'app.scoutNew': '从 fulllifegames.com 获取链接',
  'app.scoutShort': '获取链接',
  'scout.createTitle': '从 fulllifegames.com 获取链接',
  'scout.createSub': '按玩家 + 分级 + 时间，从 ReplayScouter 接口取回放链接；之后照常逐条抓日志',
  'scout.playerLabel': '玩家名',
  'scout.playerHint': '输入账号名后按回车添加，点 ✕ 删除；接口按账号名逐个查，再合并去重。',
  'scout.tierLabel': '分级',
  'scout.tierHint': '输入分级 id（如 gen5ou）后按回车，可加多个；不确定就看回放链接里的那段。',
  'scout.fromLabel': '开始日期',
  'scout.toLabel': '结束日期',
  'scout.limitLabel': '最多',
  'scout.limitN': '{n} 条',
  'scout.limitAll': '全部',
  'scout.quick30': '近 30 天',
  'scout.quick90': '近 90 天',
  'scout.quickAll': '不限时间',
  'scout.fetch': '获取链接',
  'scout.fetching': '查询中…',
  'scout.ready': '获取到 {n} 条 · 用时 {ms}s',
  'scout.truncated': '共 {total} 条，本次只取最近 {kept} 条；想全要就把时间范围拆开分几次获取。',
  'scout.previewMore': '另有 {n} 条',
  'scout.empty': '这个条件下没查到回放，检查一下分级 id 与玩家名。',
  'scout.badRequest': '参数不正确：{msg}',
  'scout.timeout': '查询超时，稍后重试或把时间范围缩小一点。',
  'scout.failed': '查询失败：{msg}',
  'scout.needPlayer': '先填玩家名。',
  'scout.needTier': '先填分级 id。',
  'scout.badRange': '开始日期晚于结束日期。',
  'scout.createBtn': '创建 / 合并（{n} 场）',
  'scout.note': '链接来自 fulllifegames.com 的 ReplayScouter 公共接口，只返回链接、不返回日志。',

  /* ---------- 弹窗：指定玩家 ---------- */
  'players.title': '指定玩家名',
  'players.sub': '按回车逐个添加，用来把一个人的多个小号合并统计',
  'players.label': '玩家名',
  'players.hint': '按回车添加一个名字，点 ✕ 删除。匹配不分大小写、忽略空格和非 ASCII 字符（全角字母会先转半角）。',
  'players.hintFallback': '留空时先用清单名「{list}」去匹配，还匹配不到才自动取出现最多的人。',
  'players.candidates': '清单里出现过的人（点一下加入）',
  'players.summary': '保存后按 {n} 个名字匹配',
  'players.summaryNone': '（改为按清单名 / 自动识别）',
  'players.clear': '清空',
  'players.save': '保存',

  /* ---------- 首页：历史查询 ---------- */
  'hist.title': '历史查询',
  'hist.sub': '移除清单不会删掉回放缓存，随时可以恢复或清掉',
  'hist.removedAt': '移除于 {date}',
  'hist.restore': '恢复',
  'hist.clear': '清除缓存',
  'hist.clearAll': '全部清除',
  'hist.cachedFoot': '浏览器里还留着 {n} 场回放的缓存',
  'hist.onlyCache': '没有历史清单，但浏览器里还留着 {n} 场回放的缓存',
  'hist.confirmClear': '清除「{name}」的回放缓存？仍被其它清单使用的回放会保留。',
  'hist.toastCleared': '已清除「{name}」的缓存',
  'hist.toastRestored': '已恢复「{name}」',
  'hist.confirmClearAll': '清除全部缓存？已抓取的回放、计算结果与历史记录都会删除，已保存的清单需要重新抓取。',
  'hist.toastAllCleared': '缓存已全部清除',

  /* ---------- 通用 ---------- */
  'pager.prev': '上一页',
  'pager.next': '下一页',
  'common.close': '关闭',
  'common.cancel': '取消',
  'common.listSep': '、',
  'common.ungrouped': '未分组',
  'common.games': '{n} 场',
  'common.teams': '{n} 支',
  'common.pages': '{pages} 页',
  'common.species': '{n} 种',

  /* ---------- 导出图片（canvas 内文字 + 文件名） ---------- */
  'render.gamesTitle': '对局一览 · 第 {page} 页（共 {n} 场）',
  'render.gamesSub': '每场取该玩家一方队伍预览的 6 只；右上角「Txx」为按 6 只阵容去重后的队伍编号，编号相同即同一支队伍',
  'render.teamsTitle': '队伍一览 · 第 {page} 页（共 {n} 支）',
  'render.teamsSub': '按 6 只阵容去重（不计性别/等级）；同一阵容重复出场只算一支队伍，出场场次在卡片右上角',
  'render.teamsUsed': '使用 {n} 场',
  'render.usageTitle': '宝可梦使用率 · {n} 场对局',
  'render.usageSub': '使用率 = 该宝可梦出现的对局数 ÷ 总对局数 {n}（同一队伍重复出场，每场都计入）',
  'render.usageTeamsCol': '队伍数',
  'render.usageValue': '{g}/{n} 场 · {pct}',
  'render.usageTeams': '{t}/{n} 队',
  'render.exportFailed': '导出图片失败',
  'render.fileGames': '{player}_对局_p{page}.png',
  'render.fileTeams': '{player}_队伍_p{page}.png',
  'render.fileUsage': '{player}_使用率.png',

  /* ---------- 页脚 ---------- */
  'foot.title': 'AI 使用声明',
  'foot.body':
    '本项目的代码、文档与界面文案在 AI 编程助手（WorkBuddy）辅助下完成，功能设计与结果经人工核验；数据取自第三方公开接口，请自行判断是否适用于你的用途。'
}

export type MessageKey = keyof typeof zh
