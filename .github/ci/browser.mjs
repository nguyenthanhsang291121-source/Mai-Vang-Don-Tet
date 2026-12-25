import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const three = createRequire(import.meta.url).resolve('three/build/three.min.js')
const html = fileURLToPath(new URL('../../index.html', import.meta.url))
const site = 'http://localhost/Mai-Vang-Don-Tet/'
await mkdir('screenshots', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio']
})

async function checkPage(name, width, height, mobile) {
  const page = await browser.newPage({
    viewport: { width, height }, isMobile: mobile, hasTouch: mobile, locale: 'vi-VN'
  })
  page.setDefaultTimeout(30_000)
  const errors = []
  page.on('pageerror', error => {
    console.error(error)
    errors.push(error.message)
  })
  // Dùng đúng bản Three.js r128 của trang. CI không phụ thuộc mạng CDN hoặc Google Fonts.
  await page.route('**/*', route => {
    const url = route.request().url()
    if (url === site + '?manual') return route.fulfill({ path: html, contentType: 'text/html; charset=utf-8' })
    if (url === 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js') {
      return route.fulfill({ path: three, contentType: 'application/javascript' })
    }
    if (url.startsWith('https://fonts.googleapis.com/')) {
      return route.fulfill({ body: '', contentType: 'text/css' })
    }
    errors.push('Tài nguyên chưa được kiểm tra: ' + url)
    return route.abort()
  })
  await page.addInitScript(() => localStorage.setItem('mai27.music', 'false'))
  // ?manual là chế độ kiểm thử sẵn có của trang, cho phép vẽ từng khung hình.
  await page.goto(site + '?manual')
  assert.deepEqual(errors, [])
  assert(await page.evaluate(() => {
    window.__tet.step()
    return window.__tet.App.renderer.info.render.calls > 0
  }), 'WebGL chưa vẽ cảnh 3D')
  const press = selector => mobile ? page.tap(selector) : page.click(selector)
  await press('#b-enter')
  await page.locator('#splash').waitFor({ state: 'hidden' })
  await page.locator('body.entered').waitFor({ state: 'visible' })
  await page.evaluate(() => window.__tet.step(30))
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    'Trang bị tràn theo chiều ngang')
  await page.screenshot({ path: `screenshots/${name}.png` })
  await press('#b-help')
  await page.locator('#help').waitFor({ state: 'visible' })
  await page.keyboard.press('Escape')
  await page.locator('#help').waitFor({ state: 'hidden' })
  for (const night of [true, false]) {
    await press('#b-night')
    assert.equal(await page.getAttribute('#b-night', 'aria-pressed'), String(night))
    assert.equal(await page.isVisible('#b-fw'), night)
  }
  assert.deepEqual(errors, [])
  await page.close()
  console.log(`${name} (${width}×${height}) đạt: WebGL, vào vườn, bố cục, hướng dẫn, ngày/đêm.`)
}

try {
  await checkPage('desktop', 1280, 720, false)
  await checkPage('mobile', 390, 844, true)
} finally {
  await browser.close()
}
