import boundary from './source-cloud-tiles-output-boundary.json'

/**
 * Original Cloud/Aerial EffectMaterial screen boundary (Three/MIT,
 * postprocessing/Zlib, three-geospatial/MIT). No independent color formula.
 * The existing Cesium adapter still supplies the original Aerial mainImage
 * and its camera inputs; only entry-point/UV/output names are remapped here.
 */
export function createSourceCloudTilesScreenMain(
  aerialMain: string,
  group: 'aerial' | 'clouds-aerial'
): string {
  const program = boundary.programs[group]
  const call = `  mainImage(
    texture(inputBuffer, v_textureCoordinates),
    v_textureCoordinates,
    out_FragColor
  );`
  if (aerialMain.split('void main() {').length !== 2 || aerialMain.split(call).length !== 2) {
    throw new Error('[CesiumEffects] Cloud Tiles Aerial entry signature changed')
  }
  const initialize = aerialMain.replace('void main() {', 'void sourcePrepareAerialInputs() {').replace(call, '')
  const main = program.main
    .replace('void main(){', 'void main(){ sourcePrepareAerialInputs();')
    .split(group === 'clouds-aerial' ? 'e1MainImage' : 'e0MainImage').join('mainImage')
    .split('UV').join('v_textureCoordinates')
    .split('texture2D').join('texture')
    .split('gl_FragColor').join('out_FragColor')
  const opacity = Object.entries(program.opacity).map(([name, value]) => `const float ${name} = ${value.toFixed(1)};`).join('\n')
  return `${initialize}
#define ENCODE_OUTPUT
${group === 'clouds-aerial' ? '#define e0SKIP_RENDERING\n' + boundary.programs['clouds-aerial'].cloudMain : ''}
${opacity}
${program.blend}
${program.transfer}
${program.output}
${main}`
}
