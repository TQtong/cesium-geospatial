import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 观察天空环境贴图对环面纽结的照明，贴图的六个面共用同一时刻。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '17-sky-environment-map')
  if (!scenario) throw new Error('SDK 缺少 17-sky-environment-map 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '查看黄昏时的环境光'

export function adjust(controller: CaseController): void {
  // 将 UTC 从 09:00 调到 16:30，观察天空和环面纽结的明暗同步变化。
  controller.applyCelestialDate(new Date('2026-01-01T16:30:00Z'))
}
