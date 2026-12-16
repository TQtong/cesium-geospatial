import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { scenarios } from 'cesium-geospatial-published/examples'
import { catalog, caseDirs } from '../app/data.ts'

test('every gallery scene has a source file, a standalone SDK file and a published scenario', async () => {
  const filenames = catalog.map(item => item.slug + '.ts')
  assert.deepEqual(scenarios.map(s => s.caseId), catalog.map(item => item.slug))
  for (const dir of Object.values(caseDirs)) {
    const files = await readdir(dir)
    assert.deepEqual(files.filter(name => /^\d+.*\.ts$/.test(name)).sort(), filenames)
  }
  const repo = 'https://github.com/TQtong/cesium-geospatial/blob/main/'
  for (const item of catalog) {
    const file = 'examples/sdk/' + item.slug + '.ts'
    assert.equal(item.projectSource, repo + 'packages/geospatial/src/scenarios/' + item.slug + '.ts')
    assert.equal(item.sdkSource, repo + file)
    const code = await readFile(file, 'utf8')
    assert.ok(code.includes("caseId === '" + item.slug + "'"), file)
    assert.deepEqual(ts.preProcessFile(code).importedFiles.map(ref => ref.fileName), ['cesium-geospatial/examples'], file)
  }
})

test('the SDK examples typecheck against the published package without a local SDK build', async () => {
  const manifest = import.meta.resolve('cesium-geospatial-published/package.json')
  const { exports } = JSON.parse(await readFile(new URL(manifest), 'utf8'))
  const types = fileURLToPath(new URL(exports['./examples'].types, manifest))
  const options = {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: true, strict: true,
    skipLibCheck: true, paths: { 'cesium-geospatial/examples': [types] }
  }
  const host = ts.createCompilerHost(options)
  const program = ts.createProgram(['examples/sdk/index.ts'], options, host)
  const diagnostics = ts.getPreEmitDiagnostics(program)
  assert.equal(diagnostics.length, 0, ts.formatDiagnostics(diagnostics, host))
  for (const { slug } of catalog) assert.ok(program.getSourceFile('examples/sdk/' + slug + '.ts'), slug)
})
