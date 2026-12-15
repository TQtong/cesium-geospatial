precision highp float;
precision highp sampler3D;
uniform sampler3D u_texture;
uniform float u_slice;
in vec2 v_textureCoordinates;
void main() {
  vec4 value = texture(u_texture, vec3(v_textureCoordinates, u_slice));
  out_FragColor = vec4(value.rgb, 1.0);
}
