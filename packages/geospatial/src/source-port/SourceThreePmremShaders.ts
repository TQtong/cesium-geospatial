/**
 * Direct shader port from three@0.184.0:
 * - src/extras/PMREMGenerator.js
 * - src/renderers/shaders/ShaderChunk/cube_uv_reflection_fragment.glsl.js
 *
 * Only the WebGL2 carrier syntax changes (`in/out`, `texture`,
 * `out_FragColor`). Direction mapping, atlas layout, VNDF sequence, sample
 * count and filtering equations are unchanged.
 */

export const SOURCE_THREE_PMREM_VERTEX_SHADER = `
precision mediump float;
precision mediump int;

in vec3 position;
in vec2 uv;
in float faceIndex;
out vec3 vOutputDirection;

vec3 getDirection(vec2 sourceUv, float face) {
  sourceUv = 2.0 * sourceUv - 1.0;
  vec3 direction = vec3(sourceUv, 1.0);
  if (face == 0.0) {
    direction = direction.zyx;
  } else if (face == 1.0) {
    direction = direction.xzy;
    direction.xz *= -1.0;
  } else if (face == 2.0) {
    direction.x *= -1.0;
  } else if (face == 3.0) {
    direction = direction.zyx;
    direction.xz *= -1.0;
  } else if (face == 4.0) {
    direction = direction.xzy;
    direction.xy *= -1.0;
  } else if (face == 5.0) {
    direction.z *= -1.0;
  }
  return direction;
}

void main() {
  vOutputDirection = getDirection(uv, faceIndex);
  gl_Position = vec4(position, 1.0);
}
`

export const SOURCE_THREE_CUBEMAP_TO_CUBEUV_SHADER = `
precision mediump float;
precision mediump int;

uniform float flipEnvMap;
uniform samplerCube envMap;
in vec3 vOutputDirection;

void main() {
  out_FragColor = texture(envMap, vec3(flipEnvMap * vOutputDirection.x, vOutputDirection.yz));
}
`

export const SOURCE_THREE_CUBE_UV_CHUNK = `
#define cubeUV_minMipLevel 4.0
#define cubeUV_minTileSize 16.0

float getFace(vec3 direction) {
  vec3 absDirection = abs(direction);
  float face = -1.0;
  if (absDirection.x > absDirection.z) {
    if (absDirection.x > absDirection.y)
      face = direction.x > 0.0 ? 0.0 : 3.0;
    else
      face = direction.y > 0.0 ? 1.0 : 4.0;
  } else {
    if (absDirection.z > absDirection.y)
      face = direction.z > 0.0 ? 2.0 : 5.0;
    else
      face = direction.y > 0.0 ? 1.0 : 4.0;
  }
  return face;
}

vec2 getUV(vec3 direction, float face) {
  vec2 sourceUv;
  if (face == 0.0) {
    sourceUv = vec2(direction.z, direction.y) / abs(direction.x);
  } else if (face == 1.0) {
    sourceUv = vec2(-direction.x, -direction.z) / abs(direction.y);
  } else if (face == 2.0) {
    sourceUv = vec2(-direction.x, direction.y) / abs(direction.z);
  } else if (face == 3.0) {
    sourceUv = vec2(-direction.z, direction.y) / abs(direction.x);
  } else if (face == 4.0) {
    sourceUv = vec2(-direction.x, direction.z) / abs(direction.y);
  } else {
    sourceUv = vec2(direction.x, direction.y) / abs(direction.z);
  }
  return 0.5 * (sourceUv + 1.0);
}

vec3 bilinearCubeUV(sampler2D envMap, vec3 direction, float mipInt) {
  float face = getFace(direction);
  float filterInt = max(cubeUV_minMipLevel - mipInt, 0.0);
  mipInt = max(mipInt, cubeUV_minMipLevel);
  float faceSize = exp2(mipInt);
  highp vec2 sourceUv = getUV(direction, face) * (faceSize - 2.0) + 1.0;
  if (face > 2.0) {
    sourceUv.y += faceSize;
    face -= 3.0;
  }
  sourceUv.x += face * faceSize;
  sourceUv.x += filterInt * 3.0 * cubeUV_minTileSize;
  sourceUv.y += 4.0 * (exp2(CUBEUV_MAX_MIP) - faceSize);
  sourceUv.x *= CUBEUV_TEXEL_WIDTH;
  sourceUv.y *= CUBEUV_TEXEL_HEIGHT;
  return texture(envMap, sourceUv).rgb;
}

#define cubeUV_r0 1.0
#define cubeUV_m0 -2.0
#define cubeUV_r1 0.8
#define cubeUV_m1 -1.0
#define cubeUV_r4 0.4
#define cubeUV_m4 2.0
#define cubeUV_r5 0.305
#define cubeUV_m5 3.0
#define cubeUV_r6 0.21
#define cubeUV_m6 4.0

float roughnessToMip(float roughness) {
  float mip = 0.0;
  if (roughness >= cubeUV_r1) {
    mip = (cubeUV_r0 - roughness) * (cubeUV_m1 - cubeUV_m0) / (cubeUV_r0 - cubeUV_r1) + cubeUV_m0;
  } else if (roughness >= cubeUV_r4) {
    mip = (cubeUV_r1 - roughness) * (cubeUV_m4 - cubeUV_m1) / (cubeUV_r1 - cubeUV_r4) + cubeUV_m1;
  } else if (roughness >= cubeUV_r5) {
    mip = (cubeUV_r4 - roughness) * (cubeUV_m5 - cubeUV_m4) / (cubeUV_r4 - cubeUV_r5) + cubeUV_m4;
  } else if (roughness >= cubeUV_r6) {
    mip = (cubeUV_r5 - roughness) * (cubeUV_m6 - cubeUV_m5) / (cubeUV_r5 - cubeUV_r6) + cubeUV_m5;
  } else {
    mip = -2.0 * log2(1.16 * roughness);
  }
  return mip;
}

vec4 textureCubeUV(sampler2D envMap, vec3 sampleDir, float roughness) {
  float mip = clamp(roughnessToMip(roughness), cubeUV_m0, CUBEUV_MAX_MIP);
  float mipF = fract(mip);
  float mipInt = floor(mip);
  vec3 color0 = bilinearCubeUV(envMap, sampleDir, mipInt);
  if (mipF == 0.0) return vec4(color0, 1.0);
  vec3 color1 = bilinearCubeUV(envMap, sampleDir, mipInt + 1.0);
  return vec4(mix(color0, color1, mipF), 1.0);
}
`

