import test from 'node:test'
import assert from 'node:assert/strict'
import { describeRootMatch, rankRoots } from '../src/utils/smartRoots.js'
import { coverage, topics } from '../src/coverage.js'

const base = {id:'a',name:'甲村',lineage:{generationPoem:['甲乙丙'],generationPoemNote:'口述待核'},
  migrations:{from:[{place:'宁都',ancestor:'温甲',derived:true}]}}
const describe = (v,q)=>describeRootMatch(rankRoots([v],[],q)[0])

test('材料状态在轻索引与完整村档一致，忽略过期的覆盖缓存',()=>{
  const full = {...base,_detailLoaded:true,_cov:null,findings:[
    {item:'字辈',detail:'谱页',status:'待核'},
    {item:'迁徙',detail:'迁入',status:'已核文献',source:'县志',url:'https://example.org'},
  ]}
  const cov = coverage(full)
  const mask = list => list.reduce((n,t)=>n|(1<<topics.indexOf(t)),0)
  const index = {...base,_cov:[cov.score,mask(cov.complete),mask(cov.pending)]}
  const q = {region:'甲村 宁都',poem:'甲乙'}
  const result = describe(full,q)
  assert.deepEqual(result,describe(index,q))
  assert.deepEqual(result.materials.map(m=>m.status),['未收录考证','有据','待核'])
  assert.match(result.checks.join(''),/反向整理/)
  assert.match(result.checks.join(''),/口述/)
  assert.equal(describe({...base,_cov:null},{poem:'甲'}).materials[0].status,'未评估')
})

test('单字、局部连续、简介分别提示下一步，线索本身不补足考证',()=>{
  const v = {...base,summary:'温乙',lineage:{generationPoem:['甲乙丙']}}
  assert.match(describe(v,{poem:'乙'}).checks[0],/仅一字/)
  assert.match(describe(v,{poem:'乙丙丁'}).checks[0],/仅部分/)
  const summary = describe(v,{keyword:'温乙'})
  assert.deepEqual(summary.materials,[])
  assert.match(summary.checks[0],/简介/)
})

test('匹配反向迁徙人物提示回查原村，有直接命中时避免误报',()=>{
  assert.match(describe(base,{keyword:'温甲'}).checks[0],/反向整理/)
  const v = {...base,migrations:{...base.migrations,to:[{ancestor:'温甲'}]}}
  assert.doesNotMatch(describe(v,{keyword:'温甲'}).checks[0],/反向整理/)
  assert.doesNotMatch(describe(base,{region:'宁都 北京',poem:'甲乙'}).checks.join(''),/反向整理/)
})
