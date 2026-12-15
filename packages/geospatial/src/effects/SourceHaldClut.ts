import {
  PixelDatatype,
  PixelFormat,
  TextureMagnificationFilter,
  TextureMinificationFilter
} from 'cesium'

import {
  Sampler,
  Texture3D,
  TextureWrap,
  type CesiumPrivateContext,
  type CesiumTexture3D
} from '../bridge/cesium-1.133'

const configuredRoot = import.meta.env?.VITE_THREE_GEOSPATIAL_CLUT_ROOT as string | undefined

export interface SourceHaldCatalogEntry {
  manufacturer: string
  file: string
}

function checkedRelativePath(path: string): string {
  const normalized = path.replace(/\\/g, '/')
  if (
    normalized.length === 0 ||
    normalized.startsWith('/') ||
    normalized.split('/').some((segment) => segment === '..' || segment === '.')
  ) {
    throw new Error(`[CesiumEffects] invalid source Hald CLUT path: ${path}`)
  }
  return normalized
}

function sourceUrl(path: string, clutBaseUrl = configuredRoot): string {
  if (!clutBaseUrl) throw new Error('请配置 clutBaseUrl 或 VITE_THREE_GEOSPATIAL_CLUT_ROOT。')
  return `${clutBaseUrl.replace(/\/+$/u, '')}/${checkedRelativePath(path)
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')}`
}

/** Load the pinned Story catalog without copying its license-pending film PNGs. */
export async function loadSourceHaldCatalog(
  signal?: AbortSignal,
  clutBaseUrl?: string
): Promise<SourceHaldCatalogEntry[]> {
  const response = await fetch(sourceUrl('index.json', clutBaseUrl), { signal })
  if (!response.ok) {
    throw new Error(`[CesiumEffects] source Hald catalog: HTTP ${response.status}`)
  }
  if (!/\bapplication\/(?:[\w.-]+\+)?json\b/iu.test(response.headers.get('content-type') ?? '')) {
    throw new Error('[CesiumEffects] Hald 目录未返回 JSON，请检查应用 base 路径与 CLUT 资源映射。')
  }
  let value: unknown
  try {
    value = await response.json()
  } catch {
    throw new Error('[CesiumEffects] Hald 目录 JSON 无效。')
  }
  if (!Array.isArray(value)) throw new Error('[CesiumEffects] source Hald catalog must be an array')
  return value.map((entry, index) => {
    if (
      entry == null ||
      typeof entry !== 'object' ||
      typeof (entry as SourceHaldCatalogEntry).manufacturer !== 'string' ||
      typeof (entry as SourceHaldCatalogEntry).file !== 'string'
    ) {
      throw new Error(`[CesiumEffects] invalid source Hald catalog entry ${index}`)
    }
    checkedRelativePath(
      `${(entry as SourceHaldCatalogEntry).manufacturer}/${(entry as SourceHaldCatalogEntry).file}`
    )
    return {
      manufacturer: (entry as SourceHaldCatalogEntry).manufacturer,
      file: (entry as SourceHaldCatalogEntry).file
    }
  })
}

function loadImage(blob: Blob, signal?: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('[CesiumEffects] Hald image load aborted'))
      return
    }
    const image = new Image()
    const url = URL.createObjectURL(blob)
    const cleanup = (): void => {
      image.onload = null
      image.onerror = null
      signal?.removeEventListener('abort', abort)
      URL.revokeObjectURL(url)
    }
    const abort = (): void => {
      cleanup()
      image.src = ''
      reject(new Error('[CesiumEffects] Hald image load aborted'))
    }
    image.onload = () => {
      cleanup()
      resolve(image)
    }
    image.onerror = () => {
      cleanup()
      reject(new Error('[CesiumEffects] source Hald CLUT image decode failed'))
    }
    signal?.addEventListener('abort', abort, { once: true })
    image.src = url
  })
}

/**
 * Direct createHaldLookupTexture carrier: Image -> canvas ImageData -> cubic
 * RGBA8 Texture3D. Pixel ordering and validation are identical to the source.
 */
export async function loadSourceHaldClut(
  context: CesiumPrivateContext,
  path: string,
  signal?: AbortSignal,
  clutBaseUrl?: string
): Promise<{ texture: CesiumTexture3D; size: number }> {
  const response = await fetch(sourceUrl(path, clutBaseUrl), { signal })
  if (!response.ok) throw new Error(`[CesiumEffects] source Hald CLUT: HTTP ${response.status}`)
  const image = await loadImage(await response.blob(), signal)
  if (signal?.aborted) throw new Error('[CesiumEffects] Hald image load aborted')
  const { naturalWidth: width, naturalHeight: height } = image
  if (width !== height) throw new Error('Hald CLUT image must be square.')
  const size = Math.cbrt(width * height)
  if (size % 1 !== 0) throw new Error('Hald CLUT image must be cubic.')

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const canvasContext = canvas.getContext('2d')
  if (canvasContext == null) throw new Error('[CesiumEffects] 2D canvas is unavailable')
  canvasContext.drawImage(image, 0, 0)
  const { data } = canvasContext.getImageData(0, 0, width, height)

  return {
    size,
    texture: new Texture3D({
      context: context as any,
      source: { width: size, height: size, depth: size, arrayBufferView: data },
      pixelFormat: PixelFormat.RGBA,
      pixelDatatype: PixelDatatype.UNSIGNED_BYTE,
      sampler: new Sampler({
        wrapR: TextureWrap.CLAMP_TO_EDGE,
        wrapS: TextureWrap.CLAMP_TO_EDGE,
        wrapT: TextureWrap.CLAMP_TO_EDGE,
        minificationFilter: TextureMinificationFilter.LINEAR,
        magnificationFilter: TextureMagnificationFilter.LINEAR
      }),
      flipY: false,
      skipColorSpaceConversion: true
    })
  }
}
