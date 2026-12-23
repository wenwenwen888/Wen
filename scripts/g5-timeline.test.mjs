import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {migrationTimeline,timelineNotes} from '../src/utils/migrationTimeline.js'

const make = (id,from=[],to=[])=>({id,name:id,migrations:{from,to}})
const ref = (place,dynastyOrPeriod,extra={})=>({place,dynastyOrPeriod,...extra})
test('公元年份排序，朝代另列，缺年和修谱日期不强行落年',()=>{
  const a=make('甲',['清末','年代待核（1963年续修谱载）','明代','1949年','1931年','明末清初',undefined].map((d,i)=>ref('地'+i,d)))
  const rows=migrationTimeline([a],[a])
  assert.deepEqual(rows.map(r=>r.group),['按公元年份','按公元年份','明','清','跨期记载','年代未定','年代未定'])
  assert.deepEqual(rows.map(r=>r.year),[1931,1949,0,0,0,0,0])
  assert.ok(rows.every(r=>!r.linked))
  assert.deepEqual(timelineNotes([],[]),[])
})

test('多村重叠路径按段去重，保留原始异说，不跨同名地名连线',()=>{
  const a=make('甲',[],[ref('乙','顺治',{villageId:'乙'})])
  const b=make('乙',[ref('甲','乾隆',{villageId:'甲'})],[ref('丙','清末',{villageId:'丙'})])
  const c=make('丙',[ref('乙','清末',{villageId:'乙',derived:true}),ref('乙','清末')])
  const all=[a,b,c]
  const rows=migrationTimeline(all,all)
  assert.equal(rows.length,3)
  assert.equal(rows.filter(r=>r.path).length,2)
  assert.equal(rows.filter(r=>!r.linked).length,1)
  const disputed=rows.find(r=>r.pending)
  assert.equal(disputed.title,'甲 → 乙')
  assert.equal(disputed.records.length,2)
  assert.ok(rows.every(r=>r.records.every(m=>!m.ref.derived)))
  assert.equal(migrationTimeline(all,[a])[0].title,'乙 → 丙')
})

test('清远合胜与定公围经井头寮，异说、未关联分迁与原考证均保留',()=>{
  const read=file=>JSON.parse(readFileSync(new URL('../data/villages/guangdong/'+file+'.json',import.meta.url),'utf8'))
  const all=[...read('shaoguan/shaoguan'),...read('qingyuan/qingcheng')]
  const pair=['gd-sg-xf-yt-dgw','gd-qy-qc-lt-hs'].map(id=>all.find(v=>v.id===id))
  const rows=migrationTimeline(all,pair)
  const leg=rows.find(r=>r.title.endsWith('→ 井头寮村'))
  assert.ok(leg.path && leg.pending)
  assert.equal(leg.records.length,2)
  assert.equal(rows.find(r=>r.path && r.title.endsWith('→ 合胜村')).records[0].ref.findingItem,'分迁')
  assert.ok(rows.some(r=>!r.linked && r.title.includes('鸡乸石')))
  assert.match(timelineNotes(all,pair).join('\n'),/顺治.*乾隆/)
})

test('共同上游井头寮通往合胜与花街巷的两段原始记载各出现一次',()=>{
  const read=file=>JSON.parse(readFileSync(new URL('../data/villages/guangdong/'+file+'.json',import.meta.url),'utf8'))
  const all=[...read('shaoguan/shaoguan'),...read('qingyuan/qingcheng')]
  const pair=['hs','hjx'].map(id=>all.find(v=>v.id==='gd-qy-qc-lt-'+id))
  const linked=migrationTimeline(all,pair).filter(r=>r.path)
  for(const title of ['井头寮村 → 合胜村','井头寮村 → 花街巷村']) {
    const matches=linked.filter(r=>r.title===title)
    assert.equal(matches.length,1)
    assert.ok(matches[0].records.some(m=>m.owner.name==='井头寮村' && !m.ref.derived))
  }
  assert.equal(linked.filter(r=>r.title.endsWith('定公围 → 井头寮村')).length,1)
})
