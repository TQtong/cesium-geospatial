import { Cesium3DTileset, type Scene } from 'cesium'
import { assertCesiumPrivateBridge } from './versionGate'
import { getCesiumFrameState } from './sceneInternals'

interface SelectionTile {
  _header: { boundingVolume: Record<string, number[]>; geometricError: number }
  _depth: number
  _distanceToCamera: number
  _screenSpaceError: number
  geometricError: number
  parent?: SelectionTile
  children: SelectionTile[]
  contentReady: boolean
}

/** Read-only diagnostic: numeric bounding volumes identify tiles without
 * serializing content resources, URLs, request headers or credentials. This is
 * selection evidence, not a claim that all selected tiles cover screen pixels. */
export function readCesiumTilesSelection(scene: Scene) {
  assertCesiumPrivateBridge(scene)
  const frame = getCesiumFrameState(scene)
  const sets = []
  for (let i = 0; i < scene.primitives.length; i++) {
    const tileset = scene.primitives.get(i)
    if (!(tileset instanceof Cesium3DTileset)) continue
    const owner = tileset as unknown as { _selectedTiles: SelectionTile[]; memoryAdjustedScreenSpaceError: number }
    if (!Array.isArray(owner._selectedTiles)) throw new Error('Missing Cesium 1.133.1 selected Tiles')
    const selected = new Set(owner._selectedTiles), all = new Set<SelectionTile>()
    for (const tile of selected) {
      const chain = new Set<SelectionTile>()
      for (let current: SelectionTile | undefined = tile; current; current = current.parent) {
        if (chain.has(current)) throw new Error('Cyclic Cesium Tiles ancestry')
        chain.add(current); all.add(current)
      }
    }
    const identity = (tile: SelectionTile) => {
      const volume = tile._header.boundingVolume
      for (const [kind, length] of [['box', 12], ['sphere', 4], ['region', 6]] as const) {
        const values = volume[kind]
        if (values == null) continue
        if (values.length !== length || !values.every(Number.isFinite)) throw new Error('Invalid numeric Tiles bounding volume')
        return JSON.stringify([kind, ...values])
      }
      throw new Error('Unsupported Tiles bounding volume identity')
    }
    sets.push({ maximumScreenSpaceError: tileset.maximumScreenSpaceError,
      memoryAdjustedScreenSpaceError: owner.memoryAdjustedScreenSpaceError,
      cacheBytes: tileset.cacheBytes, maximumCacheOverflowBytes: tileset.maximumCacheOverflowBytes,
      totalMemoryUsageInBytes: tileset.totalMemoryUsageInBytes, tilesLoaded: tileset.tilesLoaded,
      selectedCount: selected.size,
      rows: [...all].map(tile => ({ key: identity(tile), parent: tile.parent ? identity(tile.parent) : null,
        selected: selected.has(tile), depth: tile._depth, geometricError: tile.geometricError,
        headerGeometricError: tile._header.geometricError, distance: tile._distanceToCamera,
        error: tile._screenSpaceError, children: tile.children.length, contentReady: tile.contentReady })) })
  }
  return { frameNumber: frame.frameNumber, pixelRatio: frame.pixelRatio,
    canvas: [scene.drawingBufferWidth, scene.drawingBufferHeight], sets }
}
