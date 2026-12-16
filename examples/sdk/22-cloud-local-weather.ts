import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 预览 GPU 生成的 512 × 512 天气纹理。四个象限按左上、右上、左下、右下依次显示 R、G、B、A。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '22-cloud-local-weather')
  if (!scenario) throw new Error('SDK 缺少 22-cloud-local-weather 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '校正天气纹理的显示亮度'

export function adjust(controller: CaseController): void {
  // 对四个通道的灰度预览应用 sRGB 转换，保留原始天气数据。
  controller.setControl('proceduralGammaCorrect', true)
}
