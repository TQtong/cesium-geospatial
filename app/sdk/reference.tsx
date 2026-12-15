'use client'

import { Link2 } from 'lucide-react'
import { CodeBlock } from './controls'
import { apiLinks, groups, reference, rowId } from './reference-data'
import type { ReferenceSection } from './reference-model'
import styles from './sdk.module.css'

const labels = {
  fields: ['字段与类型', '默认值 / 要求'],
  methods: ['方法与参数', '返回类型'],
  values: ['名称与类型', '取值 / 说明']
}

function linkedText(value: string, current: string) {
  return value.split(/([a-zA-Z_][a-zA-Z_0-9]*)/g).map((word, index) => {
    const target = apiLinks.get(word)
    return target && target !== current
      ? <a key={index} href={'#' + target}>{word}</a>
      : word
  })
}

function MethodIndex({ prefix }: { prefix: string }) {
  const methods = reference.filter(section => section.kind === 'methods' && section.id.startsWith(prefix)
    && section.id !== 'case-api' && section.id !== 'case-react')
  return (
    <div className={styles.methods}>
      {methods.map(({ id, title, rows }) => (
        <div key={id}>
          <strong>{title}</strong>
          <div>
            {rows.map(([name]) => <a key={name} href={'#' + rowId(id, name)}>{name}()</a>)}
          </div>
        </div>
      ))}
    </div>
  )
}

function usage(id: string, name: string, example: string) {
  if (['options', 'atmosphere', 'time', 'lens', 'grading', 'advanced'].includes(id) ||
    (id.startsWith('cloud-') && id !== 'cloud-quality')) return name + ': ' + example
  return example
}

function ReferenceTable({ section }: { section: ReferenceSection }) {
  const { id, title, kind = 'fields', rows } = section
  const [nameTitle, valueTitle] = labels[kind]
  return (
    <table aria-label={title} className={styles.apiTable}>
      <thead>
        <tr>
          <th scope="col">{nameTitle}</th>
          <th scope="col">{valueTitle}</th>
          <th scope="col">含义与用法</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, type, value, description, example]) => {
          const anchor = rowId(id, name)
          return (
            <tr key={anchor} id={anchor} tabIndex={-1}>
              <th scope="row">
                <a href={'#' + anchor} className={styles.member}>
                  {name}<Link2 size={14} aria-hidden />
                </a>
                <code>{linkedText(type, anchor)}</code>
              </th>
              <td><span>{valueTitle}</span><code>{linkedText(value, anchor)}</code></td>
              <td>
                {linkedText(description, anchor)}
                {example && <code className={styles.usage}>{usage(id, name, example)}</code>}
                {anchor === 'options-clouds' && <a href="#cloud-options">查阅所有云参数</a>}
                {anchor === 'cloud-layers-densityProfile' && <a href="#cloud-density">查看密度曲线的四个系数</a>}
                {anchor === 'case-controller-flags' && <a href="#case-flags">查看全部标志</a>}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export function Reference() {
  return groups.map(group => group.sections.map((section, index) => (
    <section key={section.id} id={section.id}>
      {index === 0 && <div className={styles.kicker}>{group.title}</div>}
      <h2>
        <a href={'#' + section.id} className={styles.permalink}>
          {section.title} <Link2 size={18} aria-hidden />
        </a>
      </h2>
      <p>{linkedText(section.description, section.id)}</p>
      {section.id === 'runtime-api' && <MethodIndex prefix="runtime-" />}
      {section.id === 'case-controller' && <MethodIndex prefix="case-" />}
      {section.id === 'cloud-options' && (
        <aside className={styles.notice}>
          体积云使用 NVIDIA STBN 数据。运行示例前请核对<a href="#clouds">使用许可</a>。
        </aside>
      )}
      <ReferenceTable section={section} />
      {section.note && <aside className={styles.notice}>{linkedText(section.note, section.id)}</aside>}
      {section.code && <CodeBlock label={section.id === 'case-react' ? 'TSX' : 'TypeScript'}>{section.code}</CodeBlock>}
    </section>
  )))
}
