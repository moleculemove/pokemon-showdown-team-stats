#!/usr/bin/env node
/**
 * 重截 README 的三张界面图（外加侦察弹窗），按语言各出一套。
 *
 * 原理：用真实回放数据把 app/index.html 跑起来，等抓取完成后逐页截图。
 * 需要：Node 22+（全局 fetch / WebSocket）、本机安装 Edge 或 Chrome、能访问 replay.pokemonshowdown.com。
 *
 *   npm run shots                     # 用 scripts/shot-list.txt，输出到 docs/
 *   SHOT_LIST=my.txt SHOT_OUT=/tmp/o npm run shots
 *   SHOT_ONLY=en-scout npm run shots   # 只补某一步：zh-views / zh-scout / en-views / en-scout
 *
 * 产出：docs/screenshot-{games,teams,usage,scout}.png（中文）与同名的 .en.png（英文）。
 * 玩家名在界面上是可选的，但脚本仍显式填 SHOT_PLAYER：它同时是清单名，
 * 写死了截图里的玩家与清单标题才稳定；留空则清单叫「未命名清单」、统计走自动识别。
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchEdge, sleep } from './lib/cdp.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const APP = path.join(ROOT, 'app/index.html')
const LIST_FILE = path.resolve(ROOT, process.env.SHOT_LIST || 'scripts/shot-list.txt')
const OUT = path.resolve(ROOT, process.env.SHOT_OUT || 'docs')
const PLAYER = process.env.SHOT_PLAYER || 'ABR'
const TIER = process.env.SHOT_TIER || 'gen3ou'
const WIDTH = Number(process.env.SHOT_WIDTH || 1280)
const HEIGHT = Number(process.env.SHOT_HEIGHT || 800)
const DSF = Number(process.env.SHOT_DSF || 1.17)

// 只重截某一步：SHOT_ONLY=zh-views,zh-scout,en-views,en-scout（默认全截）。
// 某张图失败时不必整轮重跑——建清单与抓取总要做，只是跳过后面的截图。
const ONLY = (process.env.SHOT_ONLY || 'all').split(',').map((s) => s.trim()).filter(Boolean)
const wantShot = (k) => ONLY.includes('all') || ONLY.includes(k)

const html = fs.readFileSync(APP)
const list = fs.readFileSync(LIST_FILE, 'utf8').trim()
const want = list.split('\n').filter((l) => /^https?:\/\//.test(l.trim())).length
console.log(`清单 ${path.relative(ROOT, LIST_FILE)}：${want} 条链接`)

const server = http.createServer((_req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  res.end(html)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const PAGE = `http://127.0.0.1:${server.address().port}/index.html`

const page = await launchEdge({ url: PAGE, width: WIDTH, height: HEIGHT, dsf: DSF })
const ev = page.evaluate

const clickText = (text) =>
  ev(`(()=>{
    const b=[...document.querySelectorAll('button')].find(x=>x.textContent.replace(/\\s+/g,' ').trim().startsWith(${JSON.stringify(text)}));
    if(!b) return 'not-found';
    b.click(); return 'ok';
  })()`)

/** 往 TagInput 里追加一个标签：填值 + 触发 input + 回车提交 */
const fillTag = (value) =>
  ev(`(()=>{
    const el=document.querySelector('.modal .tags input');
    if(!el) return 'no-input';
    const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    set.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true}));
    return 'ok';
  })()`)

const shotTab = async (index, file) => {
  await ev(`document.querySelectorAll('.tabs button.tab')[${index}].click(); 1`)
  await sleep(500)
  await ev('window.scrollTo(0,0); 1')
  await sleep(250)
  await page.shoot(path.join(OUT, file))
  console.log('  ✓', file)
}

const clickInModal = (text) =>
  ev(`(()=>{
    const b=[...document.querySelectorAll('.modal button')].find(x=>x.textContent.replace(/\\s+/g,' ').trim().startsWith(${JSON.stringify(text)}));
    if(!b) return 'not-found';
    b.click(); return 'ok';
  })()`)

const setLang = async (code) => {
  await ev(`(()=>{
    const s=document.querySelector('.lang select');
    const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;
    set.call(s, ${JSON.stringify(code)});
    s.dispatchEvent(new Event('change',{bubbles:true}));
    return document.documentElement.lang;
  })()`)
  await sleep(700)
}

