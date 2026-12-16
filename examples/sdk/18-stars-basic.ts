import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 通过固定星表中的 9096 颗恒星观察天球随时间的转动。自托管时需提供 atmosphere/stars.bin。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '18-stars-basic')
  if (!scenario) throw new Error('SDK 缺少 18-stars-basic 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '将星空切换到 UTC 07:00'

export function adjust(controller: CaseController): void {
  // 相机不动，观测时刻由 UTC 01:00 改为 07:00，可比较六小时内的星位变化。
  controller.applyCelestialDate(new Date('2026-08-31T07:00:00Z'))
}
