import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bookletData,imageLabel} from '../src/utils/villageBooklet.js'

const villages=JSON.parse(readFileSync('data/villages/guangdong/qingyuan/qingcheng.json','utf8'))
const get=id=>villages.find(v=>v.id==='gd-qy-qc-lt-'+id)
const sample=get('jtl')

test('实拍和文档优先，AI、地区参考图与地图均不作实拍',()=>{
  const photo=sample.images[0]
  assert.equal(imageLabel(photo),'实拍照片')
  assert.match(imageLabel({...photo,regionalFallback:true}),/参考图/)
  assert.match(imageLabel({...photo,kind:'location_map'}),/位置示意/)
  const ai={...photo,url:'/images/ai/test.webp'}
  assert.match(imageLabel(ai),/AI/)
  const doc={...photo,kind:'historical_doc',url:'/images/real/doc.jpg'}
  assert.deepEqual(bookletData({...sample,images:[ai,doc,photo]}).plates.map(p=>p.label),['实拍照片','史料原件'])
})

test('清远村档册区分宗祠与堂号、保留字辈、迁徙年代异说及出处编号',()=>{
  const b=bookletData(sample)
  assert.equal(bookletData(get('az')).hall.shrineName,'能钦温公祠')
  assert.match(b.hall.hallName,/太原堂/)
  assert.match(b.chars.join(''),/^大所道秉观能/)
  assert.match(b.routes[0].ref.dynastyOrPeriod,/顺治.*乾隆/)
  const cite=b.routes.find(r=>r.ref.findingItem==='分迁')
  assert.equal(b.findings[cite.no-1].item,'分迁')
  const ambiguous=bookletData({...sample,findings:[...sample.findings,sample.findings[cite.no-1]]})
  assert.equal(ambiguous.routes.find(r=>r.ref.findingItem==='分迁').no,null)
})

test('空白档案不补写起排世次、祠名及影像，保留反向整理标记',()=>{
  const b=bookletData({...sample,images:[],findings:[],lineage:{generationPoem:['观□能']},ancestralHall:{shrineName:'待考'},
    migrations:{from:[{derived:true,place:'甲村'}],to:[]}})
  assert.deepEqual(b.plates,[])
  assert.deepEqual(b.chars,['观','□','能'])
  assert.equal(b.start,null)
  assert.equal(b.hall.shrineName,'')
  assert.ok(b.routes[0].ref.derived)
})
