import { replaceExactlyOnce } from './SourceShaderPatch'

/**
 * Bruneton 的 rho² = r² - R²。直接使用以 km 表示的 float 半径会把近地高度
 * 量化为约 0.49 m。为有限线段生成带 rho² 的来源重载，天空仍用原始函数。
 */
function finiteLookups(source: string): string {
  function overload(signature: string): string {
    const start = source.indexOf(signature)
    const end = source.indexOf('\n}', start)
    if (start < 0 || end < 0) throw new Error('[CesiumEffects] missing Bruneton lookup: ' + signature)
    return replaceExactlyOnce(source.slice(start, end + 2), signature, signature + 'const Area rho2, ', signature)
  }
  const rho = 'SafeSqrt(r * r - atmosphere.bottom_radius * atmosphere.bottom_radius)'
  const transmissionUv = replaceExactlyOnce(overload('vec2 GetTransmittanceTextureUvFromRMu('),
    rho, 'SafeSqrt(rho2)', 'transmittance radius')
  const transmission = overload('DimensionlessSpectrum GetTransmittanceToTopAtmosphereBoundary(')
    .replace('GetTransmittanceTextureUvFromRMu(atmosphere', 'GetTransmittanceTextureUvFromRMu(rho2, atmosphere')
    .replace('texture(transmittance_texture, uv)', 'textureLod(transmittance_texture, uv, 0.0)')
  const segment = overload('DimensionlessSpectrum GetTransmittance(')
    .replace('Number mu_d =', 'Area endRho2 = sourceRayRho2(rho2, r, mu, d);\n  Number mu_d =')
    .replace(/atmosphere, transmittance_texture, r_d,/gu, 'endRho2, atmosphere, transmittance_texture, r_d,')
    .replace(/atmosphere, transmittance_texture, r,/gu, 'rho2, atmosphere, transmittance_texture, r,')
  const sun = overload('DimensionlessSpectrum GetTransmittanceToSun(')
    .replace('-sqrt(max(1.0 - sin_theta_h * sin_theta_h, 0.0))', '-SafeSqrt(rho2) / r')
    .replace('atmosphere, transmittance_texture, r, mu_s', 'rho2, atmosphere, transmittance_texture, r, mu_s')
  const scatteringUv = replaceExactlyOnce(overload('vec4 GetScatteringTextureUvwzFromRMuMuSNu('),
    rho, 'SafeSqrt(rho2)', 'scattering radius')
    .replace('r_mu * r_mu - r * r + atmosphere.bottom_radius * atmosphere.bottom_radius', 'r_mu * r_mu - rho2')
    .replace('Length d = -r_mu - SafeSqrt(discriminant);',
      'Length d = rho2 > 0.0 ? rho2 / (-r_mu + SafeSqrt(discriminant)) : 0.0;')
    .replace('Length d_min = r - atmosphere.bottom_radius;', 'Length d_min = rho2 / (r + atmosphere.bottom_radius);')
  const scattering = ['GetCombinedScattering', 'GetScattering'].map(name =>
    overload('IrradianceSpectrum ' + name + '(')
      .replace('GetScatteringTextureUvwzFromRMuMuSNu(', 'GetScatteringTextureUvwzFromRMuMuSNu(rho2, ')
      .replace(/texture\(((?:single_mie_)?scattering_texture, uvw[01])\)/gu, 'textureLod($1, 0.0)')
  )
  return [transmissionUv, transmission, segment, sun, scatteringUv, ...scattering].join('\n')
}

