import fs from 'node:fs'
import { createHash } from 'node:crypto'

// Bind the app shell and its lazy chunks to the same production build.
const manifest = JSON.parse(fs.readFileSync('dist/data/manifest.json','utf8'))
const assets = fs.readdirSync('dist/assets').filter(file=>/\.(css|js)$/.test(file)).sort()
const core = ['/', '/favicon.png', '/favicon-64.png', '/images/wen-seal.png', '/data/manifest.json', manifest.indexUrl, manifest.lineageUrl, manifest.regionsUrl,
  ...assets.map(file=>'/assets/'+file)]
const worker = fs.readFileSync('public/sw.js','utf8')
const version = createHash('sha256').update(worker).update(JSON.stringify(core))
  .update(fs.readFileSync('dist/index.html')).digest('hex').slice(0,12)
fs.writeFileSync('dist/sw.js', worker.replace('__BUILD_ID__',version)
  .replace('/* APP_SHELL */',JSON.stringify(core).slice(1,-1)))
