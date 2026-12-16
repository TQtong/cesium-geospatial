import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 查看 32³ 单通道 Worley 噪声切片，了解侵蚀云边缘时使用的细节纹理。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '24-cloud-shape-detail')
  if (!scenario) throw new Error('SDK 缺少 24-cloud-shape-detail 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '对云细节切片启用伽马校正'

export function adjust(controller: CaseController): void {
  // 只改变预览的亮度映射，便于检查切片中的暗部细节。
  controller.setControl('proceduralGammaCorrect', true)
}
