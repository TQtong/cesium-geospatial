import type { DebugView } from '../runtime/types'

/** Diagnostic aliases only; no pass creation or replacement texture. */
const aliases = {
  final: 'dither', 'scene-hdr': 'scene-hdr', normal: 'normal', distance: 'distance',
  albedo: 'albedo', emissive: 'emissive', 'source-directional-shadow': 'source-directional-shadow',
  'lighting-mask': 'lighting-mask', transmittance: 'transmittance', scattering: 'scattering',
  irradiance: 'irradiance', 'single-mie': 'single-mie', 'higher-order': 'higher-order', stars: 'stars',
  'environment-map': 'environment-hdr', 'local-weather': 'local-weather', 'cloud-shape': 'cloud-shape',
  'cloud-shape-detail': 'cloud-shape-detail', 'cloud-turbulence': 'cloud-turbulence',
  'cloud-shadow': 'cloud-shadow-0', 'cloud-color': 'cloud-raymarch-color',
  'cloud-depth': 'cloud-raymarch-aux', 'cloud-velocity': 'cloud-raymarch-aux',
  'cloud-history': 'cloud-history-color', 'cloud-shadow-length': 'cloud-history-shadow-length',
  lens: 'lens', 'smaa-edges': 'smaa-edges', 'smaa-weights': 'smaa-weights',
  // Only advertise these if a frame actually publishes the corresponding data.
  'ray-direction': 'ray-direction', 'sky-transmittance': 'sky-transmittance', 'sky-radiance': 'sky-radiance'
} satisfies Record<DebugView, string>

export const DEBUG_TEXTURE_VIEWS = Object.keys(aliases) as DebugView[]
export function debugViewTextureName(view: DebugView): string { return aliases[view] }

export function unavailableDebugViewMessage(view: DebugView): string {
  return `调试视图 ${view} 在当前场景/开关组合下没有输出，已退出调试并返回 final。`
}
