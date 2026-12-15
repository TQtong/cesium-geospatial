import type {
  CesiumPrivateContext,
  CesiumTexture,
  CesiumTexture3D
} from '../bridge/cesium-1.133'
import { readCesiumTextureUnsignedByte } from '../bridge/cesium-1.133'

function download(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  let anchor: HTMLAnchorElement | undefined
  try {
    anchor = document.createElement('a')
    anchor.href = url
    anchor.download = fileName
    document.body.appendChild(anchor)
    anchor.click()
  } finally {
    try { anchor?.remove() } finally { setTimeout(() => URL.revokeObjectURL(url), 0) }
  }
}

/** Source-equivalent binary export of the generated R8 Texture3D. */
export function saveSourceProcedural3DTexture(
  context: CesiumPrivateContext,
  texture: CesiumTexture3D,
  size: number,
  fileName: string
): void {
  const buffer = readCesiumTextureUnsignedByte(
    context,
    texture,
    size,
    size,
    size,
    'red'
  )
  download(new Blob([buffer.slice()], { type: 'application/octet-stream' }), fileName)
}

/** Source-equivalent PNG export of the generated RGBA8 procedural target. */
export async function saveSourceProceduralTexture(
  context: CesiumPrivateContext,
  texture: CesiumTexture,
  size: number,
  fileName: string,
  signal?: AbortSignal
): Promise<void> {
  signal?.throwIfAborted()
  const pixels = readCesiumTextureUnsignedByte(
    context,
    texture,
    size,
    size,
    1,
    'rgba'
  )
  const topDown = new Uint8ClampedArray(pixels.length)
  const rowSize = size * 4
  for (let y = 0; y < size; y += 1) {
    topDown.set(
      pixels.subarray(y * rowSize, (y + 1) * rowSize),
      (size - 1 - y) * rowSize
    )
  }
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const canvasContext = canvas.getContext('2d')
  if (canvasContext == null) throw new Error('[CesiumEffects] procedural PNG canvas')
  canvasContext.putImageData(new ImageData(topDown, size, size), 0, 0)
  let onAbort: (() => void) | undefined
  try {
    const blob = await new Promise<Blob>((resolve, reject) => {
      onAbort = () => reject(signal?.reason)
      signal?.addEventListener('abort', onAbort, { once: true })
      canvas.toBlob(value => {
        if (value == null) reject(new Error('[CesiumEffects] procedural PNG encode'))
        else resolve(value)
      })
    })
    // The browser codec cannot be interrupted. Its late callback must not
    // initiate a download after the owning Cesium runtime has been destroyed.
    signal?.throwIfAborted()
    download(blob, fileName)
  } finally {
    if (onAbort != null) signal?.removeEventListener('abort', onAbort)
  }
}
