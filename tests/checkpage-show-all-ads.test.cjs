'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const { run, config, element, tracks, callResults } = require('./all-refactored.test.cjs')

const sourcePath = process.argv[2] || 'all-refactored.js'
const source = { path: sourcePath, text: fs.readFileSync(sourcePath, 'utf8') }
const ads = [
  element('second-in-page', '.ad', { top: 1300 }),
  element('first-in-page', '.ad', { top: 900 }),
]
const check = overrides => config({ CLICKAD: { selector: '.ad', slide: false, isShowAllAd: 'true', ...overrides } })
const resultTime = result => result.callTimes[result.calls.findIndex(call => call[0] === 'jsResult')]

async function main() {
  const enabled = await run(source, { action: 'checkpage', config: check(), elements: ads })
  assert.deepEqual(enabled.errors, [])
  assert.equal(enabled.syncResultCount, 0)
  assert.deepEqual(enabled.calls.map(call => call[0]), ['dotrack', 'jsResult'])
  assert.equal(enabled.callTimes[0], 100000, 'tracking happens before the ad tour')
  assert.deepEqual(tracks(enabled)[0][1].actions.find(action => action.action === 'clickad').elementIds, ['second-in-page', 'first-in-page'])
  assert.deepEqual(enabled.scrolls, [1030, 630], 'ads are shown in DOM order, even when their page positions differ')
  assert.ok(enabled.scrollTimes[1] - enabled.scrollTimes[0] >= 2000, 'the first ad stays visible for two seconds after its scroll settles')
  assert.ok(resultTime(enabled) - enabled.scrollTimes[1] >= 2000, 'jsResult waits for the final two-second display')
  assert.equal(callResults(enabled).length, 1)
  assert.equal(callResults(enabled)[0][2], 'clickad')

  const visible = await run(source, { action: 'checkpage', config: check({ isShowAllAd: true }), elements: [element('visible', '.ad'), element('lower', '.ad', { top: 900 })] })
  assert.deepEqual(visible.scrolls, [630], 'an already visible ad does not cause an unnecessary scroll')
  assert.ok(visible.scrollTimes[0] >= 102000, 'visible ads also remain on screen for two seconds')
  assert.ok(resultTime(visible) - visible.scrollTimes[0] >= 2000)

  for (const value of [false, 'false', undefined]) {
    const unchanged = await run(source, { action: 'checkpage', config: check({ isShowAllAd: value }), elements: ads })
    assert.equal(unchanged.syncResultCount, 1, `isShowAllAd=${value} preserves synchronous result`)
    assert.deepEqual(unchanged.scrolls, [])
  }

  const empty = await run(source, { action: 'checkpage', config: check(), elements: [] })
  assert.equal(empty.syncResultCount, 1)
  assert.deepEqual(empty.scrolls, [])

  const json = await run(source, { action: 'checkpage', json: true, config: check(), elements: [element('lower', '.ad', { top: 900 })] })
  assert.equal(json.syncResultCount, 0)
  assert.deepEqual(JSON.parse(callResults(json)[0][1]).value, 'clickad')
  assert.ok(resultTime(json) - json.scrollTimes[0] >= 2000)

  console.log('checkpage show-all-ad timing, order, default behavior, and JSON result checks passed')
}

main().catch(error => { console.error(error.stack); process.exitCode = 1 })
