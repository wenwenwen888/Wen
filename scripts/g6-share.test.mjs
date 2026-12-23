import test from 'node:test'
import assert from 'node:assert/strict'
import QRCode from 'qrcode'
import {readingPanels} from '../src/utils/readingPanels.js'
import {publicRootLink} from '../src/utils/rootShare.js'

const base='https://user:secret@www.wenxing.wiki/roots?workspace=1&poem=家谱&notes=secret#secret'
const ids=['gd-qy-qc-lt-hs','gd-qy-qc-lt-hjx']
test('所有公开视图与二维码只保留村档顺序和栏目',()=>{
  for(const view of [...readingPanels.map(([key])=>key),'report']){
    const share=publicRootLink(base,ids,view)
    const url=new URL(share.url)
    assert.equal(url.pathname,'/roots')
    assert.equal(share.preview,false)
    assert.equal(url.searchParams.get('tab'),view==='report'?'report':'read')
    assert.equal(url.searchParams.get('view'),['records','report'].includes(view)?null:view)
    assert.deepEqual(url.searchParams.get('ids').split(','),ids)
    assert.doesNotMatch(JSON.stringify(share),/家谱|workspace|notes|poem|secret|user|#/)
    assert.ok(QRCode.create(share.url).modules.size>0)
  }
})
test('预览地址保留端口，未知视图降级为村档对读',()=>{
  assert.deepEqual(publicRootLink('http://127.0.0.1:53672',ids,'secret'),{
    title:'中华温氏村落志 · 村档对读',preview:true,url:'http://127.0.0.1:53672/roots?tab=read&ids='+ids.join('%2C'),
  })
})
test('无效地址和错误选择无法生成分享链接',()=>{
  for (const selection of [[],['a','b','c','d'],['a','a'],['x&note=abc'],['a,b'],[null]])
    assert.equal(publicRootLink(base,selection,'records'),null)
  for (const address of ['file:///tmp','bad','javascript:alert(1)'])
    assert.equal(publicRootLink(address,ids,'records'),null)
})
