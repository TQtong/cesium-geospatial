import {
  Appearance,
  BlendingState,
  BoundingSphere,
  BoxGeometry,
  Cartesian3,
  ComponentDatatype,
  CullFace,
  EllipsoidGeometry,
  Geometry,
  GeometryAttribute,
  GeometryInstance,
  Material,
  Matrix4,
  Matrix3,
  Primitive,
  PrimitiveType,
  Transforms,
  VertexFormat,
  type Viewer
} from 'cesium'

import { registerSourceDirectionalShadowCaster } from '../bridge/cesium-1.133'
import { computeSourceIndexedVertexNormals } from '../source-port/SourceIndexedVertexNormals'

export interface SourceCloudStoryGeometryInstallation {
  setShow?(show: boolean): void
  setAnchor?(anchorPosition: Cartesian3): void
  setMaterialMode?(mode: SourceStoryMaterialMode): void
  destroy(): void
}

export type SourceStoryMaterialMode = 'basic' | 'lambert' | 'physical' | 'vanilla-physical'

function createVertexShader(mode: SourceStoryMaterialMode): string {
  const roughness = mode === 'vanilla-physical' ? '0.5' : '1.0'
  return /* glsl */ `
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
  v_sourcePbr = vec2(0.0, ${roughness});
  gl_Position = czm_modelViewProjectionRelativeToEye * position;
}`
}

function createFragmentShader(mode: SourceStoryMaterialMode): string {
  const materialDefines =
    mode === 'lambert'
      ? '#define SOURCE_LAMBERT_STORY 1\n#define SOURCE_MATERIAL_MODE 0'
      : mode === 'basic'
        ? '#define SOURCE_MATERIAL_MODE 0'
        : mode === 'vanilla-physical'
          ? '#define SOURCE_MATERIAL_MODE 4'
          : '#define SOURCE_MATERIAL_MODE 3'
  return /* glsl */ `
#define SOURCE_GBUFFER_STORY 1
${materialDefines}
precision highp float;
in vec3 v_sourceNormalEC;
in vec3 v_sourcePositionEC;
in vec2 v_sourcePbr;
void main() {
  vec4 renderColor = vec4(1.0);
  out_FragColor = renderColor;
}`
}

function createAppearance(mode: SourceStoryMaterialMode): Appearance {
  return new Appearance({
    translucent: false,
    closed: true,
    vertexShaderSource: createVertexShader(mode),
    fragmentShaderSource: createFragmentShader(mode),
    renderState: {
      depthTest: { enabled: true },
      depthMask: true,
      blending: BlendingState.DISABLED,
      cull: { enabled: true, face: CullFace.BACK }
    }
  })
}

