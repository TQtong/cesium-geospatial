import type { CustomShader } from 'cesium'

import { Buffer, BufferUsage, ComponentDatatype } from './privateExports'
import type { CesiumPrivateContext } from './privateTypes'

export type CesiumTileTypedArray =
  | Int8Array
  | Uint8Array
  | Int16Array
  | Uint16Array
  | Int32Array
  | Uint32Array
  | Float32Array
  | Float64Array

export interface CesiumTileAttributeSnapshot {
  readonly attribute: any
  readonly values: CesiumTileTypedArray
  readonly componentCount: number
}

export interface CesiumTilePrimitiveSnapshot {
  readonly primitive: any
  readonly attributes: CesiumTileAttributeSnapshot[]
  readonly indices?: Uint8Array | Uint16Array | Uint32Array
  readonly expandedPositions: Float32Array
  readonly expandedVertexCount: number
}

export interface CesiumTileContentShaderInstallation {
  destroy(): void
}

function componentCount(type: string): number {
  switch (type) {
    case 'SCALAR': return 1
    case 'VEC2': return 2
    case 'VEC3': return 3
    case 'VEC4': return 4
    case 'MAT2': return 4
    case 'MAT3': return 9
    case 'MAT4': return 16
    default: throw new Error(`[CesiumEffects] unsupported Cesium tile attribute type: ${type}`)
  }
}

function readCompactAttribute(attribute: any): CesiumTileTypedArray {
  if (attribute.typedArray != null) return attribute.typedArray.slice()
  const count = Number(attribute.count)
  const components = componentCount(attribute.type)
  const datatype = attribute.quantization?.componentDatatype ?? attribute.componentDatatype
  const output = ComponentDatatype.createTypedArray(datatype, count * components)
  const byteOffset = Number(attribute.byteOffset ?? 0)
  const bytesPerComponent = ComponentDatatype.getSizeInBytes(datatype)
  const packedStride = components * bytesPerComponent
  const byteStride = Number(attribute.byteStride ?? packedStride)
  if (byteStride === packedStride) {
    attribute.buffer.getBufferData(output, byteOffset)
    return output
  }

  const source = new Uint8Array(attribute.buffer.sizeInBytes)
  attribute.buffer.getBufferData(source)
  for (let index = 0; index < count; index += 1) {
    const view = ComponentDatatype.createArrayBufferView(
      datatype,
      source.buffer,
      source.byteOffset + byteOffset + index * byteStride,
      components
    )
    output.set(view, index * components)
  }
  return output
}

function readIndices(indices: any): Uint8Array | Uint16Array | Uint32Array | undefined {
  if (indices == null) return undefined
  if (indices.typedArray != null) return indices.typedArray.slice()
  const output = ComponentDatatype.createTypedArray(indices.indexDatatype, indices.count) as
    | Uint8Array
    | Uint16Array
    | Uint32Array
  indices.buffer.getBufferData(output)
  return output
}

function normalizeComponent(value: number, datatype: number): number {
  switch (datatype) {
    case ComponentDatatype.BYTE: return Math.max(value / 127, -1)
    case ComponentDatatype.UNSIGNED_BYTE: return value / 255
    case ComponentDatatype.SHORT: return Math.max(value / 32767, -1)
    case ComponentDatatype.UNSIGNED_SHORT: return value / 65535
    case ComponentDatatype.INT: return Math.max(value / 2147483647, -1)
    case ComponentDatatype.UNSIGNED_INT: return value / 4294967295
    default: return value
  }
}

function vectorComponent(value: any, index: number): number {
  if (typeof value === 'number') return value
  return Number(value[['x', 'y', 'z', 'w'][index]])
}

function decodePositions(attribute: any, values: CesiumTileTypedArray): Float32Array {
  if (attribute.type !== 'VEC3') {
    throw new Error('[CesiumEffects] source TileCreasedNormalsPlugin requires VEC3 POSITION')
  }
  const quantization = attribute.quantization
  if (quantization?.octEncoded === true) {
    throw new Error('[CesiumEffects] source TileCreasedNormalsPlugin rejects oct-encoded POSITION')
  }
  const output = new Float32Array(attribute.count * 3)
  for (let index = 0; index < output.length; index += 1) {
    let value = Number(values[index])
    if (attribute.normalized) {
      value = normalizeComponent(value, attribute.componentDatatype)
    }
    if (quantization != null) {
      const axis = index % 3
      value =
        value * vectorComponent(quantization.quantizedVolumeStepSize, axis) +
        vectorComponent(quantization.quantizedVolumeOffset, axis)
    }
    output[index] = value
  }
  return output
}

function expandArray<T extends CesiumTileTypedArray>(
  values: T,
  components: number,
  indices: Uint8Array | Uint16Array | Uint32Array
): T {
  const Constructor = values.constructor as { new (length: number): T }
  const output = new Constructor(indices.length * components)
  for (let index = 0; index < indices.length; index += 1) {
    const sourceOffset = indices[index] * components
    output.set(values.subarray(sourceOffset, sourceOffset + components), index * components)
  }
  return output
}

function collectContentModels(content: any, result: any[]): void {
  if (content == null) return
  if (content._model != null) result.push(content._model)
  for (const inner of content.innerContents ?? []) collectContentModels(inner, result)
}

