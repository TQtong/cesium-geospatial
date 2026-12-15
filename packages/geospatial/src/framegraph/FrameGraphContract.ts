import type { EnvironmentFrameGraph } from './EnvironmentFrameGraph'
import type { ComposerSampling } from '../bridge/cesium-1.133'

/** Runtime operations shared by Story graphs; absent owners expose no fake hooks. */
export type FrameGraphContract = Pick<EnvironmentFrameGraph,
  'passNames' | 'cleanupFailures' | 'historyValid' | 'unsupportedCommands' |
  'execute' | 'copy' | 'getPassTexture' | 'destroy'
> & Partial<Pick<EnvironmentFrameGraph,
  'setToneMappingMode' | 'setEnvironmentOrigin' | 'debugViewWarning' | 'availableDebugViews' |
  'captureRecoveryFrameState' | 'restoreRecoveryFrameState' |
  'resetHistory' | 'setCloudOffsets' | 'notifyCloudResolutionChange' | 'resetCloudLifecycle' | 'setCelestialTimeOrigin' |
  'setVolumetricShapeParameters' | 'setProceduralCloudViewerGamma'
>> & { readonly multisampling?: Record<string, ComposerSampling | undefined> }
