import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 查看 64 × 16 的间接天空辐照度查找表，比较不同显示倍率下的亮部。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '09-lut-irradiance')
  if (!scenario) throw new Error('SDK 缺少 09-lut-irradiance 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '把辐照度显示倍率降到 10'

export function adjust(controller: CaseController): void {
  // 显示倍率为 10 的指定次幂。指数从 2 降到 1，对应从 100 倍降到 10 倍。
  controller.setControl('lutValueScaleLog10', 1)
}
