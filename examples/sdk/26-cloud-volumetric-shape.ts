import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 在单位立方体中沿视线采样云密度，比较主形状与侵蚀细节的空间分布。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '26-cloud-volumetric-shape')
  if (!scenario) throw new Error('SDK 缺少 26-cloud-volumetric-shape 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '切换到云细节体纹理'

export function adjust(controller: CaseController): void {
  // 改用 32³ 细节纹理作为采样目标，保留 0.5 的密度阈值和 100 步采样设置。
  controller.setControl('volumeTarget', 'shapeDetail')
}
