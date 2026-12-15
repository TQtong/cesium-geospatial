/**
 * Active CPU branches from the pinned three-geospatial commit b012ad06.
 * Only the Three Uniform wrappers are removed. Keep source state transitions,
 * including the nextPowder branch and retained empty-layer upper bounds.
 */
export interface SourceCloudMaterialDefines {
  POWDER?: '1'
  GROUND_BOUNCE?: '1'
}

export function updateSourceCloudMaterialDefines(
  defines: SourceCloudMaterialDefines,
  values: {
    powderScale: number
    groundBounceScale: number
    maxIterationCountToGround: number
  }
): void {
  // packages/clouds/src/CloudsMaterial.ts::onBeforeRender
  const prevPowder = defines.POWDER != null
  const nextPowder = values.powderScale > 0
  if (nextPowder !== prevPowder) {
    if (nextPowder) {
      defines.POWDER = '1'
    } else {
      delete defines.POWDER
    }
  }

  const prevGroundIrradiance = defines.GROUND_BOUNCE != null
  const nextGroundIrradiance =
    values.groundBounceScale > 0 && values.maxIterationCountToGround > 0
  if (nextGroundIrradiance !== prevGroundIrradiance) {
    // This is nextPowder in the source, not nextGroundIrradiance.
    if (nextPowder) {
      defines.GROUND_BOUNCE = '1'
    } else {
      delete defines.GROUND_BOUNCE
    }
  }
}

export interface SourceCloudLayerBounds {
  minHeight: number
  maxHeight: number
  shadowBottomHeight: number
  shadowTopHeight: number
}

/** Source CPU state retained across draws; not a GPU temporal-history snapshot. */
export interface SourceCloudPersistentState {
  materialDefines: SourceCloudMaterialDefines
  layerBounds: SourceCloudLayerBounds
}

export function createSourceCloudLayerBounds(): SourceCloudLayerBounds {
  return { minHeight: 0, maxHeight: 0, shadowBottomHeight: 0, shadowTopHeight: 0 }
}

export function updateSourceCloudLayerBounds(
  bounds: SourceCloudLayerBounds,
  layers: readonly { altitude: number; height: number; shadow: boolean }[]
): void {
  // packages/clouds/src/uniforms.ts::updateCloudLayerUniforms
  let totalMinHeight = Infinity
  let totalMaxHeight = 0
  let shadowBottomHeight = Infinity
  let shadowTopHeight = 0
  for (let i = 0; i < layers.length; ++i) {
    const { altitude, height, shadow } = layers[i]
    const maxHeight = altitude + height
    if (height > 0) {
      if (altitude < totalMinHeight) {
        totalMinHeight = altitude
      }
      if (shadow && altitude < shadowBottomHeight) {
        shadowBottomHeight = altitude
      }
      if (maxHeight > totalMaxHeight) {
        totalMaxHeight = maxHeight
      }
      if (shadow && maxHeight > shadowTopHeight) {
        shadowTopHeight = maxHeight
      }
    }
  }
  if (totalMinHeight !== Infinity) {
    bounds.minHeight = totalMinHeight
    bounds.maxHeight = totalMaxHeight
  } else {
    // The source does not assign maxHeight in this branch.
    bounds.minHeight = 0
  }
  if (shadowBottomHeight !== Infinity) {
    bounds.shadowBottomHeight = shadowBottomHeight
    bounds.shadowTopHeight = shadowTopHeight
  } else {
    // The source does not assign shadowTopHeight in this branch.
    bounds.shadowBottomHeight = 0
  }
}
