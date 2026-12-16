import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 查看 10 × 10 球阵列写入几何缓冲区的法线与物理材质数据。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '05-gbuffer')
  if (!scenario) throw new Error('SDK 缺少 05-gbuffer 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '显示金属度与粗糙度'

export function adjust(controller: CaseController): void {
  // 默认显示法线。切换到 PBR 输出后，沿球阵列比较材质参数的渐变。
  controller.setControl('gbufferOutput', 'pbr')
}
