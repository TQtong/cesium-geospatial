/**
 * Cesium fullscreen carrier for the Three Environment background in
 * storybook/src/effects/LensFlare-Basic.tsx. `equirectUv` and the two sampling
 * paths come from Three r184 common / WebGLCubeRenderTarget / backgroundCube.
 * Only ray reconstruction and GLSL carrier syntax change.
 */
const RAY_CARRIER = `
precision highp float;
uniform mat4 inverseProjectionMatrix;
uniform mat4 inverseViewMatrix;
in vec2 v_textureCoordinates;
vec3 sourceWorldRay() {
  // A finite interior clip point avoids the far-plane w=0 precision trap.
  // All consumers are perspective cameras: the homogeneous divisor cancels.
  vec4 view = inverseProjectionMatrix * vec4(v_textureCoordinates * 2.0 - 1.0, 0.0, 1.0);
  return normalize(mat3(inverseViewMatrix) * view.xyz);
}
`

export const SOURCE_LENS_FLARE_HDRI_SHADER = `${RAY_CARRIER}
uniform samplerCube environmentCubeMap;
uniform mat3 environmentWorldToLocal;
void main() {
  vec3 sourceDirection = normalize(environmentWorldToLocal * sourceWorldRay());
  // Generated render-target cubemaps do not receive Three's image-cube X flip.
  // Story backgroundRotation=identity and backgroundIntensity=1; HDR stays linear.
  out_FragColor = texture(environmentCubeMap, sourceDirection);
}`
