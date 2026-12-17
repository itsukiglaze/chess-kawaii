import { build } from 'esbuild'
import { existsSync } from 'node:fs'
import { readFile, writeFile, mkdir, rm, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { basename, resolve } from 'node:path'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const read = p => readFile(p, 'utf8')
const telegram = process.argv.includes('--telegram')
const web = process.argv.includes('--web') || telegram
const outdir = telegram ? 'sites/chess-kawaii/dist' : web ? 'dist' : 'tmp/build'
const webp = {
  name: 'webp',
  setup(builder) {
    builder.onResolve({filter:/\.png$/}, async ({path, resolveDir}) => {
      const src = resolve(resolveDir, path)
      const name = basename(path, '.png') + '.webp'
      const prebuilt = resolve('assets/webp', name)
      if (existsSync(prebuilt)) {
        if (!existsSync(src)) return {path:prebuilt}
        const [srcStat, webpStat] = await Promise.all([stat(src), stat(prebuilt)])
        if (webpStat.mtimeMs >= srcStat.mtimeMs) return {path:prebuilt}
      }
      const dest = resolve('tmp/webp', name)
      await mkdir('tmp/webp', {recursive:true})
      try {
        await promisify(execFile)('ffmpeg', ['-hide_banner','-loglevel','error','-y',
          '-i',src,'-c:v','libwebp','-q:v','90','-threads','1',dest])
        return {path:dest}
      } catch (err) {
        if (err.code === 'ENOENT') return {path: existsSync(prebuilt) ? prebuilt : src}
        throw err
      }
    })
  }
}
const { outputFiles } = await build({
  entryPoints: [web ? 'src/miniapp.js' : 'src/app.js', 'src/style.css'],
  bundle: true, write: false, outdir, plugins: web ? [webp] : [],
  format: 'iife', target: 'es2022', minify: true, charset: 'utf8',
  loader: { '': 'text', '.txt': 'text', '.wasm': web ? 'file' : 'binary',
    '.woff2': 'dataurl', '.png': web ? 'file' : 'dataurl', '.webp': 'file' },
})
const bundled = ext => outputFiles.find(f => f.path.endsWith(ext)).text
let html = (await read('src/page.html'))
  .replace('/*styles*/', () => bundled('.css'))
  .replace('/*bundle*/', () => bundled('.js').replace(/<\/script/gi, '<\\/script'))
if (web) {
  await rm(outdir, {recursive:true, force:true})
  await mkdir(outdir,{recursive:true})
  for (const file of outputFiles) {
    if (/\.(wasm|webp|png)$/.test(file.path)) await writeFile(file.path,file.contents)
  }
  // Keep normal browser visits independent of Telegram's connection and SDK.
  html = html.replace('</head>', `<meta name="referrer" content="no-referrer">
<script>
if (/(?:^#|&)tgWebApp(?:Data|Version|Platform)=/.test(location.hash)) {
  const sdk = document.createElement('script')
  sdk.src = 'https://telegram.org/js/telegram-web-app.js?65'
  sdk.id = 'telegram-sdk'
  document.head.append(sdk)
}
</script></head>`)
}
const target = web ? outdir+'/index.html' : 'index.html'
await writeFile(target, html)
console.log(target+' · ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB')
