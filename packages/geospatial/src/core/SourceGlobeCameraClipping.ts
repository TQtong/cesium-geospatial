import { Cartesian3, Ellipsoid, Math as CesiumMath, PerspectiveFrustum, type Viewer } from 'cesium'

// Ray/unit-sphere and diagonal inverse operations below are modified ports of
// three.js r184. Copyright © 2010-2026 three.js authors.
// MIT license: ../source-port/THREE-LICENSE.txt. No Three runtime is imported.

/**
 * Perspective clip-plane portion of 3d-tiles-renderer 0.4.24 GlobeControls.adjustCamera.
 * Source: src/three/renderer/controls/GlobeControls.js and renderer/math/Ellipsoid.js
 * (Apache-2.0; see source-port/3D-TILES-RENDERER-LICENSE.txt).
 * Copyright 2020 California Institute of Technology. This is a modified Cesium
 * carrier of the selected source math; no controls or renderer are imported.
 * Cesium owns the ECEF camera and collision/input handling; this function only
 * supplies the source near/far calculation for an identity-frame WGS84 globe.
 */
export function sourceGlobePerspectiveClipping(position: Cartesian3): { near: number; far: number } {
  const ellipsoid = Ellipsoid.WGS84
  const maxRadius = ellipsoid.maximumRadius
  const distanceToCenter = Cartesian3.magnitude(position)
  const cartographic = ellipsoid.cartesianToCartographic(position)
  if (cartographic == null) throw new Error('[CesiumEffects] globe camera has no geodetic position')

  const margin = 0.25 * maxRadius // source nearMargin default
  const alpha = CesiumMath.clamp((distanceToCenter - maxRadius) / margin, 0, 1)
  const minNear = CesiumMath.lerp(1, 1000, alpha)
  const near = Math.max(minNear, distanceToCenter - maxRadius - margin)

  const elevation = Math.max(cartographic.height, 2550) // source MIN_ELEVATION
  const semiMajorAxis = ellipsoid.radii.x
  const semiMinorAxis = ellipsoid.radii.z
  const eSquared = 1 - semiMinorAxis ** 2 / semiMajorAxis ** 2
  // Preserve the original call chain, including its radian input followed by
  // calculateEffectiveRadius's DEG2RAD multiplication. Do not "correct" it.
  const phi = cartographic.latitude * CesiumMath.RADIANS_PER_DEGREE
  const effectiveRadius = semiMajorAxis / Math.sqrt(1 - eSquared * Math.sin(phi) ** 2)
  const horizonDistance = Math.sqrt(2 * effectiveRadius * elevation + elevation ** 2)
  const far = horizonDistance + 0.1 // source farMargin default = 0
  if (![near, far].every(Number.isFinite) || near <= 0 || far <= near) {
    throw new Error('[CesiumEffects] invalid source globe camera clip planes')
  }
  return { near, far }
}

/** Ellipsoid.closestPointToRayEstimate, including its scaled unit-sphere ray. */
export function sourceGlobeClosestPoint(origin: Cartesian3, direction: Cartesian3): Cartesian3 {
  const radii = Ellipsoid.WGS84.radii
  // Preserve r184 Matrix4.makeScale().invert() operation order. Replacing
  // this with component division can flip the entry/exit root at height=0.
  const xy = radii.x * radii.y
  const inverseDeterminant = 1 / (xy * radii.z)
  const inverseScale = new Cartesian3(radii.y * radii.z * inverseDeterminant,
    radii.x * radii.z * inverseDeterminant, xy * inverseDeterminant)
  const scaledOrigin = Cartesian3.multiplyComponents(origin, inverseScale, new Cartesian3())
  Cartesian3.multiplyByScalar(scaledOrigin, 1 / (radii.z * xy * inverseDeterminant), scaledOrigin)
  const scaledDirection = Cartesian3.multiplyComponents(direction, inverseScale, new Cartesian3())
  Cartesian3.multiplyByScalar(scaledDirection, 1 / (Cartesian3.magnitude(scaledDirection) || 1), scaledDirection)
  // Ray.intersectSphere (three r184, MIT): unit sphere centered at zero.
  const toCenter = Cartesian3.negate(scaledOrigin, new Cartesian3())
  const tca = Cartesian3.dot(toCenter, scaledDirection)
  const d2 = Cartesian3.dot(toCenter, toCenter) - tca * tca
  let distance: number | undefined
  if (d2 <= 1) {
    const thc = Math.sqrt(1 - d2)
    const t0 = tca - thc
    const t1 = tca + thc
    if (t1 >= 0) distance = t0 < 0 ? t1 : t0
  }
  const point = Cartesian3.add(scaledOrigin,
    Cartesian3.multiplyByScalar(scaledDirection, distance ?? Math.max(0, tca), new Cartesian3()), new Cartesian3())
  if (distance == null) {
    // Source Vector3.normalize leaves the zero vector at zero.
    const length = Cartesian3.magnitude(point)
    Cartesian3.multiplyByScalar(point, 1 / (length || 1), point)
  }
  return Cartesian3.multiplyComponents(point, radii, point)
}

/** Both original orthographic adjustment steps, in identity-frame ECEF. */
export function sourceGlobeOrthographicAdjustment(state: {
  position: Cartesian3; direction: Cartesian3; verticalHeight: number; aspect: number
}): { position: Cartesian3; near: number; far: number } {
  const { position, direction, verticalHeight, aspect } = state
  const closest = sourceGlobeClosestPoint(position, direction)
  const orthoSize = Math.max(verticalHeight, verticalHeight * aspect)
  const distance = Cartesian3.dot(Cartesian3.subtract(closest, position, closest), direction)
  const virtualPosition = Cartesian3.add(position,
    Cartesian3.multiplyByScalar(direction, distance - orthoSize * 4, new Cartesian3()), new Cartesian3())
  // -view(center).z, with the camera's normalized world forward direction.
  const distanceToCenter = -Cartesian3.dot(virtualPosition, direction)
  const maxRadius = Ellipsoid.WGS84.maximumRadius
  const near = distanceToCenter - maxRadius * 1.25
  const far = distanceToCenter + 0.1
  Cartesian3.add(virtualPosition, Cartesian3.multiplyByScalar(direction, near, new Cartesian3()), virtualPosition)
  return { position: virtualPosition, near: 0, far: far - near }
}

/** Update after Cesium's native input step, without overriding transition planes. */
export function installSourceGlobePerspectiveClipping(viewer: Viewer, canUpdate: () => boolean): () => void {
  const originals = new Map<PerspectiveFrustum, { near: number; far: number; installedNear: number; installedFar: number }>()
  let destroyed = false
  const update = (): void => {
    if (destroyed || !canUpdate()) return
    const frustum = viewer.camera.frustum
    if (!(frustum instanceof PerspectiveFrustum)) return
    const planes = sourceGlobePerspectiveClipping(viewer.camera.positionWC)
    let original = originals.get(frustum)
    if (original == null) {
      original = { near: frustum.near, far: frustum.far, installedNear: planes.near, installedFar: planes.far }
      originals.set(frustum, original)
    }
    original.installedNear = frustum.near = planes.near
    original.installedFar = frustum.far = planes.far
  }
  update()
  const remove = viewer.scene.preUpdate.addEventListener(update)
  return () => {
    if (destroyed) return
    destroyed = true
    remove()
    for (const [frustum, original] of originals) {
      if (frustum.near === original.installedNear && frustum.far === original.installedFar) {
        frustum.near = original.near
        frustum.far = original.far
      }
    }
    originals.clear()
  }
}
