// Translate snapshots at render time so the same controller can serve either locale.
// The published SDK also emits these messages. Preserve redacted diagnostic details.
const english: Record<string, string> = {
  '正在验证 WebGL2 能力并加载场景资源…': 'Checking WebGL2 support and loading scene assets…',
  'WebGL 上下文丢失，等待恢复后重建场景。': 'WebGL context lost. The scene will rebuild when the context is restored.',
  '来源渲染命令无法由 Cesium 载体严格执行；未启用近似或降级效果。':
    'Cesium could not run the original rendering commands. No approximations or fallback effects were used.',
  '参考场景资产未能完成 Cesium GPU 载入。': 'Cesium could not upload the scene assets to the GPU.',
  '正在恢复 Cesium 场景、相机和渲染参数…': 'Restoring the Cesium scene, camera and rendering settings…',
  '旧场景清理失败，未继续使用失效 GPU 资源。': 'Scene cleanup failed. Invalid GPU resources were discarded.',
  '完整 Cesium 场景恢复失败。': 'The Cesium scene could not be restored.',
  'Core 场景恢复后未能完成有效渲染。': 'The restored core scene failed to render a valid frame.',
  '正在准备 Cesium HDR 渲染管线…': 'Preparing the Cesium HDR rendering pipeline…',
  '严格能力门禁或 shader 初始化失败；未启用降级效果。':
    'The hardware capability check or shader initialization failed. No fallback effects were used.',
  '无法加载 Hald 调色目录，请检查资源路径。': 'Could not load the Hald color grading catalog. Check the asset path.',
  '未配置胶片调色表，配置方法见 README。': 'Film color grading is not configured. See the README for setup instructions.',
  '正在加载参考 Hald 3D LUT…': 'Loading the reference Hald 3D LUT…',
  '视线未与地球相交，无法复制目标点。': 'Cannot copy the target because the view misses the globe.',
  '已复制视角。': 'Camera view copied.',
  '无法初始化场景。': 'Could not initialize the scene.',
  '请配置 clutBaseUrl 或 VITE_THREE_GEOSPATIAL_CLUT_ROOT。': 'Set clutBaseUrl or VITE_THREE_GEOSPATIAL_CLUT_ROOT.',
  '[CesiumEffects] Hald 目录未返回 JSON，请检查应用 base 路径与 CLUT 资源映射。':
    '[CesiumEffects] The Hald catalog did not return JSON. Check the app base path and CLUT asset mapping.',
  '[CesiumEffects] Hald 目录 JSON 无效。': '[CesiumEffects] Invalid Hald catalog JSON.'
}

const chinese: Record<string, string> = {
  '[CesiumEffects] asset store destroyed during load': '[CesiumEffects] 资源加载期间存储已销毁',
  '[CesiumEffects] EXR batch failed or asset store destroyed during load': '[CesiumEffects] EXR 批量加载失败，或资源存储已销毁',
  '[CesiumEffects] wooden_lounge_4k.hdr must decode to 4096x2048 RGBA16F': '[CesiumEffects] wooden_lounge_4k.hdr 解码后必须为 4096×2048 RGBA16F',
  'No readback requested': '尚未请求回读',
  'Failed to fetch': '网络请求失败，请检查网络连接和资源地址。',
  '[CesiumEffects] unknown runtime render failure': '[CesiumEffects] 未知的运行时渲染错误',
  '[CesiumEffects] LUT assets are not ready': '[CesiumEffects] 查找表资源尚未就绪',
  '[CesiumEffects] assets are not ready': '[CesiumEffects] 资源尚未就绪',
  '[CesiumEffects] cloud assets are not ready': '[CesiumEffects] 体积云资源尚未就绪',
  '[CesiumEffects] source color grading requires a Hald film path': '[CesiumEffects] 胶片调色需要 Hald 资源路径',
  '[CesiumEffects] source Hald catalog must be an array': '[CesiumEffects] Hald 调色目录必须是数组',
  '[CesiumEffects] Hald image load aborted': '[CesiumEffects] 已中止加载 Hald 图像',
  '[CesiumEffects] 2D canvas is unavailable': '[CesiumEffects] 二维画布不可用',
  'Hald CLUT image must be square.': 'Hald 颜色查找表图像必须为正方形。',
  'Hald CLUT image must be cubic.': 'Hald 颜色查找表图像的边长必须是整数的立方。'
}

export function localizeMessage(message: string, locale: 'zh-CN' | 'en'): string {
  const dictionary = locale === 'en' ? english : chinese
  if (Object.hasOwn(dictionary, message)) return dictionary[message]
  if (locale === 'en') {
    return message
      .replace(/^调试视图 (\S+) 在当前场景\/开关组合下没有输出，已退出调试并返回 final。$/,
        'Debug view $1 has no output with the current settings. Switched back to the final image.')
      .replace('来源接口签名不符', 'source signature mismatch')
  }
  return message
    .replace(/^\[CesiumEffects\] source STBN: HTTP /, '[CesiumEffects] STBN 下载失败，HTTP ')
    .replace(/^\[CesiumEffects\] source STBN length: /, '[CesiumEffects] STBN 文件长度异常，字节数为 ')
    .replace(/^\[CesiumEffects\] source STBN SHA-256 mismatch: /, '[CesiumEffects] STBN 的 SHA-256 校验失败，实际值为 ')
    .replace(/^\[CesiumEffects\] asset (.+): HTTP /, '[CesiumEffects] 资源 $1 加载失败，HTTP ')
    .replace(/^\[CesiumEffects\] asset (.+): (\d+) != (\d+)$/, '[CesiumEffects] 资源 $1 为 $2 字节，应为 $3 字节')
    .replace(/^\[CesiumEffects\] asset (.+) dimensions: (.+), expected (.+)$/, '[CesiumEffects] 资源 $1 的尺寸为 $2，应为 $3')
    .replace(/^\[CesiumEffects\] texture not ready: /, '[CesiumEffects] 纹理尚未就绪：')
    .replace(/^\[CesiumEffects\] LUT source not ready: /, '[CesiumEffects] 查找表数据源尚未就绪：')
    .replace(/^\[CesiumEffects\] binary asset not ready: /, '[CesiumEffects] 二进制资源尚未就绪：')
    .replace(/^\[CesiumEffects\] generator baseline not ready: /, '[CesiumEffects] 生成器基准数据尚未就绪：')
    .replace(/^Scene cleanup failed: /, '场景清理失败：')
    .replace(/^\[CesiumEffects\] capability gate failed: /, '[CesiumEffects] 未通过能力检查：')
    .replace(/^\[CesiumEffects\] GPU LUT mismatch: /, '[CesiumEffects] GPU 查找表不匹配：')
    .replace(/^\[CesiumEffects\] source Hald catalog: /, '[CesiumEffects] Hald 调色目录：')
    .replace(/^\[CesiumEffects\] source Hald CLUT: /, '[CesiumEffects] Hald 调色表：')
}
