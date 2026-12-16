import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 用天气纹理的 RGBA 四个通道分别驱动四层云，只有第一层投射云影。
 * 请确认 NVIDIA STBN 数据许可，并使用 HTTPS 或 localhost 以便校验该数据。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '28-clouds-custom-layers')
  if (!scenario) throw new Error('SDK 缺少 28-clouds-custom-layers 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '将第一层云底降到 600 米'

export function adjust(controller: CaseController): void {
  // 按数组下标更新第一层。altitude 表示云底高度，单位为米，原值为 1000。
  controller.applyCloudLayers([{ altitude: 600 }])
}
