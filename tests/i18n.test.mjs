import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
import { catalog, caseDirs, featured, groupNames, groups } from '../app/data.ts'
import { actionEn } from '../app/examples/actions.ts'
import { englishCode } from '../app/examples/english-code.ts'
import { groups as apiGroups } from '../app/sdk/reference-data.ts'
import { sdkEnglish } from '../app/sdk/translation.ts'
import { scenarios } from '../packages/geospatial/src/catalog.ts'
import { scenarioText } from '../packages/geospatial/src/components/scenario-text.ts'
import { localizeMessage } from '../packages/geospatial/src/components/messages.ts'

function checkEnglish(text, context) {
  assert.ok(text?.trim(), context)
  assert.doesNotMatch(text, /\p{Script=Han}/u, context)
}

test('every example has a bilingual title, translated scene details and a working English code sample', async () => {
  for (const group of groups) checkEnglish(groupNames[group], group)
  for (const slide of featured) {
    for (const key of ['headingEn', 'placeEn', 'subtitleEn']) checkEnglish(slide[key], key)
  }
  for (const [i, item] of catalog.entries()) {
    const scenario = scenarios[i]
    assert.match(item.title, /\p{Script=Han}/u)
    checkEnglish(item.titleEn, item.slug)
    for (const value of [scenario.description, ...scenario.passes, ...scenario.assertions]) {
      checkEnglish(scenarioText(value, 'en'), item.slug + ' · ' + value)
    }
    for (const [mode, dir] of Object.entries(caseDirs)) {
      const path = dir + '/' + item.slug + '.ts'
      const original = await readFile(path, 'utf8')
      const code = englishCode(original)
      checkEnglish(code, path)
      assert.ok(code.includes(item.slug))
      const parsed = ts.createSourceFile(path, code, ts.ScriptTarget.Latest)
      assert.deepEqual(parsed.parseDiagnostics.map(error => error.messageText), [], path)
      if (mode === 'sdk') {
        const label = original.match(/export const actionLabel = '([^']+)'/)?.[1]
        checkEnglish(actionEn[label], path)
        assert.ok(code.includes(actionEn[label]), path)
      }
    }
  }
})

test('the English SDK index, API tables, examples and notes cover every section', () => {
  for (const group of apiGroups) {
    checkEnglish(sdkEnglish(group.title), group.title)
    for (const section of group.sections) {
      const entries = [section.title, section.description, section.note, section.code, ...section.rows.flat()]
      for (const entry of entries) {
        if (entry) checkEnglish(sdkEnglish(entry), section.id + ' · ' + entry)
      }
    }
  }
})

test('scene messages translate the explanation while preserving diagnostic details', () => {
  checkEnglish(localizeMessage('正在验证 WebGL2 能力并加载场景资源…', 'en'), 'Loading')
  assert.match(localizeMessage('[CesiumEffects] source STBN SHA-256 mismatch: abc', 'zh-CN'), /校验失败.*abc/)
  assert.match(localizeMessage('[CesiumEffects] asset cloud.bin: HTTP 404', 'zh-CN'), /cloud\.bin 加载失败.*404/)
  assert.equal(localizeMessage('custom diagnostic', 'zh-CN'), 'custom diagnostic')
})
