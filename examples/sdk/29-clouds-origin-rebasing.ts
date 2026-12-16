import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 移动局部世界原点，观察球体、云影与天空在新位置的关系。
 * 请确认 NVIDIA STBN 数据许可，并使用 HTTPS 或 localhost 以便校验该数据。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '29-clouds-origin-rebasing')
  if (!scenario) throw new Error('SDK 缺少 29-clouds-origin-rebasing 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '将局部原点升到 6000 米'

export function adjust(controller: CaseController): void {
  // 高度以米为单位。球体与相机从 300 米处一起上移，彼此间的局部位置保持不变。
  controller.setControl('locationHeight', 6000)
}
