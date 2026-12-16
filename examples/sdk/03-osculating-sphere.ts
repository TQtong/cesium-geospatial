import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 在黄色椭球上移动指针，观察半径为 9.5 个场景单位的青色密切球及红色法线。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '03-osculating-sphere')
  if (!scenario) throw new Error('SDK 缺少 03-osculating-sphere 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '同时填充椭球和密切球'

export function adjust(controller: CaseController): void {
  // 这个开关同时控制两个几何体，便于查看相切处的轮廓。
  controller.setControl('coreWireframe', false)
}
