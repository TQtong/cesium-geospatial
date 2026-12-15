import { EllipsoidTerrainProvider } from 'cesium'
import { Pass, ShaderSource } from './privateExports'
import type { CesiumScenePrivate } from './privateTypes'

export type GlobeNormalSource = 'none' | 'terrain' | 'ellipsoid' | 'constant-height-fill' | 'face' | 'unsupported'

/** Resource-free shape diagnostic; never includes provider URLs or credentials. */
export function describeCesiumGlobeNormalFailure(command: any): string {
  const tile = command.owner
  const mesh = tile?.data?.renderedMesh
  return `owner=${tile?.constructor?.name ?? 'none'}, mesh=${mesh != null}, ` +
    `vertexNormals=${String(mesh?.encoding?.hasVertexNormals)}, ` +
    `terrain=${tile?.data?.terrainData?.constructor?.name ?? 'none'}, ` +
    `fill=${mesh != null && mesh === tile?.data?.fill?.mesh}`
}

/** Read the actual drawn mesh, including Cesium's temporary fill mesh. */
export function getCesiumGlobeNormalSource(
  scene: CesiumScenePrivate,
  command: any,
  allowFaceNormals = false
): GlobeNormalSource {
  if (command.pass !== Pass.GLOBE) return 'none'
  const surface = command.owner?.data
  const mesh = surface?.renderedMesh
  const encoding = mesh?.encoding
  if (encoding?.hasVertexNormals === true) return 'terrain'
  // TerrainFillMesh.createFillMesh in Cesium 1.133.1 uses a constant-height
  // 9x9 HeightmapTerrainData for coarse unloaded tiles. That branch deliberately
  // has no oct normals. It is host fill geometry, not a failed terrain response.
  // Recognize that exact mesh only; never substitute this for loaded terrain.
  if (
    encoding?.hasVertexNormals === false && mesh === surface?.fill?.mesh &&
    mesh.indexCountWithoutSkirts === 8 * 8 * 6 &&
    Number.isFinite(mesh.minimumHeight) && mesh.minimumHeight === mesh.maximumHeight
  ) return 'constant-height-fill'
  if (
    encoding?.hasVertexNormals === false &&
    scene.globe?.terrainProvider instanceof EllipsoidTerrainProvider
  ) return 'ellipsoid'
  // Host terrain providers may supply only heights. Derive the actual face
  // normal from the rasterized mesh instead of substituting ellipsoid-up.
  if (allowFaceNormals && encoding?.hasVertexNormals === false) return 'face'
  return 'unsupported'
}

/**
 * Cesium 1.133.1 GlobeVS only writes v_normalEC when one of three defines is
 * active. Enable its existing decode path for GBuffer replay without enabling
 * native globe lighting or changing the original scene command/program.
 */
export function createCesiumGlobeGBufferVertexShader(
  original: any,
  normalSource: GlobeNormalSource
): any {
  if (normalSource === 'none' || normalSource === 'face') return original
  if (normalSource === 'unsupported') {
    throw new Error('[CesiumEffects] Globe GBuffer requires terrain vertex normals.')
  }
  const anchor = 'v_textureCoordinates = vec3(textureCoordinates, webMercatorT);'
  const sources = original.sources.slice() as string[]
  const index = sources.findIndex(source => source.includes(anchor))
  if (
    index < 0 ||
    !sources[index].includes('vec3 normalMC = czm_octDecode(encodedNormal);') ||
    !sources[index].includes('v_normalEC = czm_normal3D * v_normalMC;')
  ) throw new Error('[CesiumEffects] Cesium GlobeVS normal signature mismatch.')
  const defines = (original.defines ?? []).slice() as string[]
  if (normalSource === 'terrain') {
    if (!defines.includes('GENERATE_POSITION_AND_NORMAL')) defines.push('GENERATE_POSITION_AND_NORMAL')
  } else {
    // Explicit ellipsoid geometry or Cesium's constant-height ellipsoid fill.
    // This is the host's geodetic normal, never a substitute for terrain normals.
    sources[index] = sources[index].replace(anchor, `${anchor}
    v_normalMC = normalize(position3DWC * czm_ellipsoidInverseRadii * czm_ellipsoidInverseRadii);
    v_normalEC = czm_normal3D * v_normalMC;`)
  }
  return new ShaderSource({ sources, defines })
}
