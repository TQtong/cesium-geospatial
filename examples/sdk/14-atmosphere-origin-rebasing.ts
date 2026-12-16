import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 用小东京模型演示局部原点重定位。自托管时需提供 demos/littlest_tokyo_cesium.glb 和配套纹理。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '14-atmosphere-origin-rebasing')
  if (!scenario) throw new Error('SDK 缺少 14-atmosphere-origin-rebasing 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '将模型原点移到西经 90°'

export function adjust(controller: CaseController): void {
  // 经度以度为单位，向西为负。相机和模型一起移动，固定 UTC 下的日照随经度改变。
  controller.setControl('locationLongitude', -90)
}
