/** @type {import('next').NextConfig} */
const nextConfig = {
  // React Strict Modeを有効化（開発時の問題検出に有効）
  reactStrictMode: true,
  
  // APIルートのリライト設定
  // フロントエンドの/api/*へのリクエストをバックエンドに転送
  async rewrites() {
    return [
      {
        // フロントエンドの/api/*パス
        source: '/api/:path*',
        // バックエンドコンテナのhttp://backend:8000/api/*に転送
        // Docker Compose内でのサービス名「backend」を使用
        destination: 'http://backend:8000/api/:path*',
      },
    ]
  },
}

module.exports = nextConfig