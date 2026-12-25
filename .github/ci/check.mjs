import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Script } from 'node:vm'
import { parse } from 'parse5'

const source = await readFile(new URL('../../index.html', import.meta.url), 'utf8')
const errors = []
const document = parse(source, {
  onParseError: ({ startLine, code }) => errors.push(`Dòng ${startLine}: ${code}`)
})
assert.deepEqual(errors, [], 'Lỗi cú pháp HTML')

const ids = new Set()
let inlineScripts = 0
function check(node) {
  const attrs = Object.fromEntries((node.attrs ?? []).map(a => [a.name, a.value]))
  if (attrs.id) {
    assert(!ids.has(attrs.id), `Trùng id="${attrs.id}"`)
    ids.add(attrs.id)
  }
  if (node.tagName === 'script' && !attrs.src &&
      (!attrs.type || attrs.type === 'text/javascript')) {
    new Script(node.childNodes.map(child => child.value).join(''), {
      filename: 'index.html (script nội tuyến)'
    })
    inlineScripts++
  }
  for (const child of node.childNodes ?? []) check(child)
}
check(document)
assert(inlineScripts > 0, 'Thiếu mã JavaScript của trang')
for (const id of ['stage', 'b-enter', 'b-night', 'b-help', 'help']) {
  assert(ids.has(id), `Thiếu phần tử #${id}`)
}
console.log(`HTML hợp lệ, ${ids.size} ID riêng biệt, ${inlineScripts} script hợp lệ.`)
