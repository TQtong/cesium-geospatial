import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 检查单次米氏散射的 32 张切片，纹理中保存的是尚未乘相函数的散射值。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '10-lut-single-mie')
  if (!scenario) throw new Error('SDK 缺少 10-lut-single-mie 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '关闭米氏散射预览的伽马校正'

export function adjust(controller: CaseController): void {
  // 直接查看线性数值的明暗分布。这个开关只影响预览。
  controller.setControl('lutGammaCorrect', false)
}