function createTorusKnotGeometry(sourceBufferNormals = false): Geometry {
  // Direct geometry port of Three r184 TorusKnotGeometry(200, 60, 256, 64).
  const radius = 200
  const tube = 60
  const tubularSegments = 256
  const radialSegments = 64
  const p = 2
  const q = 3
  const indices: number[] = []
  const vertices: number[] = []
  const normals: number[] = []
  const vertex = new Cartesian3()
  const normal = new Cartesian3()
  const p1 = new Cartesian3()
  const p2 = new Cartesian3()
  const b = new Cartesian3()
  const t = new Cartesian3()
  const n = new Cartesian3()
  const normalize = (value: Cartesian3): void => {
    if (sourceBufferNormals) Cartesian3.multiplyByScalar(value, 1 / (Cartesian3.magnitude(value) || 1), value)
    else Cartesian3.normalize(value, value)
  }

  const calculatePositionOnCurve = (u: number, result: Cartesian3): void => {
    const cu = Math.cos(u)
    const su = Math.sin(u)
    const quOverP = (q / p) * u
    const cs = Math.cos(quOverP)
    result.x = radius * (2 + cs) * 0.5 * cu
    result.y = radius * (2 + cs) * su * 0.5
    result.z = radius * Math.sin(quOverP) * 0.5
  }

  for (let i = 0; i <= tubularSegments; i += 1) {
    const u = (i / tubularSegments) * p * Math.PI * 2
    calculatePositionOnCurve(u, p1)
    calculatePositionOnCurve(u + 0.01, p2)
    Cartesian3.subtract(p2, p1, t)
    Cartesian3.add(p2, p1, n)
    Cartesian3.cross(t, n, b)
    Cartesian3.cross(b, t, n)
    normalize(b)
    normalize(n)
    for (let j = 0; j <= radialSegments; j += 1) {
      const v = (j / radialSegments) * Math.PI * 2
      const cx = -tube * Math.cos(v)
      const cy = tube * Math.sin(v)
      vertex.x = p1.x + (cx * n.x + cy * b.x)
      vertex.y = p1.y + (cx * n.y + cy * b.y)
      vertex.z = p1.z + (cx * n.z + cy * b.z)
      vertices.push(vertex.x, vertex.y, vertex.z)
      Cartesian3.subtract(vertex, p1, normal)
      normalize(normal)
      normals.push(normal.x, normal.y, normal.z)
    }
  }
  for (let j = 1; j <= tubularSegments; j += 1) {
    for (let i = 1; i <= radialSegments; i += 1) {
      const a = (radialSegments + 1) * (j - 1) + (i - 1)
      const bIndex = (radialSegments + 1) * j + (i - 1)
      const c = (radialSegments + 1) * j + i
      const d = (radialSegments + 1) * (j - 1) + i
      indices.push(a, bIndex, d, bIndex, c, d)
    }
  }
  const sourcePositions = sourceBufferNormals ? new Float32Array(vertices) : undefined
  const indexArray = new Uint16Array(indices)
  const normalArray = sourcePositions == null
    ? new Float32Array(normals)
    : computeSourceIndexedVertexNormals(sourcePositions, indexArray)
  return new Geometry({
    attributes: {
      position: new GeometryAttribute({
        // Cesium's Primitive pipeline only emits position3DHigh/Low for
        // DOUBLE positions; this is the carrier-side ECEF/RTE conversion.
        componentDatatype: ComponentDatatype.DOUBLE,
        componentsPerAttribute: 3,
        values: new Float64Array(sourcePositions ?? vertices)
      }),
      normal: new GeometryAttribute({
        componentDatatype: ComponentDatatype.FLOAT,
        componentsPerAttribute: 3,
        values: normalArray
      })
    } as any,
    indices: indexArray,
    primitiveType: PrimitiveType.TRIANGLES,
    // Three computes this sphere from the generated positions. Supplying the
    // same conservative result is required for Cesium's Primitive culling.
    boundingSphere: new BoundingSphere(Cartesian3.ZERO, radius * 1.5 + tube)
  })
}

function install(
  viewer: Viewer,
  geometry: Geometry | EllipsoidGeometry,
  modelMatrix: Matrix4,
  anchorPosition?: Cartesian3,
  initialMaterialMode: SourceStoryMaterialMode = 'physical'
): SourceCloudStoryGeometryInstallation {
  const localModelMatrix =
    anchorPosition == null
      ? undefined
      : Matrix4.multiply(
          Matrix4.inverseTransformation(Transforms.eastNorthUpToFixedFrame(anchorPosition), new Matrix4()),
          modelMatrix,
          new Matrix4()
        )
  const primitive = new Primitive({
    // Keep placement on one owner. Cesium folds a single instance matrix into
    // Primitive.modelMatrix without baking vertices; replacing it with only a
    // rebase delta would discard the original world placement after first draw.
    geometryInstances: new GeometryInstance({ geometry }),
    modelMatrix,
    appearance: createAppearance(initialMaterialMode),
    asynchronous: false,
    releaseGeometryInstances: true
  })
  viewer.scene.primitives.add(primitive)
  if (initialMaterialMode === 'vanilla-physical') {
    registerSourceDirectionalShadowCaster(primitive)
  }
  return {
    setShow(show: boolean): void {
      primitive.show = show
      viewer.scene.requestRender()
    },
    setAnchor(nextAnchorPosition: Cartesian3): void {
      if (localModelMatrix == null) return
      primitive.modelMatrix = Matrix4.multiply(
        Transforms.eastNorthUpToFixedFrame(nextAnchorPosition),
        localModelMatrix,
        new Matrix4()
      )
      viewer.scene.requestRender()
    },
    setMaterialMode(mode: SourceStoryMaterialMode): void {
      primitive.appearance = createAppearance(mode)
      viewer.scene.requestRender()
    },
    destroy(): void {
      if (!viewer.isDestroyed()) viewer.scene.primitives.remove(primitive)
    }
  }
}