export function createSourceThreePmremGgxShader(): string {
  return `
precision highp float;
precision highp int;

#define GGX_SAMPLES 256
#define CUBEUV_TEXEL_WIDTH ${1 / 336}
#define CUBEUV_TEXEL_HEIGHT ${1 / 256}
#define CUBEUV_MAX_MIP 6.0

in vec3 vOutputDirection;
uniform sampler2D envMap;
uniform float roughness;
uniform float mipInt;

${SOURCE_THREE_CUBE_UV_CHUNK}

#define PI 3.14159265359

float radicalInverse_VdC(uint bits) {
  bits = (bits << 16u) | (bits >> 16u);
  bits = ((bits & 0x55555555u) << 1u) | ((bits & 0xAAAAAAAAu) >> 1u);
  bits = ((bits & 0x33333333u) << 2u) | ((bits & 0xCCCCCCCCu) >> 2u);
  bits = ((bits & 0x0F0F0F0Fu) << 4u) | ((bits & 0xF0F0F0F0u) >> 4u);
  bits = ((bits & 0x00FF00FFu) << 8u) | ((bits & 0xFF00FF00u) >> 8u);
  return float(bits) * 2.3283064365386963e-10;
}

vec2 hammersley(uint i, uint N) {
  return vec2(float(i) / float(N), radicalInverse_VdC(i));
}

vec3 importanceSampleGGX_VNDF(vec2 Xi, vec3 V, float sourceRoughness) {
  float alpha = sourceRoughness * sourceRoughness;
  vec3 T1 = vec3(1.0, 0.0, 0.0);
  vec3 T2 = cross(V, T1);
  float r = sqrt(Xi.x);
  float phi = 2.0 * PI * Xi.y;
  float t1 = r * cos(phi);
  float t2 = r * sin(phi);
  float s = 0.5 * (1.0 + V.z);
  t2 = (1.0 - s) * sqrt(1.0 - t1 * t1) + s * t2;
  vec3 Nh = t1 * T1 + t2 * T2 + sqrt(max(0.0, 1.0 - t1 * t1 - t2 * t2)) * V;
  return normalize(vec3(alpha * Nh.x, alpha * Nh.y, max(0.0, Nh.z)));
}

void main() {
  vec3 N = normalize(vOutputDirection);
  vec3 V = N;
  vec3 prefilteredColor = vec3(0.0);
  float totalWeight = 0.0;
  if (roughness < 0.001) {
    out_FragColor = vec4(bilinearCubeUV(envMap, N, mipInt), 1.0);
    return;
  }
  vec3 up = abs(N.z) < 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  vec3 tangent = normalize(cross(up, N));
  vec3 bitangent = cross(N, tangent);
  for (uint i = 0u; i < uint(GGX_SAMPLES); i++) {
    vec2 Xi = hammersley(i, uint(GGX_SAMPLES));
    vec3 H_tangent = importanceSampleGGX_VNDF(Xi, vec3(0.0, 0.0, 1.0), roughness);
    vec3 H = normalize(tangent * H_tangent.x + bitangent * H_tangent.y + N * H_tangent.z);
    vec3 L = normalize(2.0 * dot(V, H) * H - V);
    float NdotL = max(dot(N, L), 0.0);
    if (NdotL > 0.0) {
      vec3 sampleColor = bilinearCubeUV(envMap, L, mipInt);
      prefilteredColor += sampleColor * NdotL;
      totalWeight += NdotL;
    }
  }
  if (totalWeight > 0.0) prefilteredColor /= totalWeight;
  out_FragColor = vec4(prefilteredColor, 1.0);
}
`
}
