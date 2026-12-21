import { networkInterfaces } from 'node:os'
import { preview } from 'vite'

// Only serve production assets. Never load the development editor's write API.
const hlsMimePlugin = {
  name: 'wen-hls-mime',
  configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      const url = (req.url || '').split('?')[0]
      if (url.endsWith('.m3u8')) {
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8')
      } else if (url.endsWith('.ts') && url.startsWith('/film/')) {
        res.setHeader('Content-Type', 'video/mp2t')
      }
      next()
    })
  },
}

const addresses = Object.entries(networkInterfaces())
  .filter(([name]) => !/VMware|vEthernet|VirtualBox/i.test(name))
  .flatMap(([, rows]) => rows)
  .filter(n => n.family === 'IPv4' && !n.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(n.address))
  .map(n => n.address)
const lan = addresses.includes('192.168.2.56') ? '192.168.2.56' : addresses[0]
const port = Number(process.env.WEN_PORT || 5189)
const servers = []
try {
  for (const host of ['127.0.0.1', lan].filter(Boolean)) {
    const server = await preview({
      configFile: false,
      publicDir: false,
      plugins: [hlsMimePlugin],
      preview: { host, port, strictPort: true, cors: false, open: false },
    })
    servers.push(server)
    console.log((host === lan ? '手机' : '电脑') + '  http://' + host + ':' + port + '/')
  }
  if (!lan) console.warn('未找到局域网地址，仅本机可访问。')
} catch (error) {
  for (const server of servers) server.httpServer.close()
  throw error
}
