// Direct ports of storybook/src/atmosphere/helpers/DataTextureViewer.tsx and
// Data3DTextureViewer.tsx. Only the Cesium viewport varying/output names differ.

export const sourceColorSpace = /* glsl */ `
vec4 sRGBTransferOETF(in vec4 value) {
  return vec4(mix(
    // Turbo can undershoot zero. Keep pow defined even in the unused branch.
    pow(max(value.rgb, vec3(0.0)), vec3(0.41666)) * 1.055 - vec3(0.055),
    value.rgb * 12.92,
    vec3(lessThanEqual(value.rgb, vec3(0.0031308)))
  ), value.a);
}
vec4 linearToOutputTexel(in vec4 value) {
  return sRGBTransferOETF(value);
}
`

export const SOURCE_DATA_TEXTURE_VIEWER_SHADER = /* glsl */ `
precision highp float;
precision highp sampler2D;

in vec2 v_textureCoordinates;
uniform vec2 resolution;
uniform vec2 size;
uniform float zoom;
uniform sampler2D inputTexture;
uniform bool gammaCorrect;
uniform float valueScale;
${sourceColorSpace}

void main() {
  vec2 scale = resolution / size / zoom;
  vec2 uv = v_textureCoordinates * scale + (1.0 - scale) * 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    discard;
  }
  vec4 color = vec4(texture(inputTexture, uv).rgb * valueScale, 1.0);
  out_FragColor = gammaCorrect ? linearToOutputTexel(color) : color;
}
`

export const SOURCE_DATA_3D_TEXTURE_VIEWER_SHADER = /* glsl */ `
precision highp float;
precision highp sampler3D;

in vec2 v_textureCoordinates;
uniform vec2 resolution;
uniform vec3 size;
uniform float zoom;
uniform int columns;
uniform sampler3D inputTexture;
uniform bool gammaCorrect;
uniform float valueScale;
${sourceColorSpace}

void main() {
  vec2 uv = vec2(v_textureCoordinates.x, 1.0 - v_textureCoordinates.y)
    * resolution / size.xy / zoom;
  ivec2 xy = ivec2(uv);
  if (xy.x >= columns) {
    discard;
  }
  int index = xy.y * columns + xy.x % columns;
  if (index >= int(size.z)) {
    discard;
  }
  vec3 uvw = vec3(fract(uv), (float(index) + 0.5) / size.z);
  vec4 color = vec4(texture(inputTexture, uvw).rgb * valueScale, 1.0);
  out_FragColor = gammaCorrect ? linearToOutputTexel(color) : color;
}
`
