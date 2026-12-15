import { PixelDatatype, PixelFormat } from 'cesium'
import { roundToFloat16Bits } from './codecs/SourceBinary16.js'
import { encodeSourceEXR } from './codecs/SourceEXREncode.js'
import { decodeSourceEXR } from './codecs/SourceEXRDecode.js'

import {
  Sampler,
  Texture,
  Texture3D,
  TextureWrap,
  readCesiumTextureFloatRgba,
  type CesiumPrivateContext,
  type CesiumTexture,
  type CesiumTexture3D
} from '../bridge/cesium-1.133'
import {
  TextureMagnificationFilter,
  TextureMinificationFilter
} from 'cesium'

export interface SourceLutTextureSpec {
  texture: CesiumTexture | CesiumTexture3D
  width: number
  height: number
  depth?: number
  fileName: string
}

function readTexture(
  context: CesiumPrivateContext,
  spec: SourceLutTextureSpec
): Float32Array {
  const depth = spec.depth ?? 1
  return readCesiumTextureFloatRgba(context, spec.texture, spec.width, spec.height, depth)
}

function toHalfFloat(values: Float32Array): Uint16Array {
  const output = new Uint16Array(values.length)
  for (let index = 0; index < values.length; index += 1) {
    output[index] = roundToFloat16Bits(values[index])
  }
  return output
}

function download(buffer: ArrayBuffer, fileName: string): void {
  const anchor = document.createElement('a')
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/octet-stream' }))
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

async function encodeExr(values: Float32Array, width: number, height: number): Promise<ArrayBuffer> {
  const encoded = await encodeSourceEXR(values, width, height, { type: PixelDatatype.HALF_FLOAT })
  return encoded.buffer.slice(
    encoded.byteOffset,
    encoded.byteOffset + encoded.byteLength
  ) as ArrayBuffer
}

/** Direct Cesium-context port of the source Storybook LUT binary/EXR save helpers. */
export async function saveSourceLut(
  context: CesiumPrivateContext,
  spec: SourceLutTextureSpec,
  format: 'binary' | 'exr'
): Promise<void> {
  const values = readTexture(context, spec)
  if (format === 'binary') {
    download(toHalfFloat(values).slice().buffer, `${spec.fileName}.bin`)
    return
  }
  const exr = await encodeExr(values, spec.width, spec.height * (spec.depth ?? 1))
  download(exr, `${spec.fileName}.exr`)
}

function linearSampler(): any {
  return new Sampler({
    wrapS: TextureWrap.CLAMP_TO_EDGE,
    wrapT: TextureWrap.CLAMP_TO_EDGE,
    wrapR: TextureWrap.CLAMP_TO_EDGE,
    minificationFilter: TextureMinificationFilter.LINEAR,
    magnificationFilter: TextureMagnificationFilter.LINEAR
  })
}

/** Implements the source viewer's `previewEXR` encode/decode round trip. */
export async function createSourceLutExrPreview(
  context: CesiumPrivateContext,
  spec: SourceLutTextureSpec
): Promise<CesiumTexture | CesiumTexture3D> {
  const values = readTexture(context, spec)
  const exr = await encodeExr(values, spec.width, spec.height * (spec.depth ?? 1))
  const parsed = decodeSourceEXR(exr)
  const depth = spec.depth ?? 1
  if (
    parsed.width !== spec.width ||
    parsed.height !== spec.height * depth ||
    !(parsed.data instanceof Uint16Array) ||
    parsed.data.length !== spec.width * spec.height * depth * 4
  ) {
    throw new Error(`[CesiumEffects] LUT EXR round-trip shape mismatch: ${spec.fileName}`)
  }
  if (spec.depth == null) {
    return new Texture({
      context: context as any,
      source: {
        width: spec.width,
        height: spec.height,
        arrayBufferView: parsed.data
      },
      pixelFormat: PixelFormat.RGBA,
      pixelDatatype: PixelDatatype.HALF_FLOAT,
      sampler: linearSampler(),
      flipY: false,
      skipColorSpaceConversion: true
    })
  }
  return new Texture3D({
    context: context as any,
    source: {
      width: spec.width,
      height: spec.height,
      depth: spec.depth,
      arrayBufferView: parsed.data
    },
    pixelFormat: PixelFormat.RGBA,
    pixelDatatype: PixelDatatype.HALF_FLOAT,
    sampler: linearSampler(),
    flipY: false,
    skipColorSpaceConversion: true
  })
}
