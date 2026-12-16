const pagesBuild = process.env.NEXT_PUBLIC_PAGES_BUILD === 'true'

/** @type {import('next').NextConfig} */
const config = {
  basePath: (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/+$/, ''),
  ...(pagesBuild && { output: 'export', trailingSlash: true }),
  devIndicators: false,
  poweredByHeader: false,
  env: {
    VITE_STBN_URL: process.env.VITE_STBN_URL || '',
    VITE_THREE_GEOSPATIAL_CLUT_ROOT: process.env.VITE_THREE_GEOSPATIAL_CLUT_ROOT || ''
  },
  allowedDevOrigins: ['127.0.0.1'],
  webpack(config, { isServer }) {
    // Only the browser imports the renderer, after the script in Scene.boot loads.
    // The server generates routes from the lightweight scenario catalog.
    if (isServer) {
      config.resolve.alias['cesium-geospatial/react$'] = false
      config.resolve.alias['cesium-geospatial/examples$'] = false
    } else {
      // The source gallery runs the local React build. The standalone demos use
      // the public npm tarball, with the same imports a consumer would write.
      config.resolve.alias['cesium-geospatial/examples$'] = 'cesium-geospatial-published/examples'
      config.externals.push({ cesium: 'window Cesium' })
    }
    return config
  }
}
export default config
