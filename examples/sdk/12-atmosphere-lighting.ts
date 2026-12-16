import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 在全球地形上对比后处理光照与场景光源对地表和环面纽结的影响。
 * 挂载前请配置可读取 Cesium World Terrain（资产 1）的 Cesium ion 浏览器令牌。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '12-atmosphere-lighting')
  if (!scenario) throw new Error('SDK 缺少 12-atmosphere-lighting 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '切换到场景光源照明'

export function adjust(controller: CaseController): void {
  // 控制器会同步切换环面纽结的材质，让太阳光与天空光参与表面着色。
  controller.setControl('lightingMode', 'light-source')
}
