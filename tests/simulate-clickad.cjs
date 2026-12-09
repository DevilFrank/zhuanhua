'use strict'

// Offline replay of successful CLICKAD calls on a fixed four-slot SDK fixture.
// node tests/simulate-clickad.cjs [sampleCount] [upwardIncreaseRatio]
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { run, config, element, tracks } = require('./all-refactored.test.cjs')

async function buildFixture(upwardIncreaseRatio = 0) {
  if (!Number.isFinite(upwardIncreaseRatio) || upwardIncreaseRatio < 0) {
    throw new RangeError('upwardIncreaseRatio must be a finite non-negative number')
  }
  const filename = path.join(__dirname, '..', 'all-refactored.js')
  const source = { path: filename, text: fs.readFileSync(filename, 'utf8') }
  const elements = [900, 100, 1300, 500].map(top => element('mock-ad-' + top, '.ad', { top }))
  const slots = []
  for (const [index, slot] of elements.entries()) {
    // Capture the actual dotrack and jsResult pair for each virtual slot.
    const trace = await run(source, {
      action: 'clickad', elements, random: (index + 0.5) / elements.length,
      config: config({ CLICKAD: { selector: '.ad', slide: true, pageFinish: false } }),
    })
    assert.deepEqual(trace.errors, [])
    assert.equal(tracks(trace)[0][1].selectedElementId, slot.id)
    slots.push({ top: slot.rect.top, calls: trace.calls })
  }
  slots.sort((a, b) => b.top - a.top)
  let weight = 100
  let total = 0
  for (const [index, slot] of slots.entries()) {
    if (index > 0) {
      const increment = Math.floor(weight * upwardIncreaseRatio)
      // Compare ratios to avoid rounding e.g. 100 * 0.14 up to 15.
      weight += increment + (increment / weight < upwardIncreaseRatio ? 1 : 0)
    }
    total += weight
    if (!Number.isSafeInteger(total)) throw new RangeError('weights exceed safe integer precision')
    slot.end = total
  }
  return (random = Math.random) => {
    const ticket = Math.floor(random() * total) + 1
    return { synthetic: true, calls: slots.find(slot => ticket <= slot.end).calls }
  }
}

async function main() {
  const count = Number(process.argv[2] ?? 1)
  if (!Number.isSafeInteger(count) || count < 1) throw new RangeError('sampleCount must be a positive integer')
  const sample = await buildFixture(Number(process.argv[3] ?? 0))
  for (let i = 0; i < count; i++) console.log(JSON.stringify(sample()))
}

module.exports = { buildFixture }
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1 })
