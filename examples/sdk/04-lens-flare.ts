import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 在木质休息室的 HDR 全景中，对比高亮区域周围的光晕与鬼影。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '04-lens-flare')
  if (!scenario) throw new Error('SDK 缺少 04-lens-flare 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '关闭镜头光晕'

export function adjust(controller: CaseController): void {
  // 保留原始 HDR 光照和 ACES Filmic 色调映射，只关闭镜头效果。
  controller.setControl('lensFlareEnabled', false)
}
