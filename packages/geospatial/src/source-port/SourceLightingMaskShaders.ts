import sourceLightingMask from '../vendor/three-geospatial/atmosphere/shaders/lightingMask.frag?raw'

/**
 * Port of atmosphere/shaders/lightingMask.frag to Cesium's R32F eye distances.
 * Zero is the empty-distance sentinel, equivalent to source maximum depth.
 * Source ShaderPass receives a null color input (r184's zero-RGBA texture),
 * so keep writes zero over the white clear performed by PvsLightingMaskPass.
 */
export function createSourceLightingMaskShader(inverted: boolean): string {
  const adapted = sourceLightingMask
    .replace('#include <common>', '')
    .replace('#include <packing>', '')
    .replace('#include "core/depth"', '')
    .replace('uniform sampler2D inputBuffer;', '')
    .replace('varying vec2 vUv;', 'in vec2 v_textureCoordinates;\n#define vUv v_textureCoordinates')
    .replace(/texture2D\(/g, 'texture(')
    .replace(
      /reverseLogDepth\(texture\(depthBuffer0, vUv\)\.r, cameraNearFar\.x, cameraNearFar\.y\)/g,
      'texture(depthBuffer0, vUv).r'
    )
    .replace(
      /reverseLogDepth\(texture\(depthBuffer1, vUv\)\.r, cameraNearFar\.x, cameraNearFar\.y\)/g,
      'texture(depthBuffer1, vUv).r'
    )
    .replace('bool isMaxDepth = depth.x == 1.0;', 'bool isMaxDepth = depth.x == 0.0;')
    // Preserve the source's fixed null-input value without a dummy GPU texture.
    .replace('gl_FragColor = texture(inputBuffer, vUv);', 'out_FragColor = vec4(0.0);')

  return /* glsl */ `#version 300 es
precision highp float;

#define DEPTH_PACKING_0 0
#define DEPTH_PACKING_1 0
#define DEPTH_TEST_STRATEGY 2
// A missing selection represents maximum depth, not a surface at distance zero.
#define depthTest(d0, d1) ((d1) > 0.0 && (d0) >= (d1))

layout(location = 0) out vec4 out_FragColor;
float orthographicDepthToViewZ(float depth, float nearValue, float farValue) {
  return depth + nearValue * 0.0 + farValue * 0.0;
}

${adapted.replace('uniform bool inverted;', `#define inverted ${inverted ? 'true' : 'false'}`)}
`
}
