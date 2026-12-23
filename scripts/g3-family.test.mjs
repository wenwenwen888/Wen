import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { familyGraph,firmRelation } from '../src/utils/familyGraph.js'

const family = JSON.parse(readFileSync(new URL('../data/people/people.json',import.meta.url),'utf8'))

test('合胜、花街巷关联人物上溯至秉習公，口述曾孙仍是一条待核记录',()=>{
  const t=familyGraph(family,['gd-qy-qc-lt-hs','gd-qy-qc-lt-hjx'])
  assert.deepEqual(t.roots,['bingxi'])
  assert.equal(t.count,3)
  const edges=t.children.get('bingxi')
  const great=edges.find(r=>r.to==='yilin')
  assert.equal(great.kind,'greatGrandson')
  assert.equal(great.source,'井头寮宗亲口述')
  assert.equal(firmRelation(great.status),false)
  assert.equal(firmRelation(edges.find(r=>r.to==='guanjing').status),true)
})

test('上下代只按编号连接，兄弟独列，同名、旁支和未收录父亲不补入',()=>{
  const people=['a','b','c','d','e'].map(id=>({id,name:'同名',villageId:id}))
  const relations=[
    {from:'a',to:'b',kind:'fatherSon'},
    {from:'b',to:'c',kind:'fatherSon'},
    {from:'c',to:'d',kind:'brothers'},
    {from:'b',to:'e',kind:'fatherSon'},
    {from:'missing',to:'d',kind:'fatherSon'},
  ]
  const tree=familyGraph({people,relations},['c','d'])
  assert.equal(tree.brothers.length,1)
  assert.equal(tree.count,4)
  assert.deepEqual(tree.roots.sort(),['a','d'])
  assert.deepEqual(tree.children.get('b').map(r=>r.to),['c'])
  assert.equal(familyGraph(family,['unknown']).count,0)
  assert.equal(firmRelation('已核目录'),false)
  assert.equal(firmRelation('二手资料待核'),false)
})

test('实际人物库的所有关联村档均可从树顶逐一抵达，无环或重复节点',()=>{
  const ids=new Set(family.people.flatMap(p=>[p.villageId,p.relatedVillageId]).filter(Boolean))
  for(const id of ids) {
    const t=familyGraph(family,[id])
    const seen=new Set()
    const visit=person=>{
      assert.ok(!seen.has(person),person)
      seen.add(person)
      for(const edge of t.children.get(person)||[]) visit(edge.to)
    }
    t.roots.forEach(visit)
    assert.equal(seen.size,t.count)
    assert.ok(t.anchors.every(p=>seen.has(p.id)))
  }
})
