const SOURCE_SRGB_OUTPUT = `
vec4 sRGBTransferOETF(in vec4 value) {
  return vec4(
    mix(
      pow(value.rgb, vec3(0.41666)) * 1.055 - vec3(0.055),
      value.rgb * 12.92,
      vec3(lessThanEqual(value.rgb, vec3(0.0031308)))
    ),
    value.a
  );
}
vec4 linearToOutputTexel(vec4 value) { return sRGBTransferOETF(value); }
`

/** Direct fragment shader from ProceduralTextureViewer.tsx. */
export const SOURCE_PROCEDURAL_TEXTURE_VIEWER_SHADER = `
precision highp float;
precision highp sampler2D;

in vec2 v_textureCoordinates;
#define vUv v_textureCoordinates

uniform vec2 resolution;
uniform vec2 size;
uniform sampler2D inputTexture;
uniform bool gammaCorrect;

${SOURCE_SRGB_OUTPUT}

void main() {
  vec2 scale = resolution / size;
  vec2 uv = vUv * scale + (1.0 - scale) * 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    discard;
  }

  vec4 coord = vec4(uv, uv - 0.5) * 2.0;
  vec4 color;
  if (uv.y > 0.5) {
    if (uv.x < 0.5) {
      color = vec4(vec3(texture(inputTexture, coord.xw).r), 1.0);
    } else {
      color = vec4(vec3(texture(inputTexture, coord.zw).g), 1.0);
    }
  } else {
    if (uv.x < 0.5) {
      color = vec4(vec3(texture(inputTexture, coord.xy).b), 1.0);
    } else {
      color = vec4(vec3(texture(inputTexture, coord.zy).a), 1.0);
    }
  }
  out_FragColor = gammaCorrect ? linearToOutputTexel(color) : color;
}
`

/** Direct fragment shader from Procedural3DTextureViewer.tsx. */
export const SOURCE_PROCEDURAL_3D_TEXTURE_VIEWER_SHADER = `
precision highp float;
precision highp sampler3D;

in vec2 v_textureCoordinates;
#define vUv v_textureCoordinates

uniform vec2 resolution;
uniform float size;
uniform int columns;
uniform sampler3D inputTexture;
uniform bool gammaCorrect;

${SOURCE_SRGB_OUTPUT}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y) * resolution / size;
  ivec2 xy = ivec2(uv);
  if (xy.x >= columns) {
    discard;
  }
  int index = xy.y * columns + xy.x % columns;
  if (index >= int(size)) {
    discard;
  }
  vec3 uvw = vec3(fract(uv), (float(index)) / size);
  vec4 color = vec4(vec3(texture(inputTexture, uvw).r), 1.0);
  out_FragColor = gammaCorrect ? linearToOutputTexel(color) : color;
}
`
