import sourcePacking from '../vendor/three-geospatial/core/shaders/packing.glsl?raw'

/**
 * three@0.184.0 lights_pars_begin::shGetIrradianceAt, verbatim function body.
 * MIT; the renderer itself is not imported. SkyLightProbe supplies this array
 * in Cesium ECEF coordinates rather than a Three scene's local world frame.
 */
export const SOURCE_LIGHT_PROBE_IRRADIANCE = /* glsl */ `
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {

	// normal is assumed to have unit length

	float x = normal.x, y = normal.y, z = normal.z;

	// band 0
	vec3 result = shCoefficients[ 0 ] * 0.886227;

	// band 1
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;

	// band 2
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );

	return result;

}
`

/**
 * Source MeshLambertMaterial's direct/indirect diffuse operations, expressed
 * over Cesium GBuffer normals. No Aerial LUT sampling or position reconstruction
 * belongs here: both light colors were evaluated at the source fixed anchor.
 */
export const SOURCE_LAMBERT_LIGHT_SHADER = /* glsl */ `
precision highp float;
uniform sampler2D inputBuffer;
uniform sampler2D normalBuffer;
uniform sampler2D distanceBuffer;
uniform mat4 inverseViewMatrix;
uniform vec3 sunDirection;
uniform vec3 sourceSunLightColor;
uniform vec3 sourceSkyLightCoefficients[9];
uniform float sourceSunLightEnabled;
uniform float sourceSkyLightEnabled;
in vec2 v_textureCoordinates;
${sourcePacking}
${SOURCE_LIGHT_PROBE_IRRADIANCE}
void main() {
  vec4 inputColor = texture(inputBuffer, v_textureCoordinates);
  if (texture(distanceBuffer, v_textureCoordinates).r <= 1e-6) {
    out_FragColor = inputColor;
    return;
  }
  vec3 normalEC = unpackVec2ToNormal(texture(normalBuffer, v_textureCoordinates).xy);
  vec3 normal = normalize(mat3(inverseViewMatrix) * normalEC);
  // BRDF_Lambert + RE_Direct_Lambert + RE_IndirectDiffuse_Lambert, r184.
  vec3 diffuse = 0.3183098861837907 * inputColor.rgb;
  float dotNL = clamp(dot(normal, sunDirection), 0.0, 1.0);
  vec3 directDiffuse = (dotNL * sourceSunLightColor) * diffuse;
  vec3 indirectDiffuse = shGetIrradianceAt(normal, sourceSkyLightCoefficients) * diffuse;
  out_FragColor = vec4(
    directDiffuse * sourceSunLightEnabled + indirectDiffuse * sourceSkyLightEnabled,
    inputColor.a
  );
}
`
