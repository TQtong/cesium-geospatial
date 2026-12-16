import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 用固定的地心地固坐标相机观察物理天空和太阳附近的散射亮度。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '06-atmosphere-minimal')
  if (!scenario) throw new Error('SDK 缺少 06-atmosphere-minimal 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '将天空曝光降到 2'

export function adjust(controller: CaseController): void {
  // 曝光是线性倍率。保留默认 AgX 色调映射，把初始倍率从 10 降到 2。
  controller.setControl('exposure', 2)
}
