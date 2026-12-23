import test from 'node:test'
import assert from 'node:assert/strict'
import {coverage, evidenceStatus} from '../src/coverage.js'
import {bookletData} from '../src/utils/villageBooklet.js'
import {rootReport} from '../src/utils/rootReport.js'
import {publicRootLink} from '../src/utils/rootShare.js'
import {readFileSync} from 'node:fs'

const finding = detail=>({item:'温姓居住',detail,status:'已核原文',source:'地方志',url:'https://example.org/doc'})
const status = (...lines)=>evidenceStatus(coverage({findings:lines.map(finding)}))

test('地名、代表、房产与待核开基说法不单独算居住证据',()=>{
  for (const line of [
    '温氏大宗祠，具体开基始祖及字辈待核。','温屋村民小组已登记。','该村原居民代表为温甲。',
    '村民温甲宅基地使用权登记。','县域温氏聚居。','古温地，因温泉而得名，最早居于此处的氏族遂称温氏族。',
    '温氏在甲村开基，原书并未出现“乙村”二字。'
  ]) assert.notEqual(status(line),'verified',line)
})
test('保留明确姓氏组成、独立居住语句及其他已核材料',()=>{
  for(const detail of ['本村主要姓氏包含温姓。','本村温姓村民组织乡亲修桥。','本村温氏世居，具体开基年代待核。','古温地，因温泉而得名，最早居于此处的氏族遂称温氏族。温姓人氏居住的村庄。'])
    assert.equal(status(detail),'verified',detail)
  assert.equal(status('温屋村民小组已登记。','此村温氏世居。'),'verified')
})
test('真实村档的故事、公开链接和档案册使用同一批材料',()=>{
  const read=file=>JSON.parse(readFileSync('data/villages/guangdong/'+file+'.json','utf8'))
  const all=[...read('qingyuan/qingcheng'),...read('shaoguan/shaoguan')]
  const ids=['gd-sg-xf-yt-dgw','gd-qy-qc-lt-hs']
  const selected=ids.map(id=>({...all.find(v=>v.id===id),_detailLoaded:true}))
  const url=new URL(publicRootLink('https://example.org/roots?notes=private',ids,'story').url)
  assert.deepEqual([...url.searchParams.keys()].sort(),['ids','tab','view'])
  assert.equal(url.searchParams.get('view'),'story')
  const report=rootReport(selected,{poem:'',founder:'',origin:'',destination:'',notes:'private'},url.origin,'2026',undefined,all)
  const story=report.find(s=>s.title.startsWith('迁徙故事')).lines.join('')
  assert.match(story,/定公围 → 井头寮村 → 合胜村/)
  assert.match(story,/顺治.*乾隆/)
  assert.ok(!story.includes('private'))
  assert.deepEqual(bookletData(selected[0]).cov,coverage(selected[0]))
})
