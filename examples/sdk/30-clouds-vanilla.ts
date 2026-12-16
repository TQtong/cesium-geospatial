import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 用 EXR 大气查找表渲染动态云层，观察天气纹理平移时云与云影的联动。
 * 请确认 NVIDIA STBN 数据许可，并使用 HTTPS 或 localhost 以便校验该数据。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '30-clouds-vanilla')
  if (!scenario) throw new Error('SDK 缺少 30-clouds-vanilla 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '将天气纹理移动速度提高到 5 倍'

export function adjust(controller: CaseController): void {
  // 速度单位是每秒移动的纹理坐标量。将水平方向从 0.001 调到 0.005。
  controller.applyCloudParameters({ localWeatherVelocity: [0.005, 0] })
}
