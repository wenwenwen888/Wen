import './review.mjs'
import fs from 'node:fs'

const html = fs.readFileSync('docs/qingyuan-review.html', 'utf8')
  .replaceAll('../public/images/', '/images/')
  .replace('<header>', '<header><a href="/">← 返回起源展厅</a><br>')
fs.writeFileSync('dist/qingyuan-review.html', html)
