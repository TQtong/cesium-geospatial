import type { PixelDatatype, PixelFormat } from 'cesium'
export interface SourceImageOptions {
  type?: PixelDatatype
  outputFormat?: PixelFormat
  part?: number
}
export interface SourceDecodedImage {
  width: number
  height: number
  data: Uint16Array | Float32Array
  type: PixelDatatype
  format?: PixelFormat
  colorSpace?: string
  header?: unknown
}
export function decodeSourceEXR(buffer: ArrayBuffer, options?: SourceImageOptions): SourceDecodedImage
