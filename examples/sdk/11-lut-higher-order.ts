import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 查看二至四阶散射的累加结果，比较散射较弱区域的纹理细节。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '11-lut-higher-order')
  if (!scenario) throw new Error('SDK 缺少 11-lut-higher-order 案例')

  return createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } }
  })
}

export const actionLabel = '以 10 倍亮度显示高阶散射'

export function adjust(controller: CaseController): void {
  // 显示倍率按 10 的幂计算。指数设为 1 后，预览倍率从 0.5 提高到 10。
  controller.setControl('lutValueScaleLog10', 1)
}
