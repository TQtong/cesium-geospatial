/**
 * Direct port of postprocessing 6.39.1 LUT3DEffect's default 3D LUT path.
 *
 * The source effect declares SRGBColorSpace as its input color space. The
 * EffectPass therefore inserts sRGBTransferOETF before applyLUT and
 * sRGBToLinear after it. HaldLUT does not enable tetrahedral interpolation,
 * so the sampler remains linear and this path uses texture(sampler3D, uvw).
 */
export const SOURCE_HALD_CLUT_SHADER = `
precision highp float;
uniform sampler2D inputBuffer;
uniform lowp sampler3D lut;
uniform vec3 scale;
uniform vec3 offset;
in vec2 v_textureCoordinates;

vec4 sRGBTransferOETF(in vec4 value) {
  return vec4(mix(
    pow(value.rgb, vec3(0.41666)) * 1.055 - vec3(0.055),
    value.rgb * 12.92,
    vec3(lessThanEqual(value.rgb, vec3(0.0031308)))
  ), value.a);
}

vec4 sRGBToLinear(const in vec4 value) {
  return vec4(mix(
    pow(value.rgb * 0.9478672986 + vec3(0.0521327014), vec3(2.4)),
    value.rgb * 0.0773993808,
    vec3(lessThanEqual(value.rgb, vec3(0.04045)))
  ), value.a);
}

vec4 applyLUT(const in vec3 rgb) {
  return texture(lut, rgb);
}

void main() {
  vec4 inputColor = texture(inputBuffer, v_textureCoordinates);
  vec3 c = sRGBTransferOETF(inputColor).rgb;
  c = applyLUT(scale * c + offset).rgb;
  out_FragColor = sRGBToLinear(vec4(c, inputColor.a));
}`
