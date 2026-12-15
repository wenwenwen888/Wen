import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'

export function storePhoto(root,bytes) {
  if (!bytes.length || bytes.length > 8*1024*1024) throw Error('单图应在 8 MB 以内')
  const header = bytes.subarray(0,12).toString('hex')
  let ext
  if (header.startsWith('ffd8ff') && bytes.subarray(-2).toString('hex')==='ffd9') ext='jpg'
  if (header.startsWith('89504e470d0a1a0a') && bytes.subarray(-8).toString('hex')==='49454e44ae426082') ext='png'
  if (header.startsWith('52494646') && header.endsWith('57454250') && bytes.readUInt32LE(4)+8===bytes.length) ext='webp'
  if (!ext) throw Error('仅支持 JPEG、PNG 和 WebP 图片')
  const file = createHash('sha256').update(bytes).digest('hex')+'.'+ext
  const directory = path.join(root,'images','archive')
  fs.mkdirSync(directory,{recursive:true})
  const target = path.join(directory,file)
  if (!fs.existsSync(target)) fs.writeFileSync(target,bytes,{flag:'wx'})
  return '/images/archive/'+file
}
