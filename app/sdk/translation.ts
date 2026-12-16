import { coreEn } from './core-en'
import { cloudEn } from './cloud-en'
import { runtimeEn } from './runtime-en'
import { caseEn } from './case-en'

const english: Record<string, string> = {
  ...coreEn,
  ...cloudEn,
  ...runtimeEn,
  ...caseEn,
  '入口与渲染配置': 'Setup and rendering',
  '运行时 API': 'Runtime API',
  '体积云参数': 'Volumetric cloud settings',
  '案例与 React': 'Examples and React',
  '章节': 'Section',
  'SDK 文档': 'SDK Docs',
  '快速接入': 'Quick start',
  '操作指南': 'How-to guides',
  '调整大气与时间': 'Atmosphere and time',
  '启用和隐藏云层': 'Show and hide clouds',
  '销毁与取消': 'Cleanup and cancellation',
  '运行独立案例': 'Standalone examples',
  'React 控制面板': 'React controls',
  '资源自托管': 'Self-hosting assets',
  '常见问题': 'FAQ',
  '初始化参数': 'Initialization options',
  '实例方法': 'Instance methods',
  '大气与星空': 'Atmosphere and stars',
  '运行诊断': 'Runtime diagnostics',
  '案例控制器': 'Example controller',
  '字段与类型': 'Field and type',
  '默认值 / 要求': 'Default / required',
  '方法与参数': 'Method and parameters',
  '返回类型': 'Return type',
  '名称与类型': 'Name and type',
  '取值 / 说明': 'Value / notes',
  '本仓库 React 组件的面板语言。切换语言会保留场景状态。npm 0.2.0 尚不支持此属性。':
    'Panel language for the React component in this repository. Switching languages preserves scene state. This prop is unavailable in npm version 0.2.0.'
}

// Keep API identifiers, literals and deep-link targets unchanged.
export function sdkEnglish(value: string) {
  return Object.hasOwn(english, value) ? english[value] : value
}

export function sdkTranslator(en: boolean) {
  return en ? sdkEnglish : (value: string) => value
}
