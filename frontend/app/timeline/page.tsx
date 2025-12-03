'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { FaHeart, FaRegComment, FaRegHeart, FaRegPaperPlane } from 'react-icons/fa';
import { MdLogin, MdTag } from 'react-icons/md';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { postsApi, type Post } from '@/lib/api';

function TimelinePageContent() {
  const { user, logout, isAuthenticated } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [activeHashtag, setActiveHashtag] = useState('');
  const [likePendingIds, setLikePendingIds] = useState<Record<number, boolean>>({});

  useEffect(() => {
    const paramValue = searchParams?.get('hashtag') ?? '';
    setActiveHashtag((prev) => (prev === paramValue ? prev : paramValue));
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;

    async function fetchPosts() {
      try {
        setIsLoading(true);
        setError('');

        const response = await postsApi.getPosts(activeHashtag ? { hashtag: activeHashtag } : undefined);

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
          setIsLoading(false);
        }
      }
    }

    fetchPosts();

    return () => {
      cancelled = true;
    };
  }, [activeHashtag]);

  const handleHashtagClick = (tag: string) => {
    if (!tag || tag === activeHashtag) {
      return;
    }
    setActiveHashtag(tag);
    const nextParams = new URLSearchParams(searchParams?.toString() ?? '');
    nextParams.set('hashtag', tag);
    const query = nextParams.toString();
    router.push(query ? `/timeline?${query}` : '/timeline');
  };

  const handleClearHashtag = () => {
    if (!activeHashtag) {
      return;
    }
    setActiveHashtag('');
    const nextParams = new URLSearchParams(searchParams?.toString() ?? '');
    nextParams.delete('hashtag');
    const query = nextParams.toString();
    router.push(query ? `/timeline?${query}` : '/timeline');
  };

  const handleToggleLike = async (postId: number) => {
    if (!isAuthenticated) {
      const currentQuery = searchParams?.toString() ?? '';
      const redirectTarget = currentQuery ? `/timeline?${currentQuery}` : '/timeline';
      router.push(`/login?redirect=${encodeURIComponent(redirectTarget)}`);
      return;
    }

    const targetPost = posts.find((item) => item.id === postId);
    if (!targetPost) {
      return;
    }

    if (targetPost.author?.id === user?.id) {
      return;
    }

    if (likePendingIds[postId]) {
      return;
    }

    setLikePendingIds((prev) => ({ ...prev, [postId]: true }));

    let previousState: { is_liked: boolean; likes_count: number } | null = null;

    setPosts((prev) =>
      prev.map((item) => {
        if (item.id !== postId) {
          return item;
        }
        previousState = { is_liked: item.is_liked, likes_count: item.likes_count };
        const nextLiked = !item.is_liked;
        const nextLikesCount = Math.max(0, item.likes_count + (nextLiked ? 1 : -1));
        return {
          ...item,
          is_liked: nextLiked,
          likes_count: nextLikesCount,
        };
      }),
    );

    const { data, error: toggleError } = await postsApi.toggleLike(postId);

    if (data) {
      setPosts((prev) =>
        prev.map((item) =>
          item.id === postId
            ? {
                ...item,
                is_liked: data.is_liked,
                likes_count: data.likes_count,
              }
            : item,
        ),
      );
    } else if (previousState) {
      const { is_liked, likes_count } = previousState;
      setPosts((prev) =>
        prev.map((item) =>
          item.id === postId
            ? {
                ...item,
                is_liked,
                likes_count,
              }
            : item,
        ),
      );
    }

    if (!data && toggleError) {
      console.error('Failed to toggle like', toggleError);
    }

    setLikePendingIds((prev) => {
      const next = { ...prev };
      delete next[postId];
      return next;
    });
  };

  const popularHashtags = useMemo(() => {
    const counts = new Map<string, { name: string; display: string; count: number }>();

    posts.forEach((post) => {
      post.hashtags?.forEach((tag) => {
        if (!tag?.name) {
          return;
        }
        const existing = counts.get(tag.name);
        if (existing) {
          existing.count += 1;
        } else {
          counts.set(tag.name, {
            name: tag.name,
            display: tag.display || `#${tag.name}`,
            count: 1,
          });
        }
      });
    });

    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [posts]);

  const totalPosts = posts.length;
  const userDisplayName = user?.display_name || user?.first_name || user?.username || '';
  const userInitial = (userDisplayName || '?').charAt(0).toUpperCase();

  const renderMyPageIcon = () => {
    if (user?.avatar) {
      return (
        <img
          src={user.avatar}
          alt="マイページアイコン"
          className="h-6 w-6 rounded-full object-cover"
        />
      );
    }

    return (
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 text-xs font-semibold text-white">
        {userInitial}
      </span>
    );
  };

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
                  {(user?.display_name || user?.first_name || user?.username) ?? ''}さん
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
          <aside className="order-2 space-y-4 lg:order-1 lg:w-60 lg:flex-shrink-0">
            <div className="rounded-lg border bg-white shadow-sm">
              <div className="border-b px-4 py-3 text-sm font-semibold text-gray-700">人気のハッシュタグ</div>
              <div className="space-y-2 px-4 py-3 text-sm">
                {activeHashtag && (
                  <button
                    type="button"
                    onClick={handleClearHashtag}
                    className="flex w-full items-center justify-between rounded-md border border-blue-200 px-3 py-2 text-left font-medium text-blue-700 transition-colors hover:bg-blue-50"
                  >
                    <span>フィルターを解除</span>
                    <span className="text-xs text-blue-500">#{activeHashtag}</span>
                  </button>
                )}
                {popularHashtags.length > 0 ? (
                  popularHashtags.map((tag) => {
                    const isActive = activeHashtag === tag.name;
                    return (
                      <button
                        key={tag.name}
                        type="button"
                        onClick={() => handleHashtagClick(tag.name)}
                        className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left font-medium transition-colors ${
                          isActive ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                        }`}
                      >
                        <span>{tag.display}</span>
                        <span className={`text-xs ${isActive ? 'text-white/80' : 'text-blue-600/70'}`}>×{tag.count}</span>
                      </button>
                    );
                  })
                ) : (
                  <p className="text-xs text-gray-500">まだ人気のハッシュタグはありません。</p>
                )}
              </div>
            </div>

            <div className="rounded-lg border bg-white px-4 py-4 text-sm text-gray-600 shadow-sm">
              <p className="mb-2 font-semibold text-gray-800">タイムライン情報</p>
              <p>投稿数: {totalPosts}件</p>
              {activeHashtag ? (
                <div className="mt-2 space-y-2 text-xs text-blue-600">
                  <p>フィルター中: #{activeHashtag}</p>
                  <button
                    type="button"
                    onClick={handleClearHashtag}
                    className="rounded-md border border-blue-200 px-3 py-1 font-medium text-blue-600 transition-colors hover:bg-blue-50"
                  >
                    フィルターを解除
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-xs text-gray-500">ハッシュタグをクリックして投稿を絞り込めます。</p>
              )}
            </div>
          </aside>

          <main className="order-1 flex-1 space-y-6 lg:order-2 lg:overflow-y-auto lg:pr-3">
            <div className="space-y-6">
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
                  <span className="ml-2 text-gray-600">投稿を読み込み中...</span>
                </div>
              ) : error ? (
                <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
                  <h3 className="mb-2 text-lg font-medium text-red-800">エラーが発生しました</h3>
                  <p className="text-red-600">{error}</p>
                </div>
              ) : totalPosts === 0 ? (
                <div className="rounded-lg border bg-white p-12 text-center shadow-sm">
                  <h3 className="mb-2 text-lg font-medium text-gray-900">投稿がありません</h3>
                  <p className="text-gray-500">左のバーから新しい投稿を作成してタイムラインを始めましょう！</p>
                </div>
              ) : (
                <>
                  {posts.map((postItem) => {
                    const isOwnPost = postItem.author?.id === user?.id;
                    const isPending = Boolean(likePendingIds[postItem.id]);
                    const HeartIcon = postItem.is_liked ? FaHeart : FaRegHeart;
                    const displayName =
                      postItem.author?.display_name ||
                      postItem.display_author_name ||
                      postItem.anonymous_name ||
                      '匿名ユーザー';
                    const avatarUrl = postItem.author?.avatar || null;
                    const initials = (displayName || '匿名').charAt(0).toUpperCase();
                    const isAnonymous = !postItem.author;
                    const profileHref = postItem.author?.id ? `/users/${postItem.author.id}` : null;

                    return (
                      <div key={postItem.id} className="rounded-lg border bg-white p-6 shadow-sm">
                        <div className="mb-4 flex items-start justify-between">
                          <div className="flex items-center">
                            {profileHref ? (
                              <Link
                                href={profileHref}
                                className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-blue-500 text-white transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                                aria-label={`${displayName}のマイページ`}
                              >
                                {avatarUrl ? (
                                  <img
                                    src={avatarUrl}
                                    alt={`${displayName}のアイコン`}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <span className="font-medium">{initials}</span>
                                )}
                              </Link>
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-blue-500 text-white">
                                {avatarUrl ? (
                                  <img
                                    src={avatarUrl}
                                    alt={`${displayName}のアイコン`}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <span className="font-medium">{initials}</span>
                                )}
                              </div>
                            )}
                            <div className="ml-3">
                              <h3 className="font-medium text-gray-900">
                                {profileHref ? (
                                  <Link
                                    href={profileHref}
                                    className="transition-colors hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                                  >
                                    {displayName}
                                  </Link>
                                ) : (
                                  <span>{displayName}</span>
                                )}
                                {isAnonymous && (
                                  <span className="ml-2 inline-flex items-center rounded px-2 py-0.5 text-xs font-medium text-gray-800">
                                    匿名
                                  </span>
                                )}
                              </h3>
                              <p className="text-sm text-gray-500">{formatTime(postItem.created_at)}</p>
                            </div>
                          </div>
                        </div>
                        <div className="mb-4">
                          <p className="whitespace-pre-wrap text-gray-900">{postItem.content}</p>
                        </div>
                        {postItem.image && (
                          <div className="mb-4">
                            <Link href={`/posts/${postItem.id}`} className="group block">
                              <img
                                src={postItem.image}
                                alt="投稿画像"
                                className="max-h-96 w-full rounded-lg border bg-gray-100 object-contain transition-transform duration-200 group-hover:scale-[1.01]"
                              />
                              <span className="mt-2 block text-center text-xs text-blue-600 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                                画像をクリックして詳細を見る
                              </span>
                            </Link>
                          </div>
                        )}
                        {postItem.hashtags && postItem.hashtags.length > 0 && (
                          <div className="mb-4 flex flex-wrap gap-2">
                            {postItem.hashtags.map((tag) => (
                              <button
                                key={tag.name}
                                type="button"
                                onClick={() => handleHashtagClick(tag.name)}
                                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                                  activeHashtag === tag.name
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                                }`}
                              >
                                {tag.display}
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="flex items-center space-x-6 text-sm text-gray-500">
                          <button
                            type="button"
                            onClick={() => handleToggleLike(postItem.id)}
                            disabled={isOwnPost || isPending}
                            className={`flex items-center space-x-2 rounded-md px-2 py-1 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-200 focus:ring-offset-1 focus:ring-offset-white ${
                              postItem.is_liked ? 'text-red-500' : 'text-gray-500'
                            } ${
                              isOwnPost || isPending
                                ? 'cursor-not-allowed opacity-60'
                                : 'hover:text-red-500 focus:text-red-500'
                            }`}
                            aria-pressed={postItem.is_liked}
                            aria-label={postItem.is_liked ? 'いいねを取り消す' : 'いいねする'}
                            title={
                              isOwnPost
                                ? '自分の投稿にはいいねできません'
                                : postItem.is_liked
                                  ? 'いいねを取り消す'
                                  : 'いいねする'
                            }
                          >
                            <HeartIcon className="h-5 w-5" aria-hidden="true" />
                            <span>{postItem.likes_count}</span>
                          </button>
                          <span className="flex items-center space-x-2">
                            <FaRegComment className="h-5 w-5" aria-hidden="true" />
                            <span>{postItem.comments_count ?? 0}</span>
                          </span>
                          <span className="text-sm">ID: {postItem.id}</span>
                          <Link
                            href={`/posts/${postItem.id}`}
                            className="text-sm font-medium text-blue-600 hover:underline"
                          >
                            詳細を見る
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </main>

          <aside className="order-3 space-y-4 lg:w-60 lg:flex-shrink-0">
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
              <p className="mb-2 font-semibold text-gray-800">投稿のヒント</p>
              <ul className="list-disc space-y-1 pl-4">
                <li>感じたことを気軽にシェアしましょう。</li>
                <li>ハッシュタグで同じ話題を見つけやすく。</li>
                <li>画像はクリックで拡大表示できます。</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default function TimelinePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50">
          <div className="flex items-center space-x-2 text-gray-600">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
            <span>タイムラインを読み込み中...</span>
          </div>
        </div>
      }
    >
      <TimelinePageContent />
    </Suspense>
  );
}