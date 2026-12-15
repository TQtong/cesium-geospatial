import { ShaderSource } from './privateExports'

/**
 * r184 shadowmap_vertex's normal-bias operation, carried in Cesium eye space.
 * Run after Cesium's skin/morph/instance/geometry stages, before interpolation.
 * The affine eye-to-shadow matrix is applied by the receiver after the MRT
 * handoff; no fragment normal (normal map, face flip or renormalization) enters.
 */
export function createSourceShadowReceiverVertexShader(original: any): any | undefined {
  const text = original.sources.join('\n') as string
  const story = text.includes('out vec3 v_sourcePositionEC;')
  const model = text.includes('vec4 positionClip = geometryStage(attributes, modelView, normal);')
  if (!story && !model) return undefined
  const position = story ? 'v_sourcePositionEC' : 'v_positionEC'
  const normal = story
    ? 'vec3 sourceShadowNormalEC = normalize(v_sourceNormalEC);'
    : `vec3 sourceShadowNormalEC = vec3(0.0);
#ifdef HAS_NORMALS
  sourceShadowNormalEC = normalize(v_normalEC);
#endif`
  return new ShaderSource({
    defines: original.defines.slice(),
    sources: [
      'uniform float geospatialShadowNormalBias;\nout vec3 v_sourceShadowPositionEC;',
      ...original.sources.map((source: string) => ShaderSource.replaceMain(source, 'sourceShadowReceiverMain')),
      `void main() {
  sourceShadowReceiverMain();
  ${normal}
  v_sourceShadowPositionEC = ${position} + sourceShadowNormalEC * geospatialShadowNormalBias;
}`
    ]
  })
}
