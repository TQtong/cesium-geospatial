import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 以每秒 5000 秒的模拟速度观察北纬 67° 的昼夜光照，按 24 小时循环。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '15-atmosphere-vanilla')
  if (!scenario) throw new Error('SDK 缺少 15-atmosphere-vanilla 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '将日照固定在 UTC 零点'

export function adjust(controller: CaseController): void {
  // 指定 UTC 时刻会暂停天体时间动画。调用 restoreSource() 可恢复循环。
  controller.applyCelestialDate(new Date('2000-06-01T00:00:00Z'))
}
