/**
 * b012ad06 packages/clouds/src/CloudLayers.ts::packIntervalHeights.
 * Only `this[i]` and Three Vector3 parameter types are adapted to the carrier.
 */
interface Entry {
  value: number
  flag: 0 | 1
}

interface IntervalVector {
  x: number
  y: number
  z: number
}

const entriesScratch: Entry[] = Array.from(
  { length: 8 },
  () => ({ value: 0, flag: 0 })
)
const intervalsScratch = Array.from(
  { length: 3 },
  () => ({ min: 0, max: 0 })
)

function compareEntries(a: Entry, b: Entry): number {
  return a.value !== b.value ? a.value - b.value : a.flag - b.flag
}

export function packSourceCloudIntervalHeights(
  layers: readonly { altitude: number; height: number }[],
  minIntervals: IntervalVector,
  maxIntervals: IntervalVector
): void {
  for (let i = 0; i < 4; ++i) {
    const layer = layers[i]
    let entry = entriesScratch[i]
    entry.value = layer.altitude
    entry.flag = 0
    entry = entriesScratch[i + 4]
    entry.value = layer.altitude + layer.height
    entry.flag = 1
  }
  entriesScratch.sort(compareEntries)

  let intervalIndex = 0
  let balance = 0
  for (let entryIndex = 0; entryIndex < entriesScratch.length; ++entryIndex) {
    const { value, flag } = entriesScratch[entryIndex]
    if (balance === 0 && entryIndex > 0) {
      const interval = intervalsScratch[intervalIndex++]
      interval.min = entriesScratch[entryIndex - 1].value
      interval.max = value
    }
    balance += flag === 0 ? 1 : -1
  }
  for (; intervalIndex < 3; ++intervalIndex) {
    const interval = intervalsScratch[intervalIndex]
    interval.min = 0
    interval.max = 0
  }

  let interval = intervalsScratch[0]
  minIntervals.x = interval.min
  maxIntervals.x = interval.max
  interval = intervalsScratch[1]
  minIntervals.y = interval.min
  maxIntervals.y = interval.max
  interval = intervalsScratch[2]
  minIntervals.z = interval.min
  maxIntervals.z = interval.max
}
