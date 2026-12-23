import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chapter,migrationStories,storyNotes,storyEmpty} from '../src/utils/migrationStory.js'
import {sampleAncestors,sampleRoute} from '../src/utils/readingSelection.js'

const all = ['qingyuan/qingcheng','shaoguan/shaoguan'].flatMap(f=>
  JSON.parse(readFileSync('data/villages/guangdong/'+f+'.json','utf8')))
const select=ids=>ids.map(id=>all.find(v=>v.id===id))

test('定公围至合胜村分两段阅读，异说保留原文并列，反向整理不重复计证',()=>{
  const selected=select(sampleRoute)
  const [story]=migrationStories(all,selected)
  assert.match(story.title,/定公围 → 井头寮村 → 合胜村/)
  assert.equal(story.path.length,2)
  const first=chapter(story.path[0])
  assert.match(first.lines.join(''),/顺治.*乾隆/)
  assert.match(first.caution,/不择定/)
  assert.equal(chapter(story.path[1]).lines.length,1)
  assert.match(storyNotes(all,selected).join(''),/井头寮村《分迁》/)
})

test('共同上游的两条分迁分别成篇，不串联为一支',()=>{
  const routes=migrationStories(all,select(sampleAncestors))
  assert.ok(routes.some(s=>s.title==='井头寮村 → 合胜村'))
  assert.ok(routes.some(s=>s.title==='井头寮村 → 花街巷村'))
  assert.ok(!routes.some(s=>/合胜村 → 花街巷村|花街巷村 → 合胜村/.test(s.title)))
})

test('无路径不按同名推断，缺年不借邻段补写',()=>{
  const a={id:'a',name:'同村',migrations:{to:[{place:'同村'}]}}
  const b={id:'b',name:'同村'}
  assert.deepEqual(storyNotes([a,b],[a,b]),[storyEmpty])
  a.migrations.to[0].villageId='b'
  const [story]=migrationStories([a,b],[a,b])
  assert.match(chapter(story.path[0]).lines[0],/没有注明年代/)
  assert.deepEqual(storyNotes([],[]),[])
})

test('单村多条分迁可逐一选择，报告摘录有限并提示未列出数量',()=>{
  const villages=Array.from({length:5},(_,i)=>({name:'村'+i,id:String(i)}))
  villages[0].migrations={to:villages.slice(1).map(v=>({place:v.name,villageId:v.id}))}
  assert.equal(migrationStories(villages,[villages[0]]).length,4)
  assert.match(storyNotes(villages,[villages[0]]).at(-1),/另有 1 条/)
})
