import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 在曼哈顿的晨光下，对比街区在透视投影和正交投影中的远近比例。
 * 挂载前请配置可读取 Google 实景三维瓦片（资产 2275207）的 Cesium ion 浏览器令牌。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '19-atmosphere-tiles-manhattan')
  if (!scenario) throw new Error('SDK 缺少 19-atmosphere-tiles-manhattan 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '切换到正交投影'

export function adjust(controller: CaseController): void {
  // 等街区瓦片加载后切换投影，观察平行楼边在远处的走向。
  controller.setControl('orthographic', true)
}
