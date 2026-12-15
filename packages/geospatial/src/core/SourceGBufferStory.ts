import {
  Appearance,
  BlendingState,
  BoundingSphere,
  Cartesian3,
  ComponentDatatype,
  CullFace,
  Geometry,
  GeometryAttribute,
  GeometryAttributes,
  GeometryInstance,
  GeometryInstanceAttribute,
  Matrix3,
  Matrix4,
  Primitive,
  PrimitiveType,
  Transforms,
  type Viewer
} from 'cesium'
import { createSourceSphereArrays } from './SourceSphereGeometry'

export type SourceGBufferMaterial = 'basic' | 'lambert' | 'phong' | 'standard' | 'physical'

export interface SourceGBufferInstallation {
  setMaterial(material: SourceGBufferMaterial): void
  destroy(): void
}

const MATERIAL_INDEX: Record<SourceGBufferMaterial, number> = {
  basic: 0,
  lambert: 1,
  phong: 2,
  standard: 3,
  physical: 4
}

const VERTEX_SHADER = /* glsl */ `
in vec3 position3DHigh;
in vec3 position3DLow;
in vec3 normal;
in float batchId;
out vec3 v_sourceNormalEC;
out vec3 v_sourcePositionEC;
out vec2 v_sourcePbr;
void main() {
  vec4 position = czm_computePosition();
  v_sourceNormalEC = normalize(czm_normal * normal);
  v_sourcePositionEC = (czm_modelViewRelativeToEye * position).xyz;
  v_sourcePbr = czm_batchTable_sourcePbr(batchId);
  gl_Position = czm_modelViewProjectionRelativeToEye * position;
}`

function createFragmentShader(material: SourceGBufferMaterial): string {
  const index = MATERIAL_INDEX[material]
  // BRDF_Lambert, F_Schlick, BRDF_BlinnPhong and BRDF_GGX below are direct
  // ports of Three ShaderChunk/bsdfs and lights_physical_pars_fragment. The
  // marker is consumed by PvsGBufferPass for GeometryPass' second attachment.
  return /* glsl */ `
#define SOURCE_GBUFFER_STORY 1
#define SOURCE_MATERIAL_MODE ${index}
precision highp float;
in vec3 v_sourceNormalEC;
in vec3 v_sourcePositionEC;
in vec2 v_sourcePbr;
const float PI = 3.141592653589793;
const float RECIPROCAL_PI = 0.3183098861837907;
float saturateFloat(float value) { return clamp(value, 0.0, 1.0); }
vec3 F_Schlick(vec3 f0, float f90, float dotVH) {
  float fresnel = exp2((-5.55473 * dotVH - 6.98316) * dotVH);
  return f0 * (1.0 - fresnel) + (f90 * fresnel);
}
vec3 BRDF_Lambert(vec3 diffuseColor) { return RECIPROCAL_PI * diffuseColor; }
vec3 BRDF_BlinnPhong(vec3 lightDir, vec3 viewDir, vec3 normal, vec3 specularColor, float shininess) {
  vec3 halfDir = normalize(lightDir + viewDir);
  float dotNH = saturateFloat(dot(normal, halfDir));
  float dotVH = saturateFloat(dot(viewDir, halfDir));
  vec3 F = F_Schlick(specularColor, 1.0, dotVH);
  float G = 0.25;
  float D = RECIPROCAL_PI * (shininess * 0.5 + 1.0) * pow(dotNH, shininess);
  return F * (G * D);
}
float V_GGX_SmithCorrelated(float alpha, float dotNL, float dotNV) {
  float a2 = alpha * alpha;
  float gv = dotNL * sqrt(a2 + (1.0 - a2) * dotNV * dotNV);
  float gl = dotNV * sqrt(a2 + (1.0 - a2) * dotNL * dotNL);
  return 0.5 / max(gv + gl, 1e-6);
}
float D_GGX(float alpha, float dotNH) {
  float a2 = alpha * alpha;
  float denom = dotNH * dotNH * (a2 - 1.0) + 1.0;
  return RECIPROCAL_PI * a2 / (denom * denom);
}
vec3 BRDF_GGX(vec3 lightDir, vec3 viewDir, vec3 normal, vec3 f0, float roughness) {
  float alpha = roughness * roughness;
  vec3 halfDir = normalize(lightDir + viewDir);
  float dotNL = saturateFloat(dot(normal, lightDir));
  float dotNV = saturateFloat(dot(normal, viewDir));
  float dotNH = saturateFloat(dot(normal, halfDir));
  float dotVH = saturateFloat(dot(viewDir, halfDir));
  vec3 F = F_Schlick(f0, 1.0, dotVH);
  return F * (V_GGX_SmithCorrelated(alpha, dotNL, dotNV) * D_GGX(alpha, dotNH));
}
vec3 sourceRenderMaterial(vec3 normal, vec2 pbr) {
  #if SOURCE_MATERIAL_MODE == 0
    return vec3(1.0);
  #else
    vec3 lightDirection = normalize(vec3(1.0, 1.0, 1.0));
    vec3 viewDirection = normalize(vec3(0.0, 0.0, 1.0));
    float NoL = max(dot(normal, lightDirection), 0.0);
    vec3 directIrradiance = vec3(NoL);
    vec3 indirectIrradiance = vec3(1.0);
    vec3 diffuse = (directIrradiance + indirectIrradiance) * BRDF_Lambert(vec3(1.0));
    #if SOURCE_MATERIAL_MODE == 1
      return diffuse;
    #elif SOURCE_MATERIAL_MODE == 2
      vec3 specularColor = vec3(0.0056053916);
      return diffuse + directIrradiance * BRDF_BlinnPhong(
        lightDirection, viewDirection, normal, specularColor, 30.0
      );
    #else
      float metalness = pbr.x;
      float roughness = max(pbr.y, 0.0525);
      vec3 F0 = mix(vec3(0.04), vec3(1.0), metalness);
      vec3 diffuseColor = vec3(1.0) * (1.0 - metalness);
      vec3 direct = directIrradiance * (
        BRDF_Lambert(diffuseColor) + BRDF_GGX(lightDirection, viewDirection, normal, F0, roughness)
      );
      vec3 indirect = indirectIrradiance * BRDF_Lambert(diffuseColor);
      return direct + indirect;
    #endif
  #endif
}
void main() {
  vec3 normal = normalize(v_sourceNormalEC);
  vec4 renderColor = vec4(sourceRenderMaterial(normal, v_sourcePbr), 1.0);
  out_FragColor = renderColor;
}`
}

