import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 从距地表 408 千米的空间站附近观察光照遮罩。SDK 从 demos/iss.glb 加载模型。
 * 挂载前请配置可读取 Google 实景三维瓦片（资产 2275207）的 Cesium ion 浏览器令牌。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '13-atmosphere-lighting-mask')
  if (!scenario) throw new Error('SDK 缺少 13-atmosphere-lighting-mask 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '显示空间站光照遮罩'

export function adjust(controller: CaseController): void {
  // 显示由两次深度采样生成的遮罩，检查模型轮廓是否与遮罩吻合。
  controller.setControl('showLightingMask', true)
}
