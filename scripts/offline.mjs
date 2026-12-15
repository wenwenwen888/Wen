import './review.mjs'
import fs from 'node:fs'
const images=new Map()
const html=fs.readFileSync('docs/qingyuan-review.html','utf8').replace(/src="\.\.\/public(\/images\/ai\/villages\/[a-z0-9-]+\.(jpg|png))"/g,(_,path,type)=>{
  if(!images.has(path)){
    const bytes=fs.readFileSync('public'+path)
    images.set(path,{index:images.size,src:'data:image/'+(type==='jpg'?'jpeg':type)+';base64,'+bytes.toString('base64')})
  }
  return 'data-image="'+images.get(path).index+'"'
})
const data=JSON.stringify([...images.values()].map(item=>item.src))
const boot='<script>const photos='+data+';document.querySelectorAll("img[data-image]").forEach(img=>img.src=photos[img.dataset.image])</script>'
fs.writeFileSync('docs/qingyuan-offline.html',html.replace('</html>',boot+'</html>'))
