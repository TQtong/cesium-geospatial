import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 按深度切片查看 GPU 生成的 128³ 单通道 Perlin-Worley 云形状纹理。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '23-cloud-shape')
  if (!scenario) throw new Error('SDK 缺少 23-cloud-shape 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '对云形状切片启用伽马校正'

export function adjust(controller: CaseController): void {
  // 以 sRGB 显示各切片，便于观察低密度区域在相邻切片之间的变化。
  controller.setControl('proceduralGammaCorrect', true)
}
