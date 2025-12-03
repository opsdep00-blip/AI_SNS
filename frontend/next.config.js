const path = require('path')

const isAbsoluteUrl = (value) => /^https?:\/\//.test(value)
const isDev = process.env.NODE_ENV !== 'production'

const rawApiUrl = process.env.NEXT_PUBLIC_API_URL || (isDev ? 'http://localhost:8000/api' : '')
const normalizedApiUrl = rawApiUrl.replace(/\/$/, '')
const apiOrigin = normalizedApiUrl.replace(/\/api$/, '')

const rawMediaUrl =
  process.env.NEXT_PUBLIC_MEDIA_URL || (apiOrigin ? `${apiOrigin}/media` : '')
const normalizedMediaUrl = rawMediaUrl.replace(/\/$/, '')

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  images: {
    unoptimized: true,
  },
  webpack: (config) => {
    config.resolve.alias['@'] = path.resolve(__dirname)
    return config;
  },
  async rewrites() {
    const rules = []

    if (normalizedApiUrl && isAbsoluteUrl(normalizedApiUrl)) {
      rules.push({
        source: '/api/:path*',
        destination: `${normalizedApiUrl}/:path*`,
      })
    }

    if (normalizedMediaUrl && isAbsoluteUrl(normalizedMediaUrl)) {
      rules.push({
        source: '/media/:path*',
        destination: `${normalizedMediaUrl}/:path*`,
      })
    }

    return rules
  },
}

module.exports = nextConfig