import { Cartesian2, Cartesian3 } from 'cesium'
import type { CloudParameters } from '../runtime/types'

type OffsetParameters = Pick<CloudParameters, 'localWeatherOffset' | 'shapeOffset' | 'shapeDetailOffset'>
type VelocityParameters = Pick<CloudParameters, 'localWeatherVelocity' | 'shapeVelocity' | 'shapeDetailVelocity'>

export interface SourceCloudOffsets {
  localWeatherOffset: Cartesian2
  shapeOffset: Cartesian3
  shapeDetailOffset: Cartesian3
}

const vector2Scratch = new Cartesian2()
const vector3Scratch = new Cartesian3()

export function createSourceCloudOffsets(parameters: OffsetParameters): SourceCloudOffsets {
  return {
    localWeatherOffset: Cartesian2.fromArray(parameters.localWeatherOffset),
    shapeOffset: Cartesian3.fromArray(parameters.shapeOffset),
    shapeDetailOffset: Cartesian3.fromArray(parameters.shapeDetailOffset)
  }
}

/** Source property writes replace the uniform value, not an additive base offset. */
export function setSourceCloudOffsets(offsets: SourceCloudOffsets, parameters: Partial<OffsetParameters>): void {
  if (parameters.localWeatherOffset != null) Cartesian2.fromArray(parameters.localWeatherOffset, 0, offsets.localWeatherOffset)
  if (parameters.shapeOffset != null) Cartesian3.fromArray(parameters.shapeOffset, 0, offsets.shapeOffset)
  if (parameters.shapeDetailOffset != null) Cartesian3.fromArray(parameters.shapeDetailOffset, 0, offsets.shapeDetailOffset)
}

/**
 * b012ad06 packages/clouds/src/CloudsEffect.ts::updateSharedUniforms.
 * Only the Uniform.value and tuple/vector carrier are adapted; deltaTime is seconds.
 */
export function updateSourceCloudOffsets(
  offsets: SourceCloudOffsets,
  parameters: VelocityParameters,
  deltaTime: number
): void {
  Cartesian2.fromArray(parameters.localWeatherVelocity, 0, vector2Scratch)
  Cartesian2.multiplyByScalar(vector2Scratch, deltaTime, vector2Scratch)
  Cartesian2.add(offsets.localWeatherOffset, vector2Scratch, offsets.localWeatherOffset)
  Cartesian3.fromArray(parameters.shapeVelocity, 0, vector3Scratch)
  Cartesian3.multiplyByScalar(vector3Scratch, deltaTime, vector3Scratch)
  Cartesian3.add(offsets.shapeOffset, vector3Scratch, offsets.shapeOffset)
  Cartesian3.fromArray(parameters.shapeDetailVelocity, 0, vector3Scratch)
  Cartesian3.multiplyByScalar(vector3Scratch, deltaTime, vector3Scratch)
  Cartesian3.add(offsets.shapeDetailOffset, vector3Scratch, offsets.shapeDetailOffset)
}
