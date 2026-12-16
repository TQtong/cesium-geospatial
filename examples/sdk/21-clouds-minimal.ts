import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 在高质量预设下，观察云量对天空覆盖和云影的影响。
 * 请确认 NVIDIA STBN 数据许可，并使用 HTTPS 或 localhost 以便校验该数据。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '21-clouds-minimal')
  if (!scenario) throw new Error('SDK 缺少 21-clouds-minimal 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '将云量参数提高到 0.8'

export function adjust(controller: CaseController): void {
  // coverage 的取值范围为 0 到 1。把默认值 0.3 调大，观察云团如何连成片。
  controller.applyCloudParameters({ coverage: 0.8 })
}
