import {villages,family} from './check.mjs'
import {coverage,topics,hallMatches,relatedRecords} from '../src/coverage.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const groups=[...new Set(villages.map(v=>v.auditGroup))]
const districts=[...new Set(villages.map(v=>v.district))]
const added=['qc-lt-af','qc-zx-ct','yd-sk-jy','yd-dh-gm'].map(id=>'gd-qy-'+id)
const priority=['gd-qy-qc-lt-hs','gd-qy-qc-lt-jtl',...added,'gd-qy-ys-qg-tc']
const rank=v=>priority.includes(v.id)?priority.indexOf(v.id):99
const rows=[...villages].sort((a,b)=>rank(a)-rank(b)||a.district.localeCompare(b.district,'zh'))
const findings=rows.flatMap(v=>v.findings)
for (const v of rows) {
 assert(v.images.length && v.findings.length && v.auditGroup,v.name)
 for(const f of v.findings){
   assert(f.item&&f.source&&f.status&&f.detail,v.name)
   if(f.status.includes('已核原文'))assert(/^https?:\/\//.test(f.url||''),v.name)
   if(f.url)assert(v.newsAndSources.some(s=>s.url===f.url),v.name)
 }
}
const linked=findings.filter(f=>f.url)
console.log('考证项',findings.length,'有链接',linked.length,'来源地址',new Set(linked.map(f=>f.url.split('#')[0])).size)
console.log(groups.map(g=>[g,rows.filter(v=>v.auditGroup===g).length]))
const opts=(arr,key)=>arr.map(k=>'<option value="'+esc(k)+'">'+esc(k)+' · '+rows.filter(v=>v[key]===k).length+'</option>').join('')
function card(v){
 const a=added.includes(v.id)
 const c=coverage(v), gaps=[...c.pending,...c.missing]
 const people=family.people.filter(p=>p.villageId===v.id)
 const matches=hallMatches(v,family.people)
 const related=relatedRecords(v,rows,family.people)
 const hall=v.ancestralHall.shrineName
 return `<details id="${esc(v.id)}" data-d="${esc(v.district)}" data-g="${esc(v.auditGroup)}" data-new="${a}" data-gaps="${gaps.join('|')}">
 <summary><div class="meta">${a?'<em>新增</em> ':''}${esc(v.district)}　/　${esc(v.town)}　 ·　${esc(v.auditGroup)}</div>
 <h2>${esc(v.name)}</h2><div>${esc(v.summary)}</div>
 <div class="meter">${c.score===null?'不参与村档评分':'材料覆盖 '+c.score+'%　'+c.complete.length+'/7 项有据　'+c.pending.length+' 项待核　'+c.missing.length+' 项待补'}</div></summary>
 <div class="body">
 ${c.score===null?'':[['已有依据',c.complete],['有线索待核',c.pending],['缺直接材料',c.missing]].map(([label,list])=>list.length?'<p><b>'+label+'</b>　'+list.join('、')+'</p>':'').join('')}
 ${hall?'<p>祠堂或活动场所　'+esc(hall)+'</p>':''}
 ${people.map(p=>'<p>人物　'+esc(p.name)+' · '+esc(p.note)+'</p>').join('')}
 ${matches.map(p=>'<p>同名提示　'+esc(p.name)+'与祠名有相同用字，身份待核。</p>').join('')}
 ${related.map(x=>'<a href="#'+esc(x.id)+'">关联村档 · '+esc(x.name)+' ↗</a>').join('')}
 </div>
 <div class="body"><img loading="lazy" src="../public${esc(v.images[0].url)}" alt="${esc(v.images[0].caption)}"><small>${!v.images[0].kind.startsWith('ai_') ? esc(v.images[0].caption + ' · ' + v.images[0].source) : 'AI 风貌示意 · 非现场照片，不作考证依据'}</small>
 ${v.findings.map(f=>`<article><b>${esc(f.item)}</b>　<small>${esc(f.status)}</small><p>${esc(f.detail)}</p>
 ${/^https?:\/\//.test(f.url||'')?`<a target="_blank" rel="noreferrer" href="${esc(f.url)}">${esc(f.source)} ↗</a>`:`<small>${esc(f.source)}</small>`}</article>`).join('')}</div></details>`
}
fs.writeFileSync('docs/qingyuan-review.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>清远卷 · 温氏村落资料验收</title><style>
*{box-sizing:border-box}body{max-width:960px;margin:auto;padding:22px 15px 65px;font:16px/1.7 system-ui;color:#203c35;background:#f6f4eb}
header{background:#123f37;color:#fffaf0;padding:clamp(18px,4vw,40px);border-radius:15px}header small{color:#f2d497}
h1,h2{font-family:serif;margin:.2em 0;line-height:1.4}h1{font-size:clamp(25px,5vw,42px)}h2{font-size:21px}
p{margin:6px 0}aside{padding:14px 6px}form{position:sticky;top:0;background:#f6f4eb;z-index:1;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:9px 0}
select,input,button{font:inherit;font-size:15px;min-width:0;width:100%;padding:9px;color:#164339;background:white;border:1px solid #cbd2c6;border-radius:8px}
button{cursor:pointer;background:#174e43;color:white}details{background:#fffef9;border-radius:12px;margin:12px 0;border:1px solid #e0dfd4;scroll-margin-top:130px}
summary{cursor:pointer;padding:17px;display:block}summary:before{content:'展开 ＋';float:right;font-size:13px;color:#1a6651}details[open] summary:before{content:'收起 −'}
small,.meta{font-size:13px;color:#815a28}em{font-style:normal;background:#91482f;color:white;padding:2px 5px;border-radius:4px}
.body{padding:0 17px 17px}img{width:100%;max-height:340px;object-fit:cover;border-radius:9px}article{border-top:1px solid #e2dfd3;margin-top:14px;padding-top:14px}a{color:#096251}
@media(min-width:700px){form{grid-template-columns:1fr 1fr 2fr 1fr}}@media print{form{display:none}}
.meter{margin-top:10px;color:#176455;font-size:14px;font-weight:600}
form{grid-template-columns:repeat(2,minmax(0,1fr))}#query{grid-column:1/-1}
@media(min-width:740px){form{grid-template-columns:repeat(4,minmax(0,1fr))}}
details{scroll-margin-top:180px}
</style><header><small>中华温氏村落志　/　2026.12.15</small><h1>清远卷 · 资料验收</h1>
<p>${districts.length} 个县市区　·　${rows.length} 条档案　·　${added.length} 条上轮新增</p>
<p>本轮核到温姓居住原文的四条村档为合胜、水湖塱、安丰和村头。连州、连山、连南仅保留调查入口。</p></header>
<aside><b>本轮查证进度</b><p>鸡乸石与井头寮的历史地名关系（待考证）。合胜的祠名有出处，井头寮与坳仔祠名暂按口述收录。</p>
<p>可搜索竹园、泥拖巷、山塘或“查阅线索”。县志目录和普查方案只用于定位资料，不作为温姓村落凭证。</p>
<small>“已核原文”只覆盖本条记载。待核项是补证清单，不计作独立证据。地名、文物和普查入口不计为温姓聚居村。点击卡片可查看逐项来源。</small></aside>
<p>材料覆盖按七项等权计算。原文有据或有出处的实拍、原件计分，目录、口述、AI 配图不计分。分数只衡量资料覆盖，不代表史实可信度。</p>
<form><select aria-label="区县" id="dist"><option value="">全部区县</option>${opts(districts,'district')}</select>
<select aria-label="核实范围" id="group"><option value="">全部范围</option>${opts(groups,'auditGroup')}<option value="new">上轮新增</option></select>
<select id="gap" aria-label="待核或待补"><option value="">全部缺项</option>${topics.map(t=>'<option>'+t+'</option>').join('')}</select>
<button type="reset">重置筛选</button><input type="search" id="query" placeholder="村名、祠名、人物或出处"></form>
<div id="count" role="status"></div>${rows.map(card).join('')}
<script>
const form=document.querySelector('form'),[d,g,gap,,q]=form.elements;
function filter(){
let n=0;
for(const row of document.querySelectorAll('details')){
row.hidden=!!((gap.value&&!row.dataset.gaps.split('|').includes(gap.value))||(d.value&&row.dataset.d!==d.value)||(g.value==='new'?row.dataset.new!=='true':g.value&&row.dataset.g!==g.value)||!row.textContent.includes(q.value.trim().replaceAll('习','習')));
if(!row.hidden)n++}
document.getElementById('count').textContent='当前 '+n+' 条档案'}
form.oninput=filter;form.onreset=()=>setTimeout(filter);form.onsubmit=e=>e.preventDefault();filter()
document.querySelectorAll('a[href^="#"]').forEach(a=>a.onclick=()=>{form.reset();filter();document.getElementById(a.hash.slice(1)).open=true})
</script></html>`)
