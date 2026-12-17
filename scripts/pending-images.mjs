import fs from 'node:fs'

const root = 'data/villages/guangdong'
const files = fs.readdirSync(root, {recursive:true}).filter(file => file.endsWith('.json')).sort()
for (const file of files) {
  const rows = JSON.parse(fs.readFileSync(`${root}/${file}`, 'utf8'))
  for (const village of rows) {
    const image = village.images[0]
    if (!image?.regionalFallback) continue
    const subject = image.promptSubject || village.regionPath.join(' · ')
    const prompt = `地方志网站横幅，16:9，岭南纪实摄影风格的区域风貌想象图。${subject}。自然光，真实材质，克制的色彩，中远景，主体居中，保留可裁切边缘。不要文字、题匾、路牌、水印、拼贴或人物特写，不复原未经证实的历史建筑。`
    console.log(JSON.stringify({out:`${village.id}.jpg`, prompt}))
  }
}
