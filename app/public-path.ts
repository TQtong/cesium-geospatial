// Next Link handles route prefixes. Files served from public/ need the same prefix explicitly.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/+$/, '')

export function publicPath(path: string) {
  return basePath + path
}
