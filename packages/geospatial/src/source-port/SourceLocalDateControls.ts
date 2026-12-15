/**
 * useLocalDateControls.tsx / springOptions.ts, three-geospatial b012ad06 (MIT).
 * The original two Motion springs and frame expression; only React/Fiber
 * ownership is replaced by React and the current Cesium Scene's preRender event.
 */
import type { Scene } from 'cesium'
import { springValue } from 'motion-dom'

export interface SourceLocalDateValues {
  dayOfYear: number
  timeOfDay: number
  speed: number
  animated: boolean
}

export function getSourceLocalDate(
  year: number,
  longitude: number | undefined,
  dayOfYear: number,
  timeOfDay: number,
  localTimezoneOffset?: number
): number {
  const [epoch, offset] = longitude != null
    ? [Date.UTC(year, 0, 1), longitude / 15]
    : [localTimezoneOffset == null
        ? +new Date(year, 0, 1)
        : Date.UTC(year, 0, 1) - localTimezoneOffset * 3600000, 0]
  return epoch + (Math.floor(dayOfYear) * 24 + timeOfDay - offset) * 3600000
}

export class SourceLocalDateControls {
  private readonly springDayOfYear
  private readonly springTimeOfDay
  private values: SourceLocalDateValues
  private readonly offs: Array<() => void>
  private removeFrame?: () => void
  private scene?: Pick<Scene, 'preRender' | 'requestRender'>
  private destroyed = false
  private readonly year: number
  private longitude: number | undefined
  private readonly publish: (date: Date) => void
  private readonly localTimezoneOffset?: number

  constructor(
    year: number,
    longitude: number | undefined,
    values: SourceLocalDateValues,
    publish: (date: Date) => void,
    localTimezoneOffset?: number
  ) {
    this.year = year
    this.longitude = longitude
    this.publish = publish
    this.localTimezoneOffset = localTimezoneOffset
    this.values = { ...values }
    const springOptions = { mass: 1, damping: 20 }
    this.springDayOfYear = springValue(values.dayOfYear, springOptions)
    this.springTimeOfDay = springValue(values.timeOfDay, springOptions)
    this.setControls(values)
    this.publishDate()
    // Keep date publication and invalidation as separate source subscriptions.
    this.offs = [
      this.springDayOfYear.on('change', () => this.publishDate()),
      this.springTimeOfDay.on('change', () => this.publishDate()),
      this.springDayOfYear.on('change', () => this.scene?.requestRender()),
      this.springTimeOfDay.on('change', () => this.scene?.requestRender())
    ]
  }

  setScene(scene: Pick<Scene, 'preRender' | 'requestRender'> | undefined): void {
    const previous = this.scene
    this.removeFrame?.()
    this.removeFrame = undefined
    this.scene = this.destroyed ? undefined : scene
    this.removeFrame = this.scene?.preRender.addEventListener(() => this.updateFrame())
    if (previous != null && this.scene == null) {
      // A lost Scene must not advance the source springs while GPU owners rebuild.
      this.springDayOfYear.stop()
      this.springTimeOfDay.stop()
    } else if (previous == null && this.scene != null) {
      this.springDayOfYear.set(this.values.dayOfYear)
      if (!this.values.animated) this.springTimeOfDay.set(this.values.timeOfDay)
    }
  }

  setControls(values: SourceLocalDateValues): void {
    if (this.destroyed) return
    this.values = { ...values }
    // These assignments run on the source hook's control/state render too.
    this.springDayOfYear.set(values.dayOfYear)
    this.springTimeOfDay.set(values.timeOfDay)
  }

  setLongitude(longitude: number | undefined): void {
    if (this.destroyed) return
    this.longitude = longitude
    this.setControls(this.values)
    this.publishDate()
  }

  getTimeOfDay(): number {
    return this.springTimeOfDay.get()
  }

  private updateFrame(): void {
    if (!this.destroyed && this.values.animated) {
      this.springTimeOfDay.set((this.springTimeOfDay.get() + this.values.speed) % 24)
    }
  }

  private publishDate(): void {
    if (!this.destroyed) this.publish(new Date(getSourceLocalDate(
      this.year, this.longitude, this.springDayOfYear.get(),
      this.springTimeOfDay.get(), this.localTimezoneOffset
    )))
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.setScene(undefined)
    this.offs.forEach(off => off())
    this.springDayOfYear.destroy()
    this.springTimeOfDay.destroy()
  }
}
