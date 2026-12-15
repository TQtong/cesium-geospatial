const pagesBuild = process.env.NEXT_PUBLIC_PAGES_BUILD === 'true'

/** @type {import('next').NextConfig} */
const config = {
  basePath: (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/+$/, ''),
  ...(pagesBuild && { output: 'export', trailingSlash: true }),
  devIndicators: false,
  poweredByHeader: false,
  allowedDevOrigins: ['127.0.0.1'],
  webpack(config, { isServer }) {
    // Only the browser imports the renderer, after the script in Scene.boot loads.
    // The server generates routes from the lightweight scenario catalog.
    if (isServer) {
      config.resolve.alias['@cesium-geospatial/core$'] = false
    } else {
      config.externals.push({ cesium: 'window Cesium' })
    }
    return config
  }
}
export default config
