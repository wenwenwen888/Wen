import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { crossRoutes, routeNotes, routeTitle } from '../src/utils/crossRoutes.js'

const make = (id,from=[],to=[])=>({id,name:id,migrations:{from,to}})
const ref = villageId=>({villageId,place:villageId})

test('从迁入、迁出两端还原方向，排除衍生记录，合并双端记录但保留各自出处',()=>{
  const a=make('甲',[],[{...ref('乙'),findingItem:'分迁'}])
  const b=make('乙',[{...ref('甲'),findingItem:'迁入'}],[ref('丙')])
  const c=make('丙',[{...ref('乙'),derived:true}])
  const all=[a,b,c]
  const [group]=crossRoutes(all,[c,a])
  assert.deepEqual(group.paths.map(routeTitle),['甲 → 乙 → 丙'])
  assert.deepEqual(group.paths[0][0].records.map(r=>r.ref.findingItem),['分迁','迁入'])
  assert.equal(group.paths[0][1].records.length,1)
  assert.deepEqual(crossRoutes(all,[c])[0].paths.map(routeTitle),['乙 → 丙','甲 → 乙 → 丙'])
})

test('拒绝按同名、反向衍生、失效 ID 或共享上游擅自拼接',()=>{
  const a=make('甲',[ref('丙')],[{place:'乙'},ref('丁')])
  const b=make('乙',[ref('丙'),{...ref('甲'),derived:true}])
  const c=make('丙')
  const all=[a,b,c]
  const groups=crossRoutes(all,all)
  assert.deepEqual(groups.map(g=>g.paths.length),[0,1,1])
  assert.match(routeNotes(all,[a,b])[1],/暂无相连路径/)
  assert.deepEqual(routeNotes(all,[]),[])
})

test('循环与自环不重复，双向分别给出最短路径',()=>{
  const a=make('甲',[],[ref('甲'),ref('乙'),ref('丙')])
  const b=make('乙',[],[ref('丙')])
  const c=make('丙',[],[ref('甲')])
  const all=[a,b,c]
  assert.deepEqual(crossRoutes(all,[a,c])[0].paths.map(routeTitle),['甲 → 丙','丙 → 甲'])
  assert.deepEqual(crossRoutes(all,[a])[1].paths.map(routeTitle),['甲 → 乙','甲 → 丙'])
})

test('真实村档追踪定公围、井头寮与合胜，详情覆盖轻索引，报告注明推断限制',()=>{
  const read = file=>JSON.parse(readFileSync(new URL('../data/villages/guangdong/'+file+'.json',import.meta.url),'utf8'))
  const all=[...read('shaoguan/shaoguan'),...read('qingyuan/qingcheng')]
  const selected=['gd-sg-xf-yt-dgw','gd-qy-qc-lt-hs'].map(id=>all.find(v=>v.id===id))
  const index=all.map(v=>({...v,migrations:selected.includes(v)?undefined:v.migrations}))
  const [caution,line,first,second]=routeNotes(index,selected)
  assert.match(caution,/不能据此确认/)
  assert.match(line,/定公围 → 井头寮村 → 合胜村/)
  assert.match(first,/定公围.*顺治.*乾隆.*异说/)
  assert.match(second,/井头寮村.*清末/)
  assert.equal(crossRoutes(index,selected)[0].paths[0][0].records.length,2)
})
