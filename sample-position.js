'use strict'

/**
 * 按从上到下的顺序给位置编号，1 为最上方，count 为最下方。
 * upwardIncreaseRatio 为向上递增比例（0.2 表示 20%），baseWeight 为最下方的权重。
 * 返回抽中的位置编号；count 为 0 时返回 null。
 */
function samplePosition(count, upwardIncreaseRatio = 0, baseWeight = 100) {
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('count 必须是非负安全整数')
  if (!Number.isFinite(upwardIncreaseRatio) || upwardIncreaseRatio < 0) {
    throw new RangeError('upwardIncreaseRatio 必须是非负有限数')
  }
  if (!Number.isSafeInteger(baseWeight) || baseWeight < 1) throw new RangeError('baseWeight 必须是正安全整数')
  if (count === 0) return null
  if (upwardIncreaseRatio === 0) return 1 + Math.floor(Math.random() * count)

  const cumulativeWeights = []
  let weight = baseWeight
  let total = 0
  for (let rank = count; rank >= 1; rank--) {
    total += weight
    if (!Number.isSafeInteger(total)) throw new RangeError('累计权重超出安全整数范围')
    cumulativeWeights.push(total)
    if (rank > 1) {
      // 用比值确认是否需要进一，避免 100 × 0.14 的浮点误差把增量算成 15。
      const increase = Math.floor(weight * upwardIncreaseRatio)
      weight += increase + (increase / weight < upwardIncreaseRatio ? 1 : 0)
    }
  }

  const ticket = 1 + Math.floor(Math.random() * total)
  const indexFromBottom = cumulativeWeights.findIndex(end => ticket <= end)
  return count - indexFromBottom
}

if (typeof module !== 'undefined' && module.exports) module.exports = samplePosition
