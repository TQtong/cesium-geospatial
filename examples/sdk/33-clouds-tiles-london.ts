import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 观察冬季伦敦低角度阳光下的体积云、穿云光束和城市云影。
 * 挂载前请配置可读取 Google 实景三维瓦片（资产 2275207）的 Cesium ion 浏览器令牌。
 * 请确认 NVIDIA STBN 数据许可，并使用 HTTPS 或 localhost 以便校验该数据。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '33-clouds-tiles-london')
  if (!scenario) throw new Error('SDK 缺少 33-clouds-tiles-london 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '查看伦敦正午的云影'

export function adjust(controller: CaseController): void {
  // 将观测时刻从 UTC 09:24 左右改到同日 12:00，云层和地表共用新的太阳方向。
  controller.applyCelestialDate(new Date('2026-01-02T12:00:00Z'))
}