/** 复用 Bruneton 预计算的密度、积分核及 50 段梯形积分，仅将上限改为可见线段长度。 */
function finiteScatteringIntegral(precompute: string): string {
  const include = (start: string, end: string) => {
    const a = precompute.indexOf(start)
    const b = precompute.indexOf(end, a)
    if (a < 0 || b < 0) throw new Error('[CesiumEffects] missing Bruneton integrand: ' + start)
    return precompute.slice(a, b)
  }
  const density = include('Number GetLayerDensity(', 'Length ComputeOpticalLengthToTopAtmosphereBoundary(')
  const single = include('void ComputeSingleScattering(', 'void GetRMuMuSNuFromScatteringTextureUvwz(')
  const multiple = include('RadianceSpectrum ComputeMultipleScattering(', 'RadianceDensitySpectrum ComputeScatteringDensityTexture(')
  const intervals = 'const int SAMPLE_COUNT = 50;'
  if (!single.includes(intervals) || !multiple.includes(intervals)) {
    throw new Error('[CesiumEffects] incompatible Bruneton integration intervals')
  }
  // Fused port of ComputeSingleScattering and ComputeMultipleScattering
  // (Bruneton, precompute.glsl). Tiles have no shadow-length volume, so the
  // two trapezoidal rules share their sample positions and view transmittance.
  return density + /* glsl */ `
uniform highp sampler3D sourceScatteringDensity;
void sourceFiniteScattering(const Length segmentLength, const AtmosphereParameters atmosphere,
    const TransmittanceTexture transmittance_texture, Length r, Number mu, Number mu_s,
    Number nu, bool ground, out IrradianceSpectrum rayleigh, out IrradianceSpectrum mie,
    out RadianceSpectrum multiple) {
  ${intervals}
  Length dx = segmentLength / Number(SAMPLE_COUNT);
  vec3 rayleigh_sum = vec3(0.0), mie_sum = vec3(0.0), multiple_sum = vec3(0.0);
  for (int i = 0; i <= SAMPLE_COUNT; ++i) {
    Length d_i = Number(i) * dx;
    Area rho2 = sourceRayRho2(sourceOriginRho2, r, mu, d_i);
    Length r_i = ClampRadius(atmosphere, sqrt(rho2 + atmosphere.bottom_radius * atmosphere.bottom_radius));
    Length h_i = rho2 / (r_i + atmosphere.bottom_radius);
    Number mu_i = ClampCosine((r * mu + d_i) / r_i);
    Number mu_s_i = ClampCosine((r * mu_s + d_i * nu) / r_i);
    Number weight = (i == 0 || i == SAMPLE_COUNT) ? 0.5 : 1.0;
    vec3 viewT = weight * GetTransmittance(sourceOriginRho2, atmosphere,
        transmittance_texture, r, mu, d_i, ground);
    vec3 sunT = viewT * GetTransmittanceToSun(rho2, atmosphere, transmittance_texture, r_i, mu_s_i);
    rayleigh_sum += sunT * GetProfileDensity(atmosphere.rayleigh_density, h_i);
    mie_sum += sunT * GetProfileDensity(atmosphere.mie_density, h_i);
    multiple_sum += viewT * GetScattering(rho2, atmosphere, sourceScatteringDensity,
        r_i, mu_i, mu_s_i, nu, ground);
  }
  rayleigh = rayleigh_sum * dx * atmosphere.solar_irradiance * atmosphere.rayleigh_scattering;
  mie = mie_sum * dx * atmosphere.solar_irradiance * atmosphere.mie_scattering;
  multiple = multiple_sum * dx;
}
`
}

// 高度和可见距离独立于 ECEF 大坐标。以实际可见线段的最低点修正大气
// 坐标，避免把低于参考椭球面的树、楼面错误裁剪到球背面的交点。
const finiteRay = /* glsl */ `
uniform float sourceCameraHeight;
Direction sourceEyeRay;
Length sourceEyeLength;
Length sourceEyeHeight;
Area sourceOriginRho2;

Area sourceRayRho2(Area rho2, Length r, Number mu, Length d) {
  return max(0.0, rho2 + d * (2.0 * r * mu + d));
}

// A visible tile may be below the reference ellipsoid. Apply the same
// altitude correction to both ends so the segment fits in the LUT domain.
Position sourceAtmosphereOrigin(Position camera, Length radius, Length closest) {
  float b = dot(camera, sourceEyeRay);
  sourceOriginRho2 = sourceEyeHeight * (2.0 * radius + sourceEyeHeight);
  float delta = sourceOriginRho2 + closest * (2.0 * b + closest);
  if (delta >= 0.0) return camera;
  Position foot = camera + closest * sourceEyeRay;
  float r = length(foot);
  float lift = -delta / (radius + r);
  camera += foot * (lift / max(r, 1e-6));
  // After lifting, the foot lies on the bottom sphere (rho² at closest = 0).
  sourceOriginRho2 = max(0.0, -closest * (2.0 * dot(camera, sourceEyeRay) + closest));
  return camera;
}
`

/**
 * three-geospatial#120。地平线两侧的 LUT 积分终点不同，只能插值各侧做完
 * 端点差分的结果。近距离的各阶散射差分都会丢失精度，改为沿真实视线积分一次。
 */
