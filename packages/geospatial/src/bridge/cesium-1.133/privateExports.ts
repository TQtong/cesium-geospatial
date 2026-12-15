import * as Cesium from 'cesium'

const PrivateCesium = Cesium as unknown as Record<string, any>

export const VERSION = PrivateCesium.VERSION as string
export const BufferUsage = PrivateCesium.BufferUsage as any
export const Buffer = PrivateCesium.Buffer as any
export const ComponentDatatype = PrivateCesium.ComponentDatatype as any
export const ClearCommand = PrivateCesium.ClearCommand as any
export const CubeMap = PrivateCesium.CubeMap as any
export const DrawCommand = PrivateCesium.DrawCommand as any
export const Framebuffer = PrivateCesium.Framebuffer as any
export const Pass = PrivateCesium.Pass as any
export const RenderState = PrivateCesium.RenderState as any
export const Sampler = PrivateCesium.Sampler as any
export const ShaderProgram = PrivateCesium.ShaderProgram as any
export const ShaderSource = PrivateCesium.ShaderSource as any
export const Texture = PrivateCesium.Texture as any
export const Texture3D = PrivateCesium.Texture3D as any
export const TextureWrap = PrivateCesium.TextureWrap as any
export const VertexArray = PrivateCesium.VertexArray as any

export function getMaximumTextureFilterAnisotropy(): number {
  return Math.max(
    1,
    Number(PrivateCesium.ContextLimits?.maximumTextureFilterAnisotropy ?? 1)
  )
}

export type ClearCommand = any
export type Buffer = any
export type CubeMap = any
export type DrawCommand = any
export type Framebuffer = any
export type Pass = any
export type RenderState = any
export type Sampler = any
export type ShaderProgram = any
export type ShaderSource = any
export type Texture = any
export type Texture3D = any
export type VertexArray = any
