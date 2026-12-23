import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {commonOrigins,originNotes,originLegs} from '../src/utils/commonOrigins.js'
import {mapLayout} from '../src/utils/routeMap.js'

const village=(id,...destinations)=>({id,name:id,migrations:{to:destinations.map(villageId=>({villageId}))}})
test('三村分别标明共同与仅两村可达的上游，共用路段只出现一次',()=>{
  const a=village('甲'),b=village('乙'),c=village('丙')
  const all=[a,b,c,village('丁','甲','乙'),village('戊','丁','丙')]
  const groups=commonOrigins(all,[a,b,c])
  assert.deepEqual(groups.map(g=>[g.origin.id,g.paths.length]),[['戊',3],['丁',2]])
  assert.equal(originLegs(groups[0].paths).length,4)
  assert.match(originNotes(all,[a,b,c]).join(''),/关联 2\/3/)
  assert.deepEqual(originNotes(all,[a]),[])
})
test('排除同名无引用、反向整理及循环指回的记录',()=>{
  const a=village('甲','丁'),b=village('乙')
  const d=village('丁','甲','乙')
  const e=village('戊','甲','乙')
  e.migrations.to[1].derived=true
  b.migrations.from=[{place:'戊'}]
  assert.deepEqual(commonOrigins([a,b,d],[a,b]),[])
  assert.deepEqual(commonOrigins([a,b,e],[a,b]),[])
  assert.deepEqual(commonOrigins([a,b,d,e],[a,a]),[])
})
test('合胜和花街巷均从井头寮分出，不绘制两终点之间的连线',()=>{
  const all=JSON.parse(readFileSync(new URL('../data/villages/guangdong/qingyuan/qingcheng.json',import.meta.url),'utf8'))
  const pair=['hs','hjx'].map(id=>all.find(v=>v.id==='gd-qy-qc-lt-'+id))
  const [group]=commonOrigins(all,pair)
  assert.equal(group.origin.name,'井头寮村')
  const map=mapLayout([group.origin,...pair],[[0,1],[0,2]])
  assert.equal(map.legs[0].from,map.legs[1].from)
  assert.equal(map.legs[1].to,map.points[2])
  assert.match(originNotes(all,pair).join(''),/不能证明同宗/)
})