export function stabilizeAerialHorizon(source: string, precompute: string): string {
  const segment = `RadianceSpectrum sourceSegmentScattering(
    const AtmosphereParameters atmosphere, Length r, Number mu, Number mu_s,
    Number nu, Length d, Length shadow_length, SourceSingleScattering direct,
    out DimensionlessSpectrum transmittance)`
  const helpers = source.indexOf('// @shotamatsuda: Returns the point on the ray closest to the origin.')
  const toPoint = source.indexOf('RadianceSpectrum GetSkyRadianceToPoint(')
  if (helpers < 0 || toPoint <= helpers) throw new Error('[CesiumEffects] missing Bruneton point clipping')
  source = replaceExactlyOnce(source, source.slice(helpers, toPoint),
    `${finiteRay}
${finiteLookups(source)}
${finiteScatteringIntegral(precompute)}
struct SourceSingleScattering {
  vec3 rayleigh;
  vec3 mie;
  vec3 multiple;
  float weight;
};
${segment};
`, 'aerial segment declaration')
  // 预计算积分在非一致分支中执行，原始透射率纹理没有 mipmap。
  source = replaceExactlyOnce(source, 'texture(transmittance_texture, uv)',
    'textureLod(transmittance_texture, uv, 0.0)', 'aerial transmittance LOD')
  source = replaceExactlyOnce(source, '  if (length(ClosestPointOnRay(camera, point)) > atmosphere.top_radius) {',
    `  Length d = sourceEyeLength;
  Direction view_ray = sourceEyeRay;
  Length closest = clamp(-dot(camera, view_ray), 0.0, d);
  if (d <= 0.0 || length(camera + closest * view_ray) > atmosphere.top_radius) {`, 'aerial closest point')
  source = replaceExactlyOnce(source,
    `  Direction view_ray = normalize(point - camera);
  if (ClipAtBottomAtmosphere(atmosphere, view_ray, camera, point)) {
    transmittance = vec3(1.0);
    return vec3(0.0);
  }`,
    '  camera = sourceAtmosphereOrigin(camera, atmosphere.bottom_radius, closest);', 'aerial bottom clip')
  source = replaceExactlyOnce(source, '  applyTransmittanceInscatter(positionECEF, shadowLength, radiance);',
    `  sourceEyeRay = rayDirection;
  #ifdef PERSPECTIVE_CAMERA
  sourceEyeLength = length(viewPosition) * METER_TO_LENGTH_UNIT;
  sourceEyeHeight = sourceCameraHeight * METER_TO_LENGTH_UNIT;
  #else
  // The orthographic ray starts at its own near-plane position.
  sourceEyeLength = max(0.0, -viewPosition.z - cameraNear) * METER_TO_LENGTH_UNIT;
  vec3 nearOffset = (inverseViewMatrix * vec4(viewPosition.xy, -cameraNear, 0.0)).xyz * METER_TO_LENGTH_UNIT;
  Length h = sourceCameraHeight * METER_TO_LENGTH_UNIT;
  Area nearRho2 = h * (2.0 * ATMOSPHERE.bottom_radius + h)
      + dot(nearOffset, 2.0 * vCameraPosition - nearOffset);
  sourceEyeHeight = nearRho2 / (length(vCameraPosition) + ATMOSPHERE.bottom_radius);
  #endif
  #ifdef CORRECT_GEOMETRIC_ERROR
  // At orbital distances the corrected receiver need not lie on the camera ray.
  if (geometricErrorCorrectionAmount > 0.0) {
    vec3 segment = positionECEF - vCameraPosition;
    sourceEyeLength = length(segment);
    if (sourceEyeLength > 0.0) sourceEyeRay = segment / sourceEyeLength;
  }
  #endif
  applyTransmittanceInscatter(positionECEF, shadowLength, radiance);`, 'aerial camera ray')
  source = replaceExactlyOnce(source, '  Length d = length(point - camera);',
    `  d -= max(distance_to_top_atmosphere_boundary, 0.0);
  if (d <= 0.0) {
    transmittance = vec3(1.0);
    return vec3(0.0);
  }
  if (distance_to_top_atmosphere_boundary > 0.0) {
    sourceOriginRho2 = (atmosphere.top_radius - atmosphere.bottom_radius)
        * (atmosphere.top_radius + atmosphere.bottom_radius);
  }
  r = ClampRadius(atmosphere, r);
  Number horizon = -SafeSqrt(sourceOriginRho2) / r;
  Number offset = abs(mu - horizon);
  // Cancellation depends on segment length. An angular window switches
  // estimators halfway up a single facade and draws a band around the horizon.
  SourceSingleScattering direct = SourceSingleScattering(vec3(0.0), vec3(0.0), vec3(0.0), 0.0);
  direct.weight = 1.0 - smoothstep(1000.0, 2000.0, d / METER_TO_LENGTH_UNIT);
  #ifdef INSCATTER
  if (direct.weight > 0.0) {
    sourceFiniteScattering(d, atmosphere, transmittance_texture,
        r, mu, mu_s, nu, mu <= horizon && mu < 0.0, direct.rayleigh, direct.mie, direct.multiple);
  }
  #endif
  // At sea level the ground half of the LUT collapses at the tangent.
  // Widen the original margin only for short rays, including transmission-only mode.
  Number eps = mix(0.004, 2.0 / float(SCATTERING_TEXTURE_MU_SIZE), direct.weight);
  if (offset >= eps) {
    return sourceSegmentScattering(atmosphere, r, mu, mu_s, nu, d, shadow_length, direct, transmittance);
  }
  // The lower sample must stop at the ground even if the actual ray passes above it.
  Number lower = max(-1.0, horizon - eps);
  Number upper = horizon + eps;
  // Rationalize the near root. Subtracting squared Earth radii here loses
  // metres of ground distance at street level.
  Number c = sourceOriginRho2;
  Length b = -r * lower;
  Length groundDistance = c / (b + SafeSqrt(b * b - c));
  DimensionlessSpectrum groundT, skyT;
  RadianceSpectrum ground = sourceSegmentScattering(atmosphere, r, lower, mu_s, nu,
      min(d, groundDistance), shadow_length, direct, groundT);
  RadianceSpectrum sky = sourceSegmentScattering(atmosphere, r, upper, mu_s, nu,
      d, shadow_length, direct, skyT);
  Number t = (mu - lower) / (upper - lower);
  // A truncated LUT sample cannot represent a long, unobstructed ray. The
  // direct integral already spans the entire visible segment for short rays.
  Number groundCoverage = clamp(groundDistance / d, 0.0, 1.0);
  t += (1.0 - t) * (1.0 - groundCoverage) * (1.0 - direct.weight);
  transmittance = mix(groundT, skyT, t);
  return mix(ground, sky, t);
}

${segment} {`, 'aerial finite segment lookup')
  const start = source.indexOf(segment + ' {')
  const end = source.indexOf('\n}', start)
  const body = replaceExactlyOnce(source.slice(start, end),
    'Number mu_horizon = -SafeSqrt(1.0 -\n        (atmosphere.bottom_radius * atmosphere.bottom_radius) / (r * r));',
    'Number mu_horizon = -SafeSqrt(sourceOriginRho2) / r;', 'aerial horizon radius')
    .replace('RayIntersectsGround(atmosphere, r, mu)', 'mu < 0.0 && -r * mu >= SafeSqrt(sourceOriginRho2)')
    .replace(/GetTransmittance\(atmosphere/gu, 'GetTransmittance(sourceOriginRho2, atmosphere')
    .replace('Number mu_p =', 'Area endRho2 = sourceRayRho2(sourceOriginRho2, r, mu, d);\n  Number mu_p =')
    .replace(/(Get(?:Combined)?Scattering\()([^(]+?\n {6})(r_p|r),/gu,
      (_, call, args, radius) => call + (radius === 'r' ? 'sourceOriginRho2' : 'endRho2') + ', ' + args + radius + ',')
  source = source.slice(0, start) + body + source.slice(end)
  // 消除有限精度差分产生的负能量，避免在共享纹理的 Mie 色彩外推中放大。
  const mieDifference = 'single_mie_scattering - shadow_transmittance * single_mie_scattering_p;'
  // 近处仍由来源 combined 路径用红通道重建 Mie 颜色。不要在它之后覆盖 RGB。
  return replaceExactlyOnce(source, mieDifference,
    `${mieDifference}
  scattering = max(scattering, vec3(0.0));
  single_mie_scattering = max(single_mie_scattering, vec3(0.0));
  if (direct.weight > 0.0) {
    vec3 multiple = direct.multiple / RayleighPhaseFunction(nu);
    scattering = mix(scattering, direct.rayleigh + multiple, direct.weight);
    single_mie_scattering = mix(single_mie_scattering, direct.mie, direct.weight);
  }`, 'aerial short segment')
}
