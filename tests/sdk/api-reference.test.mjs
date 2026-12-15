import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolve } from 'node:path'
import { tsImport } from 'tsx/esm/api'
import ts from 'typescript'
import * as sdk from 'cesium-geospatial/react'

const { reference, apiLinks, rowId } = await tsImport('../../app/sdk/reference-data.ts', import.meta.url)
const rows = (...ids) => reference.filter(({ id }) => ids.includes(id)).flatMap(section => section.rows)
const sectionIds = prefix => reference.map(({ id }) => id).filter(id => id.startsWith(prefix))
const names = (...ids) => rows(...ids).map(([name]) => name.replaceAll("'", ''))

test('every documented SDK entry and cross-reference has a unique destination', () => {
  const anchors = new Set()
  for (const section of reference) {
    const ids = [section.id, ...section.rows.map(([name]) => rowId(section.id, name))]
    for (const id of ids) {
      assert.ok(!anchors.has(id), 'duplicate link ' + id)
      anchors.add(id)
    }
    for (const row of section.rows) {
      assert.ok(row.slice(0, 4).every(value => value.trim()), section.id + ' incomplete entry ' + row[0])
    }
  }
  for (const [symbol, anchor] of apiLinks) assert.ok(anchors.has(anchor), symbol + ' → ' + anchor)
  const members = new Set(reference.flatMap(section => section.rows.map(row => row[0])))
  for (const symbol of Object.keys(sdk)) assert.ok(members.has(symbol), 'missing export ' + symbol)
})

// Build against the actual package declarations rather than a hand-written list
// of fields. The snippets are individual modules that share only the host objects
// explicitly described in the guide.
test('the API tables cover the public types and their TypeScript examples compile', () => {
  const checks = {
    GeospatialOptions: ['options'],
    GeospatialEnvironmentOptions: ['options', 'advanced'],
    GeospatialAssetOptions: ['options'],
    AtmosphereParameters: ['atmosphere'],
    CelestialTime: ['time'],
    LensFlareParameters: ['lens'],
    ColorGradingParameters: ['grading'],
    QualityPreset: ['cloud-quality'],
    ToneMappingMode: ['tone'],
    CloudParameters: sectionIds('cloud-').filter(id => !['cloud-layers', 'cloud-quality', 'cloud-density'].includes(id)),
    CloudLayerParameters: ['cloud-layers'],
    "CloudLayerParameters['densityProfile']": ['cloud-density'],
    GeospatialEnvironmentRuntime: sectionIds('runtime-').filter(id =>
      id === 'runtime-api' || reference.find(section => section.id === id).kind === 'methods'),
    RuntimeDiagnostics: ['runtime-diagnostics'],
    CapabilityReport: ['runtime-capabilities'],
    GeospatialRecoveryState: ['runtime-recovery'],
    DebugView: ['runtime-debug'],
    LutViewerParameters: ['runtime-lut-viewer'],
    VolumetricShapeParameters: ['runtime-volume'],
    CasePageProps: ['case-props'],
    CaseController: ['case-controller', 'case-methods', 'case-actions'],
    "CaseController['flags']": ['case-flags'],
    "CaseController['flags']['sourceToneMappingControls']": ['case-tone'],
    "CaseController['flags']['sourceToneMappingControls']['spring']": ['case-tone'],
    "RuntimeDiagnostics['lutValidation'][string]": ['runtime-validation'],
    "ReturnType<SDK.CaseController['getSnapshot']>": ['case-snapshot', ...sectionIds('case-controls-')],
    CaseControls: sectionIds('case-controls-'),
    SourceCaseScenario: ['case-scenario']
  }
  const types = Object.keys(checks)
  const virtual = new Map()
  const path = name => resolve('tests/sdk', name).replaceAll('\\', '/')
  virtual.set(path('guide-globals.d.ts'), `
    declare const viewer: import('cesium').Viewer
    declare const sky: import('cesium-geospatial').GeospatialEnvironmentRuntime
    declare const controller: import('cesium-geospatial/examples').CaseController
  `)
  virtual.set(path('guide-types.ts'), "import type * as SDK from 'cesium-geospatial/react'\n" +
    types.map((type, i) => 'type Check' + i + ' = ' + (type.startsWith('ReturnType') ? '' : 'SDK.') + type).join('\n'))
  for (const { id, code } of reference) {
    if (code) virtual.set(path(id + '.tsx'), code + '\nexport {}')
  }
  const literals = []
  for (const [type, ids] of Object.entries({
    GeospatialOptions: ['options'], GeospatialEnvironmentOptions: ['advanced'],
    AtmosphereParameters: ['atmosphere'], CelestialTime: ['time'],
    ColorGradingParameters: ['grading'], LensFlareParameters: ['lens'],
    CloudLayerParameters: ['cloud-layers'], "CloudLayerParameters['densityProfile']": ['cloud-density'],
    "NonNullable<SDK.GeospatialEnvironmentOptions['clouds']>": checks.CloudParameters
  })) {
    for (const [name, , , , example] of rows(...ids)) {
      assert.ok(example, type + '.' + name + ' needs an example')
      const target = type.startsWith('NonNullable') ? type : 'SDK.' + type
      literals.push(`({ ${name}: ${example} } satisfies Partial<${target}>)`)
    }
  }
  virtual.set(path('parameter-values.ts'), `import type * as SDK from 'cesium-geospatial'
    const lifetime = new AbortController()
    ${literals.map(expression => 'void ' + expression).join('\n')}`)

  const options = {
    strict: true, noEmit: true, skipLibCheck: true,
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX
  }
  const host = ts.createCompilerHost(options)
  const read = host.readFile
  host.readFile = file => virtual.get(file.replaceAll('\\', '/')) ?? read(file)
  const program = ts.createProgram([...virtual.keys()], options, host)
  const diagnostics = ts.getPreEmitDiagnostics(program)
  assert.equal(diagnostics.length, 0, ts.formatDiagnostics(diagnostics, host))
  const checker = program.getTypeChecker()
  for (const statement of program.getSourceFile(path('guide-types.ts')).statements) {
    if (!ts.isTypeAliasDeclaration(statement)) continue
    const name = types[Number(statement.name.text.slice(5))]
    const type = checker.getTypeFromTypeNode(statement.type)
    const fields = type.isUnion() ? type.types.map(member => member.value) : type.getProperties().map(field => field.name)
    assert.ok(fields.length, 'empty declaration for ' + name)
    const documented = names(...checks[name])
    assert.deepEqual(fields.filter(field => !documented.includes(field)), [], name + ' undocumented members')
  }
  assert.ok(names('cloud-options').includes('disableDefaultLayers'))
})
