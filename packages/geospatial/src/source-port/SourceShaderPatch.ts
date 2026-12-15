/** 来源签名变化时立即报错，避免静默跳过或重复应用着色器适配。 */
export function replaceExactlyOnce(source: string, from: string, to: string, label: string): string {
  const occurrences = source.split(from).length - 1
  if (occurrences !== 1) {
    throw new Error(`[CesiumEffects] ${label} 来源接口签名不符: ${occurrences}`)
  }
  return source.replace(from, to)
}