/** Direct scene object from Clouds-WorldOriginRebasing.tsx. */
export function installSourceCloudOriginSphere(
  viewer: Viewer,
  anchorPosition: Cartesian3
): SourceCloudStoryGeometryInstallation {
  const anchor = Transforms.eastNorthUpToFixedFrame(anchorPosition)
  const modelMatrix = Matrix4.multiply(
    anchor,
    Matrix4.fromTranslation(new Cartesian3(0, 0, 0.5), new Matrix4()),
    new Matrix4()
  )
  return install(
    viewer,
    new EllipsoidGeometry({
      radii: new Cartesian3(0.5, 0.5, 0.5),
      stackPartitions: 128,
      slicePartitions: 128,
      vertexFormat: VertexFormat.POSITION_AND_NORMAL
    }),
    modelMatrix,
    anchorPosition
  )
}

/** Direct scene object from Clouds-Vanilla.tsx. */
export function installSourceCloudVanillaTorus(
  viewer: Viewer,
  anchorPosition: Cartesian3,
  materialMode: SourceStoryMaterialMode = 'vanilla-physical'
): SourceCloudStoryGeometryInstallation {
  return install(
    viewer,
    createTorusKnotGeometry(materialMode === 'basic'),
    Transforms.eastNorthUpToFixedFrame(anchorPosition),
    anchorPosition,
    materialMode
  )
}

/** Direct TorusKnot scene object from Atmosphere-Basic.tsx. */
export function installSourceAtmosphereBasicTorus(
  viewer: Viewer,
  anchorPosition: Cartesian3
): SourceCloudStoryGeometryInstallation {
  const anchor = Transforms.eastNorthUpToFixedFrame(anchorPosition)
  const modelMatrix = Matrix4.multiply(
    anchor,
    Matrix4.fromTranslation(new Cartesian3(0, 0, 20), new Matrix4()),
    new Matrix4()
  )
  return install(viewer, createTorusKnotGeometry(), modelMatrix, anchorPosition, 'basic')
}

/**
 * Direct carrier for Atmosphere-WorldOriginRebasing's 100×100 Plane and its
 * 1024² CanvasTexture radial alpha map. The 21 source color stops are produced
 * by Canvas itself, exactly as in the pinned Story.
 */
