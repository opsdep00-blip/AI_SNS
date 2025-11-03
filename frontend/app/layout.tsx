// Next.js App Routerのレイアウトコンポーネント
// 全ページで共通のレイアウトとメタデータを定義
import './globals.css'
import { AuthProvider } from '@/contexts/AuthContext'

// メタデータの設定（SEO対応）
export const metadata = {
  title: 'SNS App',
  description: 'Next.js + Django REST Framework で作られたSNSアプリケーション',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="%232563EB"/><rect x="8" y="10" width="8" height="12" rx="2" fill="white"/><rect x="18" y="6" width="8" height="16" rx="2" fill="white"/><circle cx="12" cy="26" r="2" fill="white"/><circle cx="22" cy="26" r="2" fill="white"/></svg>', type: 'image/svg+xml' }
    ],
    shortcut: '/favicon.svg',
    apple: '/favicon.svg',
  },
}

// ルートレイアウトコンポーネント
export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ja">
      <body>
        {/* 認証状態管理Provider */}
        <AuthProvider>
          {/* 子コンポーネント（各ページ）がここに表示される */}
          {children}
        </AuthProvider>
      </body>
    </html>
  )
}