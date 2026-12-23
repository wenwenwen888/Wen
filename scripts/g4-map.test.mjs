import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {mapLayout,mapStation} from '../src/utils/routeMap.js'
import {diagramPaths} from '../src/utils/routeGraph.js'

const village=(lng,lat,options={})=>({coordinates:{lng,lat,precision:'town',...options}})
test('空值、异常坐标及缺少中间站不得强行连线',()=>{
  for(const v of [{},village(0,0),village(113,NaN),village(113,23,{navigation:'invalid'})]) assert.equal(mapStation(v),null)
  assert.equal(mapLayout([{},{}]),null)
  const layout=mapLayout([village(112,25),{},village(117,26)])
  assert.deepEqual(layout.legs,[null,null])
  assert.equal(layout.points[1],null)
})
test('近邻只并标，重合不连线，保留不同参考精度',()=>{
  const v=village(114,25,{precision:'county'})
  const layout=mapLayout([v,v,village(114.001,25),village(119,29,{precision:'exact',navigation:'restricted'})])
  assert.equal(layout.legs[0],null)
  assert.deepEqual(layout.labels[0].numbers,[1,2,3])
  assert.ok(layout.points[2].x>layout.points[0].x)
  assert.ok(layout.points[3].y<layout.points[0].y)
  assert.match(layout.points[0].label,/区县/)
  assert.match(layout.points[3].label,/参考/)
})
test('定公围至合胜按原坐标投影，井头寮在两段间衔接，三个站均为镇街参考',()=>{
  const read=file=>JSON.parse(readFileSync(new URL('../data/villages/guangdong/'+file+'.json',import.meta.url),'utf8'))
  const all=[...read('shaoguan/shaoguan'),...read('qingyuan/qingcheng')]
  const pair=['gd-sg-xf-yt-dgw','gd-qy-qc-lt-hs'].map(id=>all.find(v=>v.id===id))
  const [{legs}]=diagramPaths(all,pair)
  const layout=mapLayout([legs[0].from,...legs.map(l=>l.to)])
  assert.equal(layout.legs[0].to,layout.legs[1].from)
  assert.match(legs[0].to.name,/井头寮/)
  assert.ok(layout.points.every(p=>p.x>0&&p.x<480&&p.y>0&&p.y<290&&p.label.includes('镇街')))
})
