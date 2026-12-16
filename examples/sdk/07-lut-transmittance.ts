import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 预览 256 × 64 的大气透射率查找表，观察沿不同路径传播后保留的光。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '07-lut-transmittance')
  if (!scenario) throw new Error('SDK 缺少 07-lut-transmittance 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '以 4 倍大小查看透射率'

export function adjust(controller: CaseController): void {
  // 缩放从 2 倍变为 4 倍，仅改变预览尺寸，查找表分辨率保持不变。
  controller.setControl('lutZoom', 4)
}
