import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 围绕东经 90°、北纬 40° 的地表目标移动相机，保持朝向和俯仰角不变。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '01-point-of-view')
  if (!scenario) throw new Error('SDK 缺少 01-point-of-view 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '把视距缩短到 300 千米'

export function adjust(controller: CaseController): void {
  // povDistance 接受千米，场景配置里的 camera.distance 则使用米。
  controller.setControl('povDistance', 300)
}
