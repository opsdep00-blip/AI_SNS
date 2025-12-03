'use client';

import React, { useEffect, useState } from 'react';
import { FaRegHeart } from 'react-icons/fa';
import { MdPeopleOutline, MdTag } from 'react-icons/md';
import { FaRegPaperPlane } from 'react-icons/fa6';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { postsApi, type Post } from '@/lib/api';

function formatTime(dateString: string) {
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
}

export default function MyPage() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const router = useRouter();
  const [posts, setPosts] = useState<Post[]>([]);
  const [error, setError] = useState('');
  const [isFetching, setIsFetching] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [skipLoginRedirect, setSkipLoginRedirect] = useState(false);
  const userDisplayName = user?.display_name || user?.first_name || user?.username || '';
  const userInitial = (userDisplayName || '?').charAt(0).toUpperCase();

  const renderQuickAvatar = () => {
    if (user?.avatar) {
      return (
        <img
          src={user.avatar}
          alt="マイページアイコン"
          className="h-5 w-5 rounded-full object-cover"
        />
      );
    }

    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-[10px] font-semibold text-white">
        {userInitial}
      </span>
    );
  };

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      if (skipLoginRedirect) {
        router.replace('/timeline');
      } else {
        router.replace('/login?redirect=/mypage');
      }
    }
  }, [isLoading, isAuthenticated, skipLoginRedirect, router]);

  useEffect(() => {
    if (isAuthenticated) {
      setSkipLoginRedirect(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    let cancelled = false;

    async function loadPosts() {
      try {
        setIsFetching(true);
        setError('');
        const response = await postsApi.getPosts({ mine: true });

        if (cancelled) {
          return;
        }

        if (response.data) {
          setPosts(response.data);
        } else if (response.error) {
          setError(response.error.message || '投稿の取得に失敗しました');
        }
      } catch (err) {
        if (!cancelled) {
          setError(`エラー: ${err}`);
        }
      } finally {
        if (!cancelled) {
          setIsFetching(false);
        }
      }
    }

    loadPosts();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="flex items-center space-x-3">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
          <span className="text-gray-600">読み込み中...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="rounded-lg border bg-white px-6 py-4 text-center shadow-sm">
          <p className="text-sm text-gray-600">ログインページへ移動しています...</p>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);
    setSkipLoginRedirect(true);

    try {
      await logout();
      router.push('/timeline');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F5F5] lg:h-screen">
      <nav className="sticky top-0 z-10 border-b bg-white shadow-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center">
            <Link href="/timeline" className="text-xl font-bold text-blue-600">
              SNS App
            </Link>
          </div>
          <div className="flex items-center space-x-4">
            {isAuthenticated ? (
              <>
                <span className="text-sm text-gray-700">
                  {(user?.display_name || user?.first_name || user?.username) ?? ''}さん
                </span>
                <button
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-red-400"
                >
                  {isLoggingOut ? 'ログアウト中...' : 'ログアウト'}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-md px-3 py-2 text-sm font-medium text-gray-500 transition-colors hover:text-gray-700"
                >
                  ログイン
                </Link>
                <Link
                  href="/register"
                  className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  登録
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <div className="flex flex-1 justify-center lg:overflow-hidden">
        <div className="flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:px-8">
          <aside className="order-2 space-y-4 lg:order-1 lg:w-64 lg:flex-shrink-0">
            <div className="rounded-lg border bg-white p-5 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 flex-shrink-0 rounded-full bg-blue-100 ring-2 ring-blue-200">
                  {user?.avatar ? (
                    <img
                      src={user.avatar}
                      alt="プロフィールアイコン"
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-lg font-semibold text-blue-600">
                      {(user?.display_name || user?.first_name || user?.username || '?').charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900">
                    {user?.display_name || user?.first_name || user?.username}
                  </p>
                  <p className="text-xs text-gray-500">マイページ</p>
                </div>
              </div>
              <Link
                href="/profile/settings"
                className="mt-4 block rounded-md border border-blue-200 px-4 py-2 text-center text-sm font-medium text-blue-600 transition-colors hover:bg-blue-50"
              >
                プロフィール設定
              </Link>
            </div>

            <div className="rounded-lg border bg-white px-4 py-4 text-sm text-gray-600 shadow-sm">
              <p className="mb-2 font-semibold text-gray-800">アカウント情報</p>
              <ul className="space-y-1 text-sm">
                <li>ユーザー名: {user?.username}</li>
                {(user?.display_name || user?.first_name || user?.last_name) && (
                  <li>お名前: {user?.display_name || user?.first_name || user?.last_name}</li>
                )}
                <li>投稿数: {posts.length}件</li>
                {user?.posts_count !== undefined && <li>総投稿数: {user.posts_count}件</li>}
              </ul>
            </div>
          </aside>

          <main className="order-1 flex-1 space-y-6 lg:order-2 lg:overflow-y-auto lg:pr-3">
            {isFetching ? (
              <div className="flex justify-center py-16">
                <div className="flex items-center space-x-3">
                  <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
                  <span className="text-gray-600">投稿を読み込み中...</span>
                </div>
              </div>
            ) : error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
                <h2 className="mb-2 text-lg font-semibold text-red-800">投稿の取得に失敗しました</h2>
                <p className="text-red-600">{error}</p>
              </div>
            ) : posts.length === 0 ? (
              <div className="rounded-lg border bg-white p-12 text-center shadow-sm">
                <h2 className="mb-2 text-lg font-semibold text-gray-900">まだ投稿がありません</h2>
                <p className="text-gray-500">「投稿を作成」リンクから最初の投稿を作成してみましょう。</p>
              </div>
            ) : (
              <div className="space-y-6">
                {posts.map((post) => (
                  <div key={post.id} className="rounded-lg border bg-white p-6 shadow-sm">
                    <div className="mb-2 flex items-center justify-between text-sm text-gray-500">
                      <span>投稿ID: {post.id}</span>
                      <span>{formatTime(post.created_at)}</span>
                    </div>
                    <div className="mb-4">
                      <p className="whitespace-pre-wrap text-gray-900">{post.content}</p>
                    </div>
                    {post.image && (
                      <div className="mb-4">
                        <Link href={`/posts/${post.id}`} className="group block">
                          <img
                            src={post.image}
                            alt="投稿画像"
                            className="max-h-96 w-full rounded-lg border bg-gray-100 object-contain transition-transform duration-200 group-hover:scale-[1.01]"
                          />
                          <span className="mt-2 block text-center text-xs text-blue-600 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                            詳細ページで画像を確認する
                          </span>
                        </Link>
                      </div>
                    )}
                    {post.hashtags && post.hashtags.length > 0 && (
                      <div className="mb-4 flex flex-wrap gap-2">
                        {post.hashtags.map((tag) => (
                          <span
                            key={`${post.id}-${tag.name}`}
                            className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700"
                          >
                            {tag.display}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center justify-between text-sm text-gray-500">
                      <span className="flex items-center space-x-2">
                        <FaRegHeart className="h-5 w-5" aria-hidden="true" />
                        <span>{post.likes_count}</span>
                      </span>
                      <Link
                        href={`/posts/${post.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        詳細を見る
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </main>

          <aside className="order-3 space-y-4 lg:w-64 lg:flex-shrink-0">
            <div className="rounded-lg border bg-white shadow-sm">
              <div className="border-b px-4 py-3 text-sm font-semibold text-gray-700">クイックリンク</div>
              <nav className="flex flex-col space-y-2 px-4 py-3 text-sm">
                <Link
                  href="/timeline"
                  className="flex items-center gap-2 rounded-md px-3 py-2 font-medium text-gray-700 transition-colors hover:bg-blue-50 hover:text-blue-700"
                >
                  <MdPeopleOutline className="h-5 w-5" aria-hidden="true" />
                  <span>みんなの投稿</span>
                </Link>
                <Link
                  href="/tags"
                  className="flex items-center gap-2 rounded-md px-3 py-2 font-medium text-gray-700 transition-colors hover:bg-blue-50 hover:text-blue-700"
                >
                  <MdTag className="h-5 w-5" aria-hidden="true" />
                  <span>ハッシュタグ</span>
                </Link>
                <Link
                  href="/posts/create"
                  className="flex items-center gap-2 rounded-md px-3 py-2 font-medium text-gray-700 transition-colors hover:bg-blue-50 hover:text-blue-700"
                >
                  <FaRegPaperPlane className="h-5 w-5" aria-hidden="true" />
                  <span>投稿を作成</span>
                </Link>
              </nav>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
