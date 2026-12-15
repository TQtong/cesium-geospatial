import { Ellipsoid } from 'cesium'

/**
 * Orthographic zoom scalar from 3d-tiles-renderer 0.4.24
 * EnvironmentControls._updateZoom / GlobeControls._updateZoom.
 * Copyright 2020 California Institute of Technology, Apache-2.0:
 * ../source-port/3D-TILES-RENDERER-LICENSE.txt. No controls runtime is imported.
 * Cesium's native controller owns gestures and orientation; this is only the
 * source's independent projection scale, with canonical top/bottom = +/-1.
 */
export function sourceGlobeOrthographicZoom(verticalHeight: number, aspect: number, delta: number): number {
  if (delta === 0) return verticalHeight
  const zoom = 2 / verticalHeight
  const maxZoom = 0.01 // GlobeControls constructor; EnvironmentControls minZoom=0, zoomSpeed=1
  const radius = Ellipsoid.WGS84.maximumRadius
  const transitionZoom = 2 * Math.max(2, 2 * aspect) / (2 * radius)
  const minGlobeZoom = 0.7 * Math.min(2, 2 * aspect) / (2 * radius)
  const normalizedDelta = Math.pow(0.95, Math.abs(delta * 0.05))
  let scaleFactor = delta > 0 ? 1 / Math.abs(normalizedDelta) : normalizedDelta
  let nextZoom: number
  if (zoom > transitionZoom || delta > 0) {
    // The near branch rejects an over-limit step instead of clamping to maxZoom.
    if (scaleFactor > 1 && maxZoom < zoom * scaleFactor) scaleFactor = 1
    nextZoom = zoom * scaleFactor
  } else {
    const maxScaleFactor = minGlobeZoom / zoom
    const clampedScaleFactor = Math.max(scaleFactor, Math.min(maxScaleFactor, 1))
    nextZoom = Math.min(maxZoom, zoom * clampedScaleFactor)
  }
  return 2 / nextZoom
}
