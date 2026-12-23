import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {familyGraph} from '../src/utils/familyGraph.js'
import {familySheet,sheetSvg} from '../src/utils/familySheet.js'

const read = file=>JSON.parse(readFileSync(new URL('../data/'+file+'.json',import.meta.url),'utf8'))
const family=read('people/people')
const villages=read('villages/guangdong/qingyuan/qingcheng')
const selected=['hs','hjx'].map(s=>villages.find(v=>v.id==='gd-qy-qc-lt-'+s))

test('清远试读两村导出保留亲属来源、关系状态与世代缺口',()=>{
  const sheet=familySheet(familyGraph(family,selected.map(v=>v.id)),selected)
  const svg=sheetSvg(sheet)
  for (const term of ['合胜村','花街巷村','秉習公','观敬公','以霖公','中间两代未展开','井头寮宗亲口述','待核','stroke-dasharray','宗亲实拍与文献已核'])
    assert.ok(svg.includes(term),term)
  assert.match(sheetSvg(sheet,0),/width="2160" height="3520"/)
  assert.throws(()=>sheetSvg(sheet,sheet.parts.length))
})

test('完整图可分页，所有真实人物均保留，单页高度受限',()=>{
  const ids=[...new Set(family.people.map(p=>p.villageId))]
  const tree=familyGraph(family,ids)
  const sheet=familySheet(tree,[{id:ids[0],name:'样本'}])
  assert.ok(sheet.parts.length>1)
  const svg=sheetSvg(sheet)
  assert.equal(svg.match(/人物材料 /g)?.length,tree.count)
  for (let i=0;i<sheet.parts.length;i++) {
    const part=sheetSvg(sheet,i)
    assert.match(part,/viewBox="0 0 1080 1760"/)
    for (const [,y] of part.matchAll(/<text x="\d+" y="(\d+)"/g)) assert.ok(Number(y)<sheet.height)
  }
})

test('特殊字符只呈现为文本，保留长文和扩展汉字',()=>{
  const p={id:'1',villageId:'a',name:'温𠮷',source:'<script>&'+('甲'.repeat(200))+'末字',status:'待核'}
  const tree=familyGraph({people:[p],relations:[]},['a'])
  const svg=sheetSvg(familySheet(tree,[{id:'a',name:'甲村'}]))
  assert.ok(svg.includes('温𠮷') && svg.includes('末字'))
  assert.ok(svg.includes('&lt;script&gt;&amp;') && !svg.includes('<script>'))
})
