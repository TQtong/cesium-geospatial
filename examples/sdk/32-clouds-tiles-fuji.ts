import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 俯瞰富士山与周围的云海，观察山体在不同云量下的轮廓。
 * 挂载前请配置可读取 Google 实景三维瓦片（资产 2275207）的 Cesium ion 浏览器令牌。
 * 请确认 NVIDIA STBN 数据许可，并使用 HTTPS 或 localhost 以便校验该数据。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '32-clouds-tiles-fuji')
  if (!scenario) throw new Error('SDK 缺少 32-clouds-tiles-fuji 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '将富士山上空的云量降到 0.1'

export function adjust(controller: CaseController): void {
  // coverage 取值为 0 到 1。由 0.4 降到 0.1，保留原有太阳位置与相机角度。
  controller.applyCloudParameters({ coverage: 0.1 })
}
