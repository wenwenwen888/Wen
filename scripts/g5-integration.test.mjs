import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readingPanels,readingPanel} from '../src/utils/readingPanels.js'
import {readWorkspace,writeWorkspace} from '../src/utils/rootWorkspace.js'
import {exportBackup,parseBackup} from '../src/utils/workspaceBackup.js'
import {rootReport,clueLines} from '../src/utils/rootReport.js'
import {sampleAncestors} from '../src/utils/readingSelection.js'

const clues={region:'清远',keyword:'',poem:'',founder:'',origin:'',destination:'',notes:'口述待核'}
test('所有对读视图可保存并从同一版备份恢复',()=>{
  const items=readingPanels.map(([panel,title],i)=>({
    id:String(i),title,saved:123,questions:[],snapshot:{clues,selectedIds:sampleAncestors,tab:'read',panel},
  }))
  let raw=null
  const storage={getItem:()=>raw,setItem:(_,value)=>{raw=value}}
  writeWorkspace(readWorkspace(storage),items,storage)
  assert.deepEqual(parseBackup(exportBackup(readWorkspace(storage).items)),items)
  assert.equal(readingPanel('unknown'),undefined)
  assert.throws(()=>exportBackup([{...items[0],snapshot:{...items[0].snapshot,panel:'unknown'}}]))
})

test('合胜与花街巷报告分列共同上游、迁徙年代与亲属核查状态',()=>{
  const read=file=>JSON.parse(readFileSync('data/'+file+'.json','utf8'))
  const all=['qingyuan/qingcheng','shaoguan/shaoguan'].flatMap(f=>read('villages/guangdong/'+f))
  const selected=sampleAncestors.map(id=>({...all.find(v=>v.id===id),_detailLoaded:true}))
  const report=rootReport(selected,clues,'https://example.org','2026',read('people/people'),all)
  const section=prefix=>report.find(s=>s.title.startsWith(prefix)).lines.join('\n')
  assert.deepEqual(report[1].lines,clueLines(clues))
  assert.match(section('共同祖源地图'),/井头寮村 → 合胜村/)
  assert.match(section('共同祖源地图'),/不能证明同宗/)
  assert.match(section('迁徙时间轴'),/顺治.*乾隆/)
  assert.match(section('共同祖先线索'),/待核.*口述/)
})