const shootScout = async (buttonText, fetchText, doneText, file) => {
  if ((await clickText(buttonText)) !== 'ok') throw new Error(`找不到按钮：${buttonText}`)
  await page.waitFor("!!document.querySelector('.modal .tags input')", '侦察弹窗')
  await fillTag(PLAYER)
  await sleep(300)
  // 第二个标签输入是分级
  await ev(`(()=>{
    const el=document.querySelectorAll('.modal .tags input')[1];
    const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    set.call(el, ${JSON.stringify(TIER)});
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true}));
    return 'ok';
  })()`)
  await sleep(300)
  // 分级联想面板会在截图里盖住日期行。收起方式：先失焦，再在弹窗里发一次
  // pointerdown（组件靠「点外部」关列表，单靠 blur 不收）。别用 Esc——Modal
  // 全局监听 Esc，会直接把弹窗关掉，之后就永远等不到结果。
  await ev(`(()=>{const m=document.querySelector('.modal');
    document.querySelectorAll('.modal .tags input')[1].blur();
    m.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); return 1})()`)
  await sleep(250)
  await clickInModal(fetchText)
  await page.waitFor(`document.body.textContent.includes(${JSON.stringify(doneText)})`, '侦察结果', 300000)
  await sleep(600)
  const box = await ev(`(()=>{const m=document.querySelector('.modal');const r=m.getBoundingClientRect();
    return {x:r.x, y:r.y+window.scrollY, width:r.width, height:r.height}})()`)
  await page.shoot(path.join(OUT, file), box)
  console.log('  ✓', file, `${Math.round(box.width)}x${Math.round(box.height)}`)
  await clickInModal('取消')
  await sleep(400)
}

// ---------- 建清单 ----------
await ev(`localStorage.setItem('showdown-team-stats:locale','zh'); 1`)
await page.go(PAGE)
await page.waitFor("!!document.querySelector('.topbar')", '顶栏渲染')

// 侦察截图不需要清单：只截弹窗时跳过建清单与抓取，重试一次才几十秒。
if (wantShot('zh-views') || wantShot('en-views')) {
  await clickText('粘贴链接')
  await page.waitFor("!!document.querySelector('.modal textarea')", '新建弹窗')
  await ev(`(()=>{
    const t=document.querySelector('.modal textarea');
    const set=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;
    set.call(t, ${JSON.stringify(list)});
    t.dispatchEvent(new Event('input',{bubbles:true}));
    return 1;
  })()`)
  await page.waitFor(`document.body.textContent.includes('解析到 ${want} 条链接')`, '解析预览')
  await fillTag(PLAYER)
  await sleep(300)

  const submit = await ev(`(()=>{const b=document.querySelector('.modal button.primary');return {text:b.textContent.trim(),disabled:b.disabled}})()`)
  if (submit.disabled) throw new Error(`提交按钮不可用（${submit.text}）：玩家名没填进去？`)
  await clickText('创建 / 合并（')

  console.log(`抓取 ${want} 场回放…`)
  // 完成信号：统计行出现「28/28」这种同分子分母。只看「抓取剩余」按钮消失不行——
  // 清单刚建好、链接还没进 store 时按钮本来就不在，会立刻通过，截到抓取中的空页面。
  await page.waitFor(
    `new RegExp('(^|[^0-9])${want}\\s*\\/\\s*${want}([^0-9]|$)').test(document.body.textContent)
     && !document.querySelector('.progress')`,
    '全部缓存',
    300000,
  )
}

// ---------- 中文 ----------
if (wantShot('zh-views')) {
  await sleep(800)
  await shotTab(0, 'screenshot-games.png')
  await shotTab(1, 'screenshot-teams.png')
  await shotTab(2, 'screenshot-usage.png')
}
if (wantShot('zh-scout')) {
  await shootScout('从 fulllifegames.com 获取链接', '获取链接', '获取到', 'screenshot-scout.png')
}

// ---------- English ----------
if (wantShot('en-views') || wantShot('en-scout')) {
  await setLang('en')
}
if (wantShot('en-views')) {
  await shotTab(0, 'screenshot-games.en.png')
  await shotTab(1, 'screenshot-teams.en.png')
  await shotTab(2, 'screenshot-usage.en.png')
}
if (wantShot('en-scout')) {
  await shootScout('Get links from fulllifegames.com', 'Get links', 'links in', 'screenshot-scout.en.png')
}

await page.close()
server.close()
console.log(`完成 → ${path.relative(ROOT, OUT) || '.'}`)
process.exit(0)
