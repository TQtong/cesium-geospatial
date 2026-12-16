import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 从距目标约 7 千米的位置观察富士山远景，用山脊轮廓比较空气透视。
 * 挂载前请配置可读取 Google 实景三维瓦片（资产 2275207）的 Cesium ion 浏览器令牌。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '20-atmosphere-tiles-fuji')
  if (!scenario) throw new Error('SDK 缺少 20-atmosphere-tiles-fuji 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '关闭空气中的入散射'

export function adjust(controller: CaseController): void {
  // 保留沿视线的透射衰减，单独去掉散射进入视线的光。
  controller.setControl('atmosphereInscatter', false)
}
