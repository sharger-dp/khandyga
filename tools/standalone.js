// The production build is one JS entry, one stylesheet and no external assets.
import { readFileSync, writeFileSync } from 'node:fs'
const read = (path) => readFileSync(path, 'utf8')
const doc = read('dist/index.html')
const script = /<script [^>]*src="([^"]+)"><\/script>/,
  style = /<link rel="stylesheet" [^>]*href="([^"]+)">/
const bundle = read('dist/' + doc.match(script)[1].replace(/^\//, ''))
const css = read('dist/' + doc.match(style)[1].replace(/^\//, ''))
const standalone = doc
  .replace(
    script,
    () => '<script type="module">' + bundle.replace(/<\/script/gi, '<\\/script') + '</script>',
  )
  .replace(style, () => '<style>' + css + '</style>')
const license = read('NOTICE.txt') + '\n' + read('THREE-LICENSE.txt')
if (/(?:src|href)="\/?assets\//.test(standalone)) throw Error('Missing inline resource')
writeFileSync(process.argv[2] || 'dist/Khandyga.html', standalone + '\n<!--\n' + license + '\n-->')
console.log('Standalone document', standalone.length, 'characters')
