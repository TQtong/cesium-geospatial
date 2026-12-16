import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 将 256 × 128 × 32 的散射查找表按深度切片平铺，比较相邻切片。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '08-lut-scattering')
  if (!scenario) throw new Error('SDK 缺少 08-lut-scattering 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '放大散射切片到 2 倍'

export function adjust(controller: CaseController): void {
  // 预览默认按原尺寸显示。放大后每张切片占 512 × 256 个 CSS 像素。
  controller.setControl('lutZoom', 2)
}
