// 只读校对页。仅提供已登记档案的内容，不公开项目目录。
import fs from 'node:fs'
import {createServer} from 'node:http'
import './review.mjs'
import {networkInterfaces} from 'node:os'
import {relatives} from '../src/kinship.js'
import {coverage,hallMatches,relatedRecords} from '../src/coverage.js'
import {villages,graph,family} from './check.mjs'
import {normalizeText,poemIndex} from '../src/search.js'
const esc = s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const route=v=>'/villages/'+encodeURIComponent(v.id)
const name=v=>esc(v.name)
const status={verified:'原档标记已核',partial:'部分待核',clue:'待考线索'}
const section=(title,content)=>content?'<section><h2>'+title+'</h2>'+content+'</section>':''
const list=(rows,render)=>rows.map(render).join('')
const line=(title,body)=>'<article><b>'+esc(title)+'</b><div>'+esc(body)+'</div></article>'
const link=(url,label)=>'<a href="'+esc(url)+'">'+esc(label)+'</a>'
const byId=id=>villages.find(v=>v.id===id)
const nav='<header>'+link('/','中华温氏村落志')+link('/audit','验收')+link('/people','世系')+link('/lineage','迁徙与字辈')+'</header>'
function page(title,body){
return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · 温氏村落志</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:720px;background:#f6f4ed;color:#263b38;line-height:1.7;font-family:system-ui,sans-serif;overflow-wrap:anywhere}main{padding:20px 16px 56px}header{position:sticky;top:0;background:#143e38;padding:14px 18px;display:flex;justify-content:space-between}a{color:#146455;text-underline-offset:4px}header a{color:#fff;text-decoration:none}header a:first-child,h1,h2,.poem{font-family:serif}header a:first-child{font-weight:bold;letter-spacing:1px}small{color:#78552b}h1{font-size:1.65rem;line-height:1.35;margin:8px 0 16px}h2{font-size:1.18rem;margin:0 0 6px}section,.card{display:block;background:#fffdfa;border:1px solid #e2ded1;border-radius:12px;padding:16px;margin:12px 0}article+article{border-top:1px solid #ebe5d8;margin-top:12px;padding-top:12px}article div,.card div{font-size:.94rem;color:#445852}.card{text-decoration:none}.card b{font-size:1.08rem}.poem{font-size:1.28rem;letter-spacing:.15em;line-height:2}mark{background:#f6daa2}form{display:flex;gap:8px;margin:14px 0}input,button{border-radius:8px;font-size:16px;padding:12px;border:1px solid #b4c5b8}input{min-width:0;flex:1}button{background:#165449;color:white}nav{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px}
</style><body>${nav}<main><small>清远卷　/　资料校对版 · 只读</small><h1>${esc(title)}</h1>${body}</main></body></html>`
}
function poem(v,q){
 const p=v.lineage.generationPoem||[], pos=poemIndex(p,q)
 return p.length?'<div class="poem">'+list(p,(c,i)=>pos>=0&&i>=pos&&i<pos+q.length?'<mark>'+esc(c)+'</mark>':esc(c))+'</div>'+ (pos>=0?'<small>从派行第 '+(pos+1)+' 字开始，不能据此认定世次。</small>':''):''
}
function people(id) {
 const p=family.people.find(p=>p.id===id)
 if(!p)return page('人物世系','<nav>'+list(family.people,x=>link('/people/'+x.id,x.name))+'</nav>')
 return page(p.name,'<nav>'+link('/people','全部人物')+link(route(byId(p.villageId)),byId(p.villageId).name)+'</nav>'+
   section('同名祠堂 · 身份待核',list(villages.filter(v=>hallMatches(v,[p]).length),v=>link(route(v),v.name+' · '+v.ancestralHall.shrineName)))+
   section('人物档案',line(p.source+' · '+p.status,p.note))+
   section('亲属关系',list(relatives(family,id),r=>'<article>'+esc(p.name+'的'+r.role)+'　'+link('/people/'+r.person.id,r.person.name+' ›')+
    (Math.abs(r.gap)===3?'<div style="border-left:2px solid #b79b63;padding:0 14px;margin:10px 6px">'+
      list([p.name,...(r.gap>0?['下一代 · 名讳待考','下两代 · 名讳待考']:['上一代 · 名讳待考','上两代 · 名讳待考']),r.person.name],s=>'<div style="padding:5px 0">'+esc(s)+'</div>')+'</div>':'')+'<small>'+esc(r.source+' · '+r.status)+'</small></article>')))
}
function detail(v,q){
 const c=coverage(v)
 const refs=rows=>list(rows,x=>'<article>'+(x.villageId?link(route(byId(x.villageId)),x.place):esc(x.place))+'<div>'+esc(x.detail)+'</div></article>')
 return page(v.name,'<nav>'+link('/?q='+encodeURIComponent(q),'‹ 档案目录')+link('#poem','字辈')+link('#sources','来源')+'</nav>'+
 '<small>'+esc(v.district+' · '+v.town+' · '+(v.auditGroup||status[v.verificationStatus]))+'</small><p>'+esc(v.introduction.split(' 原档摘记')[0])+'</p>'+
 (c.score===null?'':section('材料覆盖 '+c.score+'% · '+c.complete.length+'/7 项',
   line('有线索待核',c.pending.join('、')||'无')+line('缺直接材料',c.missing.join('、')||'无')+link('/audit','查看评分口径及全部档案')))+
 section('人物世系',list(family.people.filter(p=>p.villageId===v.id),p=>'<article>'+link('/people/'+p.id,p.name+' ›')+'</article>'))+
 section('祠名关联 · 身份待核',list(hallMatches(v,family.people),p=>link('/people/'+p.id,p.name+' ›'))+
 list(relatedRecords(v,villages,family.people),x=>'<article>'+link(route(x),x.name+' · '+x.ancestralHall.shrineName)+'</article>'))+
 section('逐项考证',list(v.findings||[],x=>'<article><b>'+esc(x.item)+'</b> · '+esc(x.status)+'<div>'+esc(x.detail)+'</div><small>'+(x.url?.startsWith('https://')?link(x.url,x.source+' ↗'):esc(x.source))+'</small></article>'))+
 section('风貌示意',list(v.images.filter(img=>img.kind.startsWith('ai_')),img=>'<img loading="lazy" style="width:100%" src="'+esc(img.url)+'" alt="AI 示意图"><small>AI 生成 · 区域意象，非实拍</small>'))+
 section('宗祠与世系',line(v.ancestralHall.shrineName||'祠名待考',v.ancestralHall.description)+line('开基祖',v.lineage.founder)+line('支脉记录',v.lineage.branchName))+
 section('迁入线索',refs(v.migrations.from))+section('迁出线索',refs(v.migrations.to))+
 '<div id="poem" style="scroll-margin-top:72px"></div>'+section('字辈对照',poem(v,q)+esc(v.lineage.generationPoemNote))+
 section('实景、文献和地图',list(v.images.filter(img=>img.url.startsWith('/images/archive/')),img=>
   '<article><a href="'+esc(img.url)+'"><img style="width:100%" loading="lazy" alt="'+esc(img.caption)+'" src="'+esc(img.url)+'"></a>'+esc(img.caption)+'<div>'+esc([img.source,img.subject].filter(Boolean).join(' · '))+'</div></article>'))+
 section('村史',list(v.timeline,x=>line(x.period+' · '+x.title,x.detail)))+
 '<div id="sources" style="scroll-margin-top:72px"></div>'+section('资料来源',list(v.newsAndSources,s=>'<article><small>'+esc(s.grade+' · '+s.publisher)+'</small><br>'+(/^https?:\/\//.test(s.url)?link(s.url,s.title):esc(s.title))+'<div>'+esc(s.summary)+'</div></article>')))
}
function index(q,mode){
 const path=mode?'/lineage':'/'
 const rows=villages.filter(v=>!q||poemIndex(v.lineage.generationPoem,q)>=0||(!mode&&
 [v.name,v.auditGroup,...hallMatches(v,family.people).map(p=>p.name),...family.people.filter(p=>p.villageId===v.id).map(p=>p.name),...(v.aliases||[]),v.district,v.town,v.ancestralHall.shrineName,v.lineage.founder,...(v.findings||[]).map(x=>x.detail)].some(s=>normalizeText(s).includes(q))))
 const node=id=>graph.graphNodes.find(n=>n.id===id)
 const label=n=>n.villageId?link(route(byId(n.villageId)),n.name):esc(n.name)
 return page(mode?'迁徙与字辈':'清远温氏村落档案',
 '<form action="'+path+'"><input name="q" aria-label="搜索" placeholder="'+(mode?'输入连续字辈':'村名、祠名、先人或连续字辈')+'" value="'+esc(q)+'"><button>查询</button></form>'+
 '<nav>'+link(path,'全部')+list(mode?['秉觀能','必福景']:['井头寮','合胜','坳仔','花街巷'],s=>link(path+'?q='+encodeURIComponent(s),s))+'</nav>'+
 (mode&&!q?section('迁徙线索 · 方向待逐条核证',list([...graph.graphEdges].reverse(),e=>'<article>'+label(node(e.source))+' → '+label(node(e.target))+'<div>'+esc(e.label)+'</div></article>')):'')+
 '<small>'+rows.length+' 条档案 · 含片区及普查线索</small>'+
 list(rows,v=>'<a class="card" href="'+route(v)+'?q='+encodeURIComponent(q)+'"><b>'+name(v)+' ›</b><br><small>'+esc(v.district+' · '+(v.auditGroup||status[v.verificationStatus]))+'</small><div>'+esc(v.summary)+'</div>'+(q?poem(v,q):'')+'</a>'))
}
const port = Number(process.env.WEN_PORT || 5188)
const candidates=Object.entries(networkInterfaces()).filter(([name])=>!/VMware|vEthernet|VirtualBox/i.test(name)).flatMap(([,rows])=>rows)
const addresses=candidates.filter(n=>n.family==='IPv4' && !n.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(n.address)).map(n=>n.address)
const lan=process.argv[2] || (addresses.includes('192.168.2.56')?'192.168.2.56':addresses[0])
const servers=[]
for(const host of new Set(['127.0.0.1',lan].filter(Boolean))){
 const server=createServer((req,res)=>{
   res.setHeader('Content-Type','text/html; charset=utf-8')
   res.setHeader('Content-Security-Policy',"default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'")
   res.setHeader('Cache-Control','no-store')
   if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return}
   try {
     const url=new URL('http://localhost'+req.url), path=url.pathname
     const q=normalizeText((url.searchParams.get('q')||'').slice(0,80))
     if(/^\/images\/(archive|ai\/villages)\/[a-z0-9-]+\.(jpg|webp|png)$/.test(path) && villages.some(v=>v.images.some(img=>img.url===path))) {
       res.setHeader('Content-Type','image/'+path.split('.').pop().replace('jpg','jpeg'))
       res.setHeader('X-Content-Type-Options','nosniff')
       return res.end(fs.readFileSync('public'+path))
     }
     if(path==='/health') return res.end('wen-qingyuan-ready')
     if(path==='/audit'||path==='/qingyuan-review.html') {
       res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self'; base-uri 'none'")
       return res.end(fs.readFileSync('docs/qingyuan-review.html','utf8').replaceAll('../public/images/','/images/'))
     }
     if(path==='/people'||path.startsWith('/people/'))return res.end(people(path.split('/')[2]))
     if(['/','/villages','/lineage'].includes(path))return res.end(index(q,path==='/lineage'))
     const v=villages.find(x=>route(x)===path)
     if(v)return res.end(detail(v,q))
     res.writeHead(404).end('未找到档案')
   }catch{res.writeHead(400).end()}
 })
 const base='http://'+host+':'+port
 try {
   await new Promise((resolve,reject)=>server.once('error',reject).listen(port,host,resolve))
   servers.push(server)
   for(const path of ['/health','/','/audit']){
     const res=await fetch(base+path,{signal:AbortSignal.timeout(3500)})
     if(!res.ok || !(await res.text()).length) throw Error('HTTP '+res.status)
   }
   console.log((host==='127.0.0.1'?'电脑':'手机同一局域网')+'  '+base+'/  验收页 '+base+'/audit')
 } catch(error) {
   const running=error.code==='EADDRINUSE' && await fetch(base+'/health',{signal:AbortSignal.timeout(1500)}).then(r=>r.text()).then(t=>t==='wen-qingyuan-ready').catch(()=>false)
   if(running){console.log('已有服务运行 '+base+'/'); continue}
   console.error(base, error.code==='EADDRINUSE'?'端口已被其他应用占用':error.message)
   for (const s of servers) s.close()
   process.exitCode=1
   break
 }
}
if(!lan)console.warn('未找到可用的局域网地址，目前仅支持电脑本机访问。')
if(servers.length && !process.exitCode)console.log('保持此窗口打开，按 Ctrl+C 停止。')
