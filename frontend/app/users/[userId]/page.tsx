'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { FaRegComment, FaRegHeart } from 'react-icons/fa';
import { MdLogin, MdPeopleOutline, MdTag } from 'react-icons/md';
import { FaRegPaperPlane } from 'react-icons/fa6';
import { useAuth } from '@/contexts/AuthContext';
import { postsApi, usersApi, type Post, type User } from '@/lib/api';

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

export default function PublicUserPage() {
  const params = useParams<{ userId?: string | string[] }>();
  const router = useRouter();
  const { user: currentUser, isAuthenticated, logout } = useAuth();
  const rawParam = params?.userId;
  const userIdString = Array.isArray(rawParam) ? rawParam[0] : rawParam;
  const userId = userIdString ? Number(userIdString) : NaN;
  const isValidUserId = Number.isFinite(userId) && userId > 0;

  const [profile, setProfile] = useState<User | null>(null);
  const [profileError, setProfileError] = useState('');
  const [isProfileLoading, setProfileLoading] = useState(true);
  const [posts, setPosts] = useState<Post[]>([]);
  const [postsError, setPostsError] = useState('');
  const [isPostsLoading, setPostsLoading] = useState(true);
  const currentDisplayName = currentUser?.display_name || currentUser?.first_name || currentUser?.username || '';
  const currentInitial = (currentDisplayName || '?').charAt(0).toUpperCase();

  const renderMyPageIcon = () => {
    if (currentUser?.avatar) {
      return (
        <img
          src={currentUser.avatar}
          alt="マイページアイコン"
          className="h-5 w-5 rounded-full object-cover"
        />
      );
    }

    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-[10px] font-semibold text-white">
        {currentInitial}
      </span>
    );
  };

  useEffect(() => {
    if (!isValidUserId) {
      setProfile(null);
      setProfileError('指定されたユーザーが見つかりません。');
      setProfileLoading(false);
      return;
    }

    let cancelled = false;

    async function fetchProfile() {
      try {
        setProfileLoading(true);
        setProfileError('');
        const response = await usersApi.getPublicProfile(userId);

        if (cancelled) {
          return;
        }

        if (response.data) {
          setProfile(response.data);
        } else {
          setProfile(null);
          setProfileError(response.error?.message || 'ユーザー情報の取得に失敗しました');
        }
      } catch (error) {
        if (!cancelled) {
          setProfile(null);
          setProfileError('ユーザー情報の取得に失敗しました');
        }
      } finally {
        if (!cancelled) {
          setProfileLoading(false);
        }
      }
    }

    fetchProfile();

    return () => {
      cancelled = true;
    };
  }, [userId, isValidUserId]);

  useEffect(() => {
    if (!isValidUserId) {
      setPosts([]);
      setPostsError('ユーザーが見つかりませんでした。');
      setPostsLoading(false);
      return;
    }

    let cancelled = false;

    async function fetchPosts() {
      try {
        setPostsLoading(true);
        setPostsError('');
        const response = await postsApi.getPosts({ authorId: userId });

        if (cancelled) {
          return;
        }

        if (response.data) {
          setPosts(response.data);
        } else {
          setPosts([]);
          setPostsError(response.error?.message || '投稿の取得に失敗しました');
        }
      } catch (error) {
        if (!cancelled) {
          setPosts([]);
          setPostsError('投稿の取得に失敗しました');
        }
      } finally {
        if (!cancelled) {
          setPostsLoading(false);
        }
      }
    }

    fetchPosts();

    return () => {
      cancelled = true;
    };
  }, [userId, isValidUserId]);

  const isOwnProfile = Boolean(profile && currentUser && profile.id === currentUser.id);
  const displayName = profile?.display_name || profile?.username || 'ユーザー';
  const profileInitial = (profile?.display_name || profile?.username || '?').charAt(0).toUpperCase();

  const handleHashtagClick = (tag: string) => {
    if (!tag) {
      return;
    }
    const search = new URLSearchParams({ hashtag: tag });
    router.push(`/timeline?${search.toString()}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 lg:h-screen">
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
                  {(currentUser?.display_name || currentUser?.first_name || currentUser?.username) ?? ''}さん
                </span>
                <button
                  onClick={logout}
                  className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                >
                  ログアウト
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
        <div className="flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:px-8">
          {isProfileLoading ? (
            <div className="flex w-full items-center justify-center py-20">
              <div className="flex items-center space-x-3">
                <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
                <span className="text-gray-600">ユーザー情報を読み込み中...</span>
              </div>
            </div>
          ) : profileError ? (
            <div className="flex w-full items-center justify-center">
              <div className="max-w-md rounded-lg border border-red-200 bg-red-50 p-6 text-center shadow-sm">
                <h2 className="mb-2 text-lg font-semibold text-red-800">ユーザーが見つかりません</h2>
                <p className="mb-4 text-sm text-red-600">{profileError}</p>
                <Link
                  href="/timeline"
                  className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
                >
                  <MdPeopleOutline className="h-5 w-5" aria-hidden="true" />
                  <span>みんなの投稿へ戻る</span>
                </Link>
              </div>
            </div>
          ) : profile ? (
            <>
              <aside className="order-2 space-y-4 lg:order-1 lg:w-64 lg:flex-shrink-0">
                <div className="rounded-lg border bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-4">
                    <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-full bg-blue-100 ring-2 ring-blue-200">
                      {profile.avatar ? (
                        <img
                          src={profile.avatar}
                          alt={`${displayName}のアイコン`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-lg font-semibold text-blue-600">
                          {profileInitial}
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{displayName}</p>
                      <p className="text-xs text-gray-500">@{profile.username}</p>
                    </div>
                  </div>
                  {isOwnProfile ? (
                    <p className="mt-4 text-xs text-blue-600">
                      ご自身のページです。編集は{' '}
                      <Link href="/mypage" className="font-semibold text-blue-700 underline-offset-2 hover:underline">
                        マイページ
                      </Link>
                      から行えます。
                    </p>
                  ) : (
                    <p className="mt-4 text-xs text-gray-500">このページは閲覧専用です。</p>
                  )}
                </div>

                <div className="rounded-lg border bg-white shadow-sm">
                  <div className="border-b px-4 py-3 text-sm font-semibold text-gray-700">ナビゲーション</div>
                  <nav className="flex flex-col space-y-2 px-4 py-3 text-sm">
                    <Link
                      href="/timeline"
                      className="flex items-center gap-2 rounded-md px-3 py-2 font-medium text-gray-700 transition-colors hover:bg-blue-50 hover:text-blue-700"
                    >
                      <MdPeopleOutline className="h-5 w-5" aria-hidden="true" />
                      <span>みんなの投稿</span>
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

              <main className="order-1 flex-1 space-y-6 lg:order-2 lg:overflow-y-auto lg:pr-3">
                <div className="rounded-lg border bg-white px-6 py-5 shadow-sm">
                  <h1 className="text-xl font-semibold text-gray-900">{displayName}さんの投稿一覧</h1>
                  <p className="mt-1 text-sm text-gray-500">
                    投稿数: {profile.posts_count}件
                  </p>
                </div>

                {isPostsLoading ? (
                  <div className="flex justify-center py-16">
                    <div className="flex items-center space-x-3">
                      <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
                      <span className="text-gray-600">投稿を読み込み中...</span>
                    </div>
                  </div>
                ) : postsError ? (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
                    <h2 className="mb-2 text-lg font-semibold text-red-800">投稿を取得できませんでした</h2>
                    <p className="text-sm text-red-600">{postsError}</p>
                  </div>
                ) : posts.length === 0 ? (
                  <div className="rounded-lg border bg-white p-12 text-center shadow-sm">
                    <h2 className="mb-2 text-lg font-semibold text-gray-900">まだ投稿がありません</h2>
                    <p className="text-gray-500">公開されている投稿はありません。</p>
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
                                詳細ページで画像を見る
                              </span>
                            </Link>
                          </div>
                        )}
                        {post.hashtags && post.hashtags.length > 0 && (
                          <div className="mb-4 flex flex-wrap gap-2">
                            {post.hashtags.map((tag) => (
                              <button
                                key={`${post.id}-${tag.name}`}
                                type="button"
                                onClick={() => handleHashtagClick(tag.name)}
                                className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-200"
                              >
                                {tag.display}
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="flex items-center space-x-6 text-sm text-gray-500">
                          <span className="flex items-center space-x-2">
                            <FaRegHeart className="h-5 w-5" aria-hidden="true" />
                            <span>{post.likes_count}</span>
                          </span>
                          <span className="flex items-center space-x-2">
                            <FaRegComment className="h-5 w-5" aria-hidden="true" />
                            <span>{post.comments_count ?? 0}</span>
                          </span>
                          <Link
                            href={`/posts/${post.id}`}
                            className="text-sm font-medium text-blue-600 hover:underline"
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
                    {!isAuthenticated && (
                      <Link
                        href="/login"
                        className="flex items-center gap-2 rounded-md px-3 py-2 font-medium text-gray-700 transition-colors hover:bg-blue-50 hover:text-blue-700"
                      >
                        <MdLogin className="h-5 w-5" aria-hidden="true" />
                        <span>ログイン</span>
                      </Link>
                    )}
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
                    {isAuthenticated && (
                      <Link
                        href="/mypage"
                        className="flex items-center gap-2 rounded-md px-3 py-2 font-medium text-gray-700 transition-colors hover:bg-blue-50 hover:text-blue-700"
                      >
                        {renderMyPageIcon()}
                        <span>マイページ</span>
                      </Link>
                    )}
                    <Link
                      href="/posts/create"
                      className="flex items-center gap-2 rounded-md px-3 py-2 font-medium text-gray-700 transition-colors hover:bg-blue-50 hover:text-blue-700"
                    >
                      <FaRegPaperPlane className="h-5 w-5" aria-hidden="true" />
                      <span>投稿を作成</span>
                    </Link>
                  </nav>
                </div>
                <div className="rounded-lg border bg-white px-4 py-4 text-sm text-gray-600 shadow-sm">
                  <p className="mb-2 font-semibold text-gray-800">アクティビティ</p>
                  <ul className="space-y-1 text-sm">
                    <li>総投稿数: {profile.posts_count}件</li>
                    <li>公開投稿: {posts.length}件</li>
                  </ul>
                </div>
              </aside>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
