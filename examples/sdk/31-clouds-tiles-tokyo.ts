import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 查看东京上空的体积云和建筑云影，比较云量变化前后的地表明暗。
 * 挂载前请配置可读取 Google 实景三维瓦片（资产 2275207）的 Cesium ion 浏览器令牌。
 * 请确认 NVIDIA STBN 数据许可，并使用 HTTPS 或 localhost 以便校验该数据。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '31-clouds-tiles-tokyo')
  if (!scenario) throw new Error('SDK 缺少 31-clouds-tiles-tokyo 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '将东京上空的云量调到 0.75'

export function adjust(controller: CaseController): void {
  // coverage 是 0 到 1 的云量参数。默认值为 0.35，瓦片加载后更容易观察云影。
  controller.applyCloudParameters({ coverage: 0.75 })
}
