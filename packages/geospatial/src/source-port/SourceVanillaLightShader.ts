import physicalInitialization from '../vendor/three-r184/lights_physical_fragment.glsl?raw'
import { SOURCE_STANDARD_LIGHT_SHADER, SOURCE_STANDARD_MATERIAL_INPUT } from './SourceStandardLightShaders'

function replaceOnce(source: string, from: string, to: string): string {
  if (source.split(from).length !== 2) throw new Error('[CesiumEffects] Vanilla physical shader signature changed')
  return source.replace(from, to)
}

// The derivative was evaluated during the original geometry draw, before
// normal maps or fullscreen sampling. Only its PVS transport is substituted.
const initialization = replaceOnce(physicalInitialization.replace(/\r\n/g, '\n'),
  'vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );\nfloat geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );',
  'float geometryRoughness = sourceMaterialData.r;')

/** Pinned Vanilla MeshPhysicalMaterial values, plus its default specular inputs. */
export const SOURCE_VANILLA_MATERIAL_INPUT = /* glsl */ `
PhysicalMaterial sourceStandardMaterial(vec4 diffuseColor, vec4 normalData, vec4 sourceMaterialData) {
  float metalnessFactor = normalData.b;
  float roughnessFactor = normalData.a;
  const float ior = 1.45;
  const float clearcoat = 1.0;
  const float clearcoatRoughness = 0.1;
  const float specularIntensity = 1.0;
  const vec3 specularColor = vec3(1.0);
${initialization}
  return material;
}
`

/** Source meshphysical fragment's final clearcoat composition. Emissive is zero in this Story. */
export const SOURCE_VANILLA_CLEARCOAT_OUTPUT = /* glsl */ `
  vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
  vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
  vec3 outgoingLight = totalDiffuse + totalSpecular;
  float dotNVcc = saturate( dot( geometryNormal, geometryViewDir ) );
  vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
  outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
  out_FragColor = vec4(outgoingLight, baseColor.a);`

// Reuse the Cesium fixed Sun/SH, eye-space position/normal and shadow carrier;
// compile the pinned Physical + IOR + clearcoat material instead of Standard.
export const SOURCE_VANILLA_LIGHT_SHADER = '#define IOR\n#define USE_SPECULAR\n#define USE_CLEARCOAT\n' + replaceOnce(
  replaceOnce(SOURCE_STANDARD_LIGHT_SHADER, SOURCE_STANDARD_MATERIAL_INPUT, SOURCE_VANILLA_MATERIAL_INPUT),
  '  out_FragColor = vec4(reflectedLight.directDiffuse + reflectedLight.directSpecular + reflectedLight.indirectDiffuse, baseColor.a);',
  SOURCE_VANILLA_CLEARCOAT_OUTPUT
)
