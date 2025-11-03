/**
 * タイムラインページ - 最小限の実装
 */
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';

interface SimplePost {
  id: number;
  author: {
    username: string;
    first_name: string;
    last_name: string;
  };
  content: string;
  created_at: string;
  likes_count: number;
}

export default function TimelinePage() {
  const { user, logout, isAuthenticated } = useAuth();
  const [posts, setPosts] = useState<SimplePost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    async function fetchPosts() {
      try {
        setIsLoading(true);
        setError('');
        
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';
        const response = await fetch(`${apiUrl}/posts/`);
        
        if (!response.ok) {
          throw new Error(`API Error: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.results && Array.isArray(data.results)) {
          setPosts(data.results);
        } else {
          setError('投稿データの形式が正しくありません');
        }
      } catch (err) {
        setError(`エラー: ${err}`);
      } finally {
        setIsLoading(false);
      }
    }

    fetchPosts();
  }, []);

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return 'たった今';
    if (minutes < 60) return `${minutes}分前`;
    if (hours < 24) return `${hours}時間前`;
    if (days < 7) return `${days}日前`;
    
    return date.toLocaleDateString('ja-JP');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ナビゲーションバー */}
      <nav className="bg-white shadow-sm border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <Link href="/timeline" className="text-xl font-bold text-blue-600">
                SNS App
              </Link>
              <div className="hidden md:flex ml-8 space-x-6">
                <Link 
                  href="/timeline" 
                  className="text-blue-600 border-b-2 border-blue-600 px-1 py-2 text-sm font-medium"
                >
                  タイムライン
                </Link>
                {isAuthenticated && (
                  <Link 
                    href="/posts/create" 
                    className="text-gray-500 hover:text-blue-600 px-1 py-2 text-sm font-medium"
                  >
                    投稿作成
                  </Link>
                )}
              </div>
            </div>
            <div className="flex items-center space-x-4">
              {isAuthenticated ? (
                <>
                  <span className="text-gray-700 text-sm">
                    {user?.first_name || user?.username}さん
                  </span>
                  <Link
                    href="/profile"
                    className="text-gray-500 hover:text-gray-700 px-3 py-2 rounded-md text-sm font-medium"
                  >
                    プロフィール
                  </Link>
                  <button
                    onClick={logout}
                    className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md text-sm font-medium"
                  >
                    ログアウト
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="text-gray-500 hover:text-gray-700 px-3 py-2 rounded-md text-sm font-medium"
                  >
                    ログイン
                  </Link>
                  <Link
                    href="/register"
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm font-medium"
                  >
                    登録
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* メインコンテンツ */}
      <div className="max-w-4xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        {/* ヘッダーセクション */}
        <div className="bg-white rounded-lg shadow-sm border mb-6 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">タイムライン</h1>
              <p className="text-gray-600 mt-1">
                {isAuthenticated 
                  ? '最新の投稿をチェックしよう' 
                  : 'みんなの投稿を見てみよう！ログインすると投稿やいいねができます。'
                }
              </p>
            </div>
            {isAuthenticated && (
              <Link
                href="/posts/create"
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700"
              >
                新しい投稿
              </Link>
            )}
          </div>
        </div>

        {/* デバッグ情報 */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <h2 className="font-semibold text-blue-800 mb-2">Status:</h2>
          <p><strong>Loading:</strong> {isLoading ? 'Yes' : 'No'}</p>
          <p><strong>Error:</strong> {error || 'None'}</p>
          <p><strong>Posts count:</strong> {posts.length}</p>
          <p><strong>API URL:</strong> {process.env.NEXT_PUBLIC_API_URL}</p>
        </div>

        {/* 投稿リスト */}
        <div className="space-y-6">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-2 text-gray-600">投稿を読み込み中...</span>
            </div>
          ) : error ? (
            <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
              <h3 className="text-lg font-medium text-red-800 mb-2">エラーが発生しました</h3>
              <p className="text-red-600 mb-4">{error}</p>
            </div>
          ) : posts.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm border p-12 text-center">
              <h3 className="text-lg font-medium text-gray-900 mb-2">投稿がありません</h3>
              <p className="text-gray-500">投稿を作成してタイムラインを始めましょう！</p>
            </div>
          ) : (
            <>
              <h2 className="text-lg font-semibold">投稿一覧 ({posts.length}件)</h2>
              {posts.map((post) => (
                <div key={post.id} className="bg-white rounded-lg shadow-sm border p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center">
                      <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center">
                        <span className="text-white font-medium">
                          {post.author.username.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div className="ml-3">
                        <h3 className="font-medium text-gray-900">
                          {post.author.username}
                        </h3>
                        <p className="text-sm text-gray-500">{formatTime(post.created_at)}</p>
                      </div>
                    </div>
                  </div>
                  <div className="mb-4">
                    <p className="text-gray-900 whitespace-pre-wrap">{post.content}</p>
                  </div>
                  <div className="flex items-center space-x-6 text-gray-500">
                    <span className="flex items-center space-x-2">
                      <span>❤️</span>
                      <span>{post.likes_count}</span>
                    </span>
                    <span className="text-sm">ID: {post.id}</span>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}