export function installSourceAtmosphereOriginPlane(
  viewer: Viewer,
  anchorPosition: Cartesian3
): SourceCloudStoryGeometryInstallation {
  const radius = 512
  const canvas = document.createElement('canvas')
  canvas.width = radius * 2
  canvas.height = radius * 2
  const context = canvas.getContext('2d')
  if (context == null) throw new Error('[CesiumEffects] 2D canvas is unavailable')
  const gradient = context.createRadialGradient(radius, radius, 0, radius, radius, radius)
  const sigma = 0.3
  const count = 20
  for (let index = 0; index <= count; index += 1) {
    const x = index / count
    const y = Math.exp(-(x ** 2) / (2 * sigma * sigma))
    const color = Math.round(y * 255)
    gradient.addColorStop(x, `rgb(${color}, ${color}, ${color})`)
  }
  context.fillStyle = gradient
  context.fillRect(0, 0, radius * 2, radius * 2)

  const halfSize = 50
  const geometry = new Geometry({
    attributes: {
      position: new GeometryAttribute({
        componentDatatype: ComponentDatatype.DOUBLE,
        componentsPerAttribute: 3,
        values: new Float64Array([
          -halfSize, -halfSize, 0,
          halfSize, -halfSize, 0,
          halfSize, halfSize, 0,
          -halfSize, halfSize, 0
        ])
      }),
      normal: new GeometryAttribute({
        componentDatatype: ComponentDatatype.FLOAT,
        componentsPerAttribute: 3,
        values: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1])
      }),
      st: new GeometryAttribute({
        componentDatatype: ComponentDatatype.FLOAT,
        componentsPerAttribute: 2,
        values: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1])
      })
    } as any,
    indices: new Uint16Array([0, 1, 2, 0, 2, 3]),
    primitiveType: PrimitiveType.TRIANGLES,
    boundingSphere: new BoundingSphere(Cartesian3.ZERO, Math.SQRT2 * halfSize)
  })
  const material = new Material({
    fabric: {
      type: 'SourceOriginRebasingPlane',
      uniforms: { alphaMap: canvas },
      source: `
czm_material czm_getMaterial(czm_materialInput materialInput) {
  czm_material material = czm_getDefaultMaterial(materialInput);
  float alpha = texture(alphaMap, materialInput.st).g;
  material.diffuse = vec3(1.0);
  material.alpha = alpha;
  return material;
}`
    },
    // The reference transparent material keeps depthWrite=true. The Cesium
    // carrier writes only depth in the scene pass and sends diffuse/alpha to
    // the custom source-light GBuffer, avoiding Cesium's own phong lighting.
    translucent: false
  })
  const planeVertexShader = /* glsl */ `
in vec3 position3DHigh;
in vec3 position3DLow;
in vec3 normal;
in vec2 st;
in float batchId;
out vec3 v_sourceNormalEC;
out vec3 v_sourcePositionEC;
out vec2 v_sourcePbr;
out vec2 v_sourceSt;
void main() {
  vec4 position = czm_computePosition();
  v_sourceNormalEC = normalize(czm_normal * normal);
  v_sourcePositionEC = (czm_modelViewRelativeToEye * position).xyz;
  v_sourcePbr = vec2(0.0, 1.0);
  v_sourceSt = st;
  gl_Position = czm_modelViewProjectionRelativeToEye * position;
}`
  const planeFragmentShader = /* glsl */ `
#define SOURCE_GBUFFER_STORY 1
#define SOURCE_LAMBERT_STORY 1
#define SOURCE_MATERIAL_MODE 0
precision highp float;
in vec3 v_sourceNormalEC;
in vec3 v_sourcePositionEC;
in vec2 v_sourcePbr;
in vec2 v_sourceSt;
void main() {
  czm_materialInput materialInput;
  materialInput.normalEC = v_sourceNormalEC;
  materialInput.positionToEyeEC = -v_sourcePositionEC;
  materialInput.st = v_sourceSt;
  czm_material material = czm_getMaterial(materialInput);
  vec4 renderColor = vec4(material.diffuse, material.alpha);
  out_FragColor = renderColor;
}`
  const primitive = new Primitive({
    geometryInstances: new GeometryInstance({
      geometry,
      modelMatrix: Transforms.eastNorthUpToFixedFrame(anchorPosition)
    }),
    appearance: new Appearance({
      material,
      translucent: false,
      closed: false,
      vertexShaderSource: planeVertexShader,
      fragmentShaderSource: planeFragmentShader,
      renderState: {
        depthTest: { enabled: true },
        depthMask: true,
        blending: BlendingState.DISABLED,
        colorMask: { red: false, green: false, blue: false, alpha: false }
      }
    }),
    asynchronous: false,
    releaseGeometryInstances: true
  })
  viewer.scene.primitives.add(primitive)
  const inverseInitialAnchor = Matrix4.inverseTransformation(
    Transforms.eastNorthUpToFixedFrame(anchorPosition),
    new Matrix4()
  )
  return {
    setAnchor(nextAnchorPosition: Cartesian3): void {
      primitive.modelMatrix = Matrix4.multiply(
        Transforms.eastNorthUpToFixedFrame(nextAnchorPosition),
        inverseInitialAnchor,
        new Matrix4()
      )
      viewer.scene.requestRender()
    },
    destroy(): void {
      if (!viewer.isDestroyed()) viewer.scene.primitives.remove(primitive)
    }
  }
}

/** Direct debug box from Clouds-Basic.tsx. */
export function installSourceCloudBasicDebugBox(
  viewer: Viewer,
  anchorPosition: Cartesian3
): SourceCloudStoryGeometryInstallation {
  const anchor = Transforms.eastNorthUpToFixedFrame(anchorPosition)
  const rotationX = Matrix3.fromRotationX(Math.PI / 4)
  const rotationY = Matrix3.fromRotationY(Math.PI / 4)
  const rotation = Matrix3.multiply(rotationY, rotationX, new Matrix3())
  const local = Matrix4.fromRotationTranslation(
    rotation,
    new Cartesian3(1000, -2000, 1000),
    new Matrix4()
  )
  const modelMatrix = Matrix4.multiply(anchor, local, new Matrix4())
  const installation = install(
    viewer,
    BoxGeometry.fromDimensions({
      dimensions: new Cartesian3(2000, 2000, 2000),
      vertexFormat: VertexFormat.POSITION_AND_NORMAL
    }),
    modelMatrix,
    anchorPosition,
    'basic'
  )
  installation.setShow?.(false)
  return installation
}
