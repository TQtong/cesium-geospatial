// Shared by the gallery and the React controls. Custom scenarios can keep their own title.
const titles: Record<string, readonly [string, string]> = {
  '01-point-of-view': ['视点与相机', 'Point of View'],
  '02-east-north-up': ['东、北、天坐标系', 'East, North, Up'],
  '03-osculating-sphere': ['密切球', 'Osculating Sphere'],
  '04-lens-flare': ['HDR 镜头光晕', 'HDR Lens Flare'],
  '05-gbuffer': ['几何缓冲区', 'Geometry Buffer'],
  '06-atmosphere-minimal': ['基础大气散射', 'Basic Atmospheric Scattering'],
  '07-lut-transmittance': ['透射率查找表', 'Transmittance LUT'],
  '08-lut-scattering': ['散射查找表', 'Scattering LUT'],
  '09-lut-irradiance': ['辐照度查找表', 'Irradiance LUT'],
  '10-lut-single-mie': ['单次米氏散射', 'Single Mie Scattering'],
  '11-lut-higher-order': ['高阶散射', 'Higher-Order Scattering'],
  '12-atmosphere-lighting': ['地形与大气光照', 'Terrain Lighting'],
  '13-atmosphere-lighting-mask': ['空间站光照遮罩', 'Space Station Lighting Mask'],
  '14-atmosphere-origin-rebasing': ['小东京 · 原点重定位', 'Littlest Tokyo · Origin Rebasing'],
  '15-atmosphere-vanilla': ['原生大气渲染', 'Vanilla Atmosphere'],
  '16-sky-basic': ['物理天空', 'Physical Sky'],
  '17-sky-environment-map': ['天空环境贴图', 'Sky Environment Map'],
  '18-stars-basic': ['星表与天球', 'Catalog Stars'],
  '19-atmosphere-tiles-manhattan': ['曼哈顿 · 空气透视', 'Manhattan · Aerial Perspective'],
  '20-atmosphere-tiles-fuji': ['富士山 · 大气散射', 'Mount Fuji · Atmospheric Scattering'],
  '21-clouds-minimal': ['基础体积云', 'Basic Volumetric Clouds'],
  '22-cloud-local-weather': ['局部天气纹理', 'Local Weather Texture'],
  '23-cloud-shape': ['云形状纹理', 'Cloud Shape Texture'],
  '24-cloud-shape-detail': ['云细节纹理', 'Cloud Detail Texture'],
  '25-cloud-turbulence': ['湍流纹理', 'Turbulence Texture'],
  '26-cloud-volumetric-shape': ['体积形状', 'Volumetric Shape'],
  '27-clouds-basic': ['体积云与光柱', 'Clouds and Light Shafts'],
  '28-clouds-custom-layers': ['自定义云层', 'Custom Cloud Layers'],
  '29-clouds-origin-rebasing': ['云层原点重定位', 'Clouds · Origin Rebasing'],
  '30-clouds-vanilla': ['原生体积云渲染', 'Vanilla Volumetric Clouds'],
  '31-clouds-tiles-tokyo': ['东京 · 城市云影', 'Tokyo · Cloud Shadows'],
  '32-clouds-tiles-fuji': ['富士山 · 云海', 'Mount Fuji · Sea of Clouds'],
  '33-clouds-tiles-london': ['伦敦 · 体积云', 'London · Volumetric Clouds']
}

export function caseTitle(caseId: string, locale: 'zh-CN' | 'en') {
  return titles[caseId]?.[locale === 'en' ? 1 : 0] ?? ''
}