export function getCesiumTileModels(tile: any): any[] {
  const result: any[] = []
  collectContentModels(tile?.content, result)
  return result
}

export function getCesiumModelTrianglePrimitives(model: any): any[] {
  const result: any[] = []
  const visited = new Set<any>()
  const visit = (node: any): void => {
    if (visited.has(node)) return
    visited.add(node)
    for (const primitive of node.primitives ?? []) {
      if (primitive.primitiveType === 4) result.push(primitive)
    }
    for (const child of node.children ?? []) visit(child)
  }
  for (const node of model.sceneGraph.components.scene.nodes) visit(node)
  return result
}

export function readCesiumTilePrimitive(primitive: any): CesiumTilePrimitiveSnapshot {
  if ((primitive.morphTargets?.length ?? 0) !== 0) {
    throw new Error('[CesiumEffects] source TileCreasedNormalsPlugin carrier does not accept morph targets')
  }
  const attributes = (primitive.attributes as any[]).map(attribute => ({
    attribute,
    values: readCompactAttribute(attribute),
    componentCount: componentCount(attribute.type)
  }))
  const position = attributes.find(entry => entry.attribute.semantic === 'POSITION')
  if (position == null) {
    throw new Error('[CesiumEffects] source TileCreasedNormalsPlugin requires POSITION')
  }
  const indices = readIndices(primitive.indices)
  const decoded = decodePositions(position.attribute, position.values)
  const expandedPositions = indices == null ? decoded : expandArray(decoded, 3, indices)
  return {
    primitive,
    attributes,
    indices,
    expandedPositions,
    expandedVertexCount: expandedPositions.length / 3
  }
}

function createModelBuffer(
  context: CesiumPrivateContext,
  model: any,
  values: CesiumTileTypedArray
): any {
  const buffer = Buffer.createVertexBuffer({
    context,
    typedArray: values,
    usage: BufferUsage.STATIC_DRAW
  })
  buffer.vertexArrayDestroyable = false
  model._modelResources.push(buffer)
  return buffer
}

export function commitCesiumCreasedNormals(
  context: CesiumPrivateContext,
  model: any,
  snapshot: CesiumTilePrimitiveSnapshot,
  normals: Float32Array
): void {
  if (normals.length !== snapshot.expandedVertexCount * 3) {
    throw new Error('[CesiumEffects] source creased-normal result length mismatch')
  }
  const { primitive, indices } = snapshot
  if (indices != null) {
    for (const entry of snapshot.attributes) {
      const values = expandArray(entry.values, entry.componentCount, indices)
      entry.attribute.buffer = createModelBuffer(context, model, values)
      entry.attribute.typedArray = undefined
      entry.attribute.byteOffset = 0
      entry.attribute.byteStride = undefined
      entry.attribute.count = indices.length
    }
    primitive.indices = undefined
  }

  let normal = primitive.attributes.find((attribute: any) => attribute.semantic === 'NORMAL')
  if (normal == null) {
    normal = { name: 'NORMAL', semantic: 'NORMAL', setIndex: undefined }
    primitive.attributes.push(normal)
  }
  normal.componentDatatype = ComponentDatatype.FLOAT
  normal.type = 'VEC3'
  normal.normalized = false
  normal.count = snapshot.expandedVertexCount
  normal.min = { x: -1, y: -1, z: -1 }
  normal.max = { x: 1, y: 1, z: 1 }
  normal.constant = undefined
  normal.quantization = undefined
  normal.typedArray = undefined
  normal.buffer = createModelBuffer(context, model, normals)
  normal.byteOffset = 0
  normal.byteStride = undefined
  model.resetDrawCommands()
}

export function setCesiumTileModelsShow(tile: any, show: boolean): void {
  for (const model of getCesiumTileModels(tile)) model.show = show
}

export function installCesiumTileContentShader(
  tile: any,
  getShader: (model: any) => CustomShader
): CesiumTileContentShaderInstallation {
  const records: Array<{ content: any; original: any; wrapped: any; model: any }> = []
  const install = (content: any): void => {
    if (content == null) return
    if (content._model != null && typeof content.update === 'function') {
      const original = content.update
      const model = content._model
      const wrapped = function (this: any, tileset: any, frameState: any): void {
        const previous = tileset.customShader
        tileset.customShader = getShader(model)
        try {
          original.call(this, tileset, frameState)
        } finally {
          tileset.customShader = previous
        }
      }
      content.update = wrapped
      records.push({ content, original, wrapped, model })
    }
    for (const inner of content.innerContents ?? []) install(inner)
  }
  install(tile?.content)
  return {
    destroy(): void {
      for (const { content, original, wrapped, model } of records) {
        if (content.update === wrapped) content.update = original
        if (!model.isDestroyed?.()) model.customShader = undefined
      }
      records.length = 0
    }
  }
}

export function getCesiumDepthFromRenderedParent(tile: any): number {
  let depth = 0
  for (let current = tile; current != null; current = current.parent) {
    if (current.hasRenderableContent) depth += 1
  }
  return depth
}

export function markCesiumTileUsed(tileset: any, tile: any): void {
  tileset._cache.touch(tile)
}

export function renderCesiumFadingTile(tileset: any, tile: any, frameState: any): void {
  markCesiumTileUsed(tileset, tile)
  tile.update(tileset, frameState, { isRender: true })
}
