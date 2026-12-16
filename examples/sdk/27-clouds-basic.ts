import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 在默认四层体积云中加入参照物，观察云层和几何体之间的遮挡。
 * 请确认 NVIDIA STBN 数据许可，并使用 HTTPS 或 localhost 以便校验该数据。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '27-clouds-basic')
  if (!scenario) throw new Error('SDK 缺少 27-clouds-basic 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '显示云中的参照立方体'

export function adjust(controller: CaseController): void {
  // 此案例内置了一个边长 2000 米的立方体，初始状态下隐藏。
  controller.applyCloudDebugBox(true)
}
