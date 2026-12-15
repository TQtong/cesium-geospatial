import type { PixelDatatype } from 'cesium'
export function encodeSourceEXR(
  data: Float32Array | Uint16Array,
  width: number,
  height: number,
  options?: { type?: PixelDatatype; compression?: 0 | 2 | 3 }
): Promise<Uint8Array>
