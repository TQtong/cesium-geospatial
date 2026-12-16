import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 在固定经纬度观察物理天空中太阳、月亮和地平线的位置关系。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '16-sky-basic')
  if (!scenario) throw new Error('SDK 缺少 16-sky-basic 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '将观测点升到 25 千米'

export function adjust(controller: CaseController): void {
  // locationHeight 使用米。将目标从 2000 米移到 25000 米，相机会随目标移动。
  controller.setControl('locationHeight', 25000)
}