function createAppearance(material: SourceGBufferMaterial): Appearance {
  return new Appearance({
    translucent: false,
    closed: true,
    vertexShaderSource: VERTEX_SHADER,
    fragmentShaderSource: createFragmentShader(material),
    renderState: {
      depthTest: { enabled: true },
      depthMask: true,
      blending: BlendingState.DISABLED,
      cull: { enabled: true, face: CullFace.BACK }
    }
  })
}

/** Preserve the source Sphere's actual arrays; Cesium owns the GPU geometry. */
export function createSourceGBufferGeometry(): Geometry {
  const source = createSourceSphereArrays(0.15)
  const positions = new Float64Array(source.position)
  return new Geometry({
    attributes: Object.assign(new GeometryAttributes(), {
      position: new GeometryAttribute({
        componentDatatype: ComponentDatatype.DOUBLE,
        componentsPerAttribute: 3,
        values: positions
      }),
      normal: new GeometryAttribute({
        componentDatatype: ComponentDatatype.FLOAT,
        componentsPerAttribute: 3,
        values: source.normal
      })
    }),
    indices: source.indices,
    primitiveType: PrimitiveType.TRIANGLES,
    boundingSphere: BoundingSphere.fromVertices(Array.from(positions))
  })
}

/** Source sphere layout and properties; render material shaders remain a separate port. */
export function installSourceGBufferStory(
  viewer: Viewer,
  anchorPosition: Cartesian3
): SourceGBufferInstallation {
  const anchor = Transforms.eastNorthUpToFixedFrame(anchorPosition)
  const instances: GeometryInstance[] = []
  for (let x = 0; x < 10; x += 1) {
    for (let y = 0; y < 10; y += 1) {
      const sourcePosition = new Cartesian3((x - 4.5) * 0.5, 0, (y - 4.5) * 0.5)
      const modelMatrix = Matrix4.multiply(
        anchor,
        Matrix4.fromRotationTranslation(Matrix3.fromRotationX(Math.PI / 2), sourcePosition, new Matrix4()),
        new Matrix4()
      )
      instances.push(
        new GeometryInstance({
          geometry: createSourceGBufferGeometry(),
          modelMatrix,
          attributes: {
            sourcePbr: new GeometryInstanceAttribute({
              componentDatatype: ComponentDatatype.FLOAT,
              componentsPerAttribute: 2,
              normalize: false,
              value: [x / 9, y / 9]
            })
          }
        })
      )
    }
  }
  const primitive = new Primitive({
    geometryInstances: instances,
    appearance: createAppearance('physical'),
    asynchronous: false,
    releaseGeometryInstances: true
  })
  viewer.scene.primitives.add(primitive)

  // Camera, native controls and reset share the page's source scenario. Installing
  // geometry must not overwrite that pose or detach its local reference frame.

  return {
    setMaterial(material: SourceGBufferMaterial): void {
      primitive.appearance = createAppearance(material)
      viewer.scene.requestRender()
    },
    destroy(): void {
      if (!viewer.isDestroyed()) viewer.scene.primitives.remove(primitive)
    }
  }
}
