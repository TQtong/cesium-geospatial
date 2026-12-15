import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const sdk = fileURLToPath(new URL('../packages/geospatial/', import.meta.url))
const outDir = resolve(process.argv[2] ?? join(sdk, 'dist/types'))
const config = ts.getParsedCommandLineOfConfigFile(join(sdk, 'tsconfig.json'), {
  rootDir: join(sdk, 'src'),
  outDir,
  noEmit: false,
  noEmitOnError: true,
  declaration: true,
  emitDeclarationOnly: true
}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: report
})
if (config.errors.length) report(...config.errors)

function report(...errors) {
  throw new Error(ts.formatDiagnostics(errors, {
    getCanonicalFileName: name => name,
    getCurrentDirectory: ts.sys.getCurrentDirectory,
    getNewLine: () => '\n'
  }))
}

// Emit in memory so private renderer and shader declarations stay out of the package.
const declarations = new Map()
const program = ts.createProgram(config.fileNames, config.options)
const result = program.emit(undefined, (name, text) => declarations.set(resolve(name), text))
// A skipped JSON module also sets emitSkipped. Verify the actual files below.
if (result.diagnostics.length) report(...result.diagnostics)

// Follow re-exports and inline import() types as well as ordinary imports.
// The source uses bundler resolution, but ESM consumers also need explicit .js paths.
const files = new Set(['index', 'examples', 'library'].map(name => join(outDir, name + '.d.ts')))
for (const file of files) {
  let text = declarations.get(file)
  if (text == null) throw new Error('Missing SDK declaration: ' + file)
  for (const { fileName, end } of ts.preProcessFile(text).importedFiles.reverse()) {
    if (!fileName.startsWith('.')) continue
    const target = resolve(dirname(file), fileName.replace(/\.js$/, ''))
    const direct = declarations.has(target + '.d.ts')
    files.add(direct ? target + '.d.ts' : join(target, 'index.d.ts'))
    if (!fileName.endsWith('.js')) {
      // FileReference.end points at the last character before the closing quote.
      const suffix = direct ? '.js' : '/index.js'
      text = text.slice(0, end + 1) + suffix + text.slice(end + 1)
    }
  }
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
}
console.log('SDK declaration files written:', files.size)
