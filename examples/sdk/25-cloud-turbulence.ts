import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 查看 128 × 128 的可平铺湍流纹理，四个象限分别显示 RGBA 通道。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '25-cloud-turbulence')
  if (!scenario) throw new Error('SDK 缺少 25-cloud-turbulence 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '对湍流通道启用伽马校正'

export function adjust(controller: CaseController): void {
  // 以 sRGB 显示不同通道的明暗差异，原始位移数据保持线性。
  controller.setControl('proceduralGammaCorrect', true)
}
