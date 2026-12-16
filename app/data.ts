import { scenarios } from '../packages/geospatial/src/catalog'

export const reference = 'https://github.com/takram-design-engineering/three-geospatial'
export const pinned = 'b012ad06d858fc035d88aacfd73f092f93c994e4'
const project = 'https://github.com/TQtong/cesium-geospatial/blob/main/'
export const caseDirs = { source: 'packages/geospatial/src/scenarios', sdk: 'examples/sdk' }
export const groups = ['全部', '基础', '后期处理', '大气', '天空与星辰', '体积云'] as const
const titles = [
  '视点与相机',
  '东、北、天坐标系',
  '密切球',
  'HDR 镜头光晕',
  '几何缓冲区',
  '基础大气散射',
  '透射率查找表',
  '散射查找表',
  '辐照度查找表',
  '单次米氏散射',
  '高阶散射',
  '地形与大气光照',
  '空间站光照遮罩',
  '小东京 · 原点重定位',
  '原生大气渲染',
  '物理天空',
  '天空环境贴图',
  '星表与天球',
  '曼哈顿 · 空气透视',
  '富士山 · 大气散射',
  '基础体积云',
  '局部天气纹理',
  '云形状纹理',
  '云细节纹理',
  '湍流纹理',
  '体积形状',
  '体积云与光柱',
  '自定义云层',
  '云层原点重定位',
  '原生体积云渲染',
  '东京 · 城市云影',
  '富士山 · 云海',
  '伦敦 · 体积云'
]
const images = [
  'pov.svg',
  'enu.svg',
  'sphere.svg',
  'lounge.webp',
  'gbuffer.svg',
  'forward.jpg',
  'transmittance.webp',
  'scattering.webp',
  'irradiance.webp',
  'single_mie_scattering.webp',
  'higher_order_scattering.webp',
  'shadows.webp',
  'iss.jpg',
  'littlest-tokyo.jpg',
  'sun-angular-radius-01.jpg',
  'altitude-correction-true.jpg',
  'sun-angular-radius-default.jpg',
  'stars.webp',
  'manhattan.jpg',
  'fuji.jpg',
  'cloud-base.webp',
  'weather.webp',
  'shape.webp',
  'detail.webp',
  'turbulence.webp',
  'volume.webp',
  'cloud-rays.webp',
  'layers.webp',
  'cloud-earth.webp',
  'cloud-high.webp',
  'clouds-tokyo.jpg',
  'clouds-fuji.jpg',
  'clouds-london.jpg'
]
export const catalog = scenarios.map((s) => {
  const id = Number(s.caseId.slice(0, 2))
  const group = groups[id <= 3 ? 1 : id <= 5 ? 2 : id >= 21 ? 5 : id >= 16 && id <= 18 ? 4 : 3]
  const file = s.sourceFile.split('#')[0]
  return {
    id,
    slug: s.caseId,
    title: titles[id - 1],
    name: s.title,
    group,
    image: '/covers/' + images[id - 1],
    source: reference + '/blob/' + pinned + '/' + file,
    projectSource: project + caseDirs.source + '/' + s.caseId + '.ts',
    sdkSource: project + caseDirs.sdk + '/' + s.caseId + '.ts',
    online: s.tiles ? 'tiles' : s.terrainIonAssetId ? 'terrain' : null,
    hasClouds: s.runtime.clouds?.enabled === true,
    story: s.story,
    description: s.description
  }
})
export type Example = (typeof catalog)[number]
export const getExample = (id: number) => catalog.find((item) => item.id === id)!
export const featured = [
  {
    id: 33,
    heading: 'Volumetric Clouds',
    subtitle: '在伦敦上空观察体积云、穿云光束与沿泰晤士河移动的云影。',
    place: '伦敦，英国',
    coords: '51.48°N  0.13°W'
  },
  {
    id: 19,
    heading: 'Aerial Perspective',
    subtitle: '沿曼哈顿的街谷迎向晨光，观察距离如何改变建筑的色彩与对比度。',
    place: '曼哈顿，美国',
    coords: '40.76°N  73.97°W'
  },
  {
    id: 32,
    heading: 'Above Mount Fuji',
    subtitle: '从云层上方俯瞰富士山，调节云量、云底高度与太阳角度。',
    place: '富士山，日本',
    coords: '35.36°N  138.73°E'
  },
  {
    id: 14,
    heading: 'Littlest Tokyo',
    subtitle: '改变太阳方位与光照时间，观察微缩街区里的光线和阴影。',
    place: '小东京，微缩场景',
    coords: 'GLB'
  }
]
export const gallery = [
  32, 14, 19, 13, 27, 31, 12, 18, 33, 20, 4, 6, 16, 17, 21, 28, 29, 30, 1, 2, 3, 5, 15, 7, 8, 9, 10, 11,
  22, 23, 24, 25, 26
].map(getExample)
