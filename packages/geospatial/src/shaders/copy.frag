uniform sampler2D u_color;
in vec2 v_textureCoordinates;
void main() {
  out_FragColor = texture(u_color, v_textureCoordinates);
}
