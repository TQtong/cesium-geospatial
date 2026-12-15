import { assembleSourceShader } from './SourceShaderAssembler'

export type SourceProceduralCloudKind =
  | 'local-weather'
  | 'shape'
  | 'shape-detail'
  | 'turbulence'

const ENTRIES: Record<SourceProceduralCloudKind, string> = {
  'local-weather': 'clouds/shaders/localWeather.frag',
  shape: 'clouds/shaders/cloudShape.frag',
  'shape-detail': 'clouds/shaders/cloudShapeDetail.frag',
  turbulence: 'clouds/shaders/turbulence.frag'
}

/** Assemble the exact procedural shader and adapt only the viewport UV name. */
export function createSourceProceduralCloudShader(
  kind: SourceProceduralCloudKind
): string {
  const source = assembleSourceShader({ entry: ENTRIES[kind], unroll: true })
  const declaration = 'in vec2 vUv;'
  const occurrences = source.split(declaration).length - 1
  if (occurrences !== 1) {
    throw new Error(`[CesiumEffects] ${ENTRIES[kind]} vUv signature: ${occurrences}`)
  }
  return source.replace(
    declaration,
    'in vec2 v_textureCoordinates;\n#define vUv v_textureCoordinates'
  )
}
