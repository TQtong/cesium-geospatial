import {
  createCaseController,
  scenarios,
  type CaseController,
  type SourceCaseScenario
} from 'cesium-geospatial/examples'

/**
 * 在椭球上移动指针，查看拾取点的东、北、天方向，依次对应红、绿、蓝三轴。
 * 将场景挂载到有宽高的容器。等 controller.getSnapshot().state === 'ready' 后调用 adjust(controller)。
 * 卸载时调用 controller.destroy() 释放 Viewer。
 */
export function mount(
  container: HTMLDivElement,
  runtime: Partial<SourceCaseScenario['runtime']> = {}
): CaseController {
  const scenario = scenarios.find(item => item.caseId === '02-east-north-up')
  if (!scenario) throw new Error('SDK 缺少 02-east-north-up 案例')

  const controller: CaseController = createCaseController(container, {
    scenario: { ...scenario, runtime: { ...scenario.runtime, ...runtime } },
    onReady() {
      // 0.2.0 重建 WebGL 上下文时会重新创建线框，按控制器保留的选择恢复实体。
      if (!controller.getSnapshot().coreWireframe) adjust(controller)
    }
  })
  return controller
}

export const actionLabel = '将椭球切换为实体'

export function adjust(controller: CaseController): void {
  // 填充椭球表面后，移动指针仍会重新计算局部坐标轴。
  controller.setControl('coreWireframe', false)
}
