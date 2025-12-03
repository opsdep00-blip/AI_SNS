'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { MdLogin, MdPeopleOutline, MdTag } from 'react-icons/md';
import { FaRegPaperPlane } from 'react-icons/fa';
import { useAuth } from '@/contexts/AuthContext';
import { hashtagsApi, postsApi, type HashtagSummary, type Post } from '@/lib/api';

function formatTime(dateString: string): string {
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

const MAX_FETCH_LIMIT = 50;

export default function TagsPage() {
  const { user, isAuthenticated, logout } = useAuth();

  const [searchInput, setSearchInput] = useState('');
  const [hashtags, setHashtags] = useState<HashtagSummary[]>([]);
  const [isLoadingTags, setIsLoadingTags] = useState(true);
  const [tagsError, setTagsError] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState(false);
  const [postsError, setPostsError] = useState('');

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

  const loadHashtags = useCallback(async (query?: string) => {
    setIsLoadingTags(true);
    setTagsError('');

    const response = await hashtagsApi.list({ query, limit: MAX_FETCH_LIMIT });

    if (response.data) {
      const fetched = response.data;
      setHashtags(fetched);
      setSelectedTag((prev) => {
        if (prev && fetched.some((tag) => tag.name === prev)) {
          return prev;
        }
        return fetched.length > 0 ? fetched[0].name : null;
      });
    } else if (response.error) {
      setHashtags([]);
      setSelectedTag(null);
      setTagsError(response.error.message || 'ハッシュタグの取得に失敗しました');
    }

    setIsLoadingTags(false);
  }, []);

  useEffect(() => {
    loadHashtags();
  }, [loadHashtags]);

  const handleSearchSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await loadHashtags(searchInput.trim());
  };

  const handleResetSearch = async () => {
    setSearchInput('');
    await loadHashtags();
  };

  useEffect(() => {
    if (!selectedTag) {
      setPosts([]);
      setPostsError('');
      return;
    }

    let cancelled = false;
    setIsLoadingPosts(true);
    setPostsError('');

    (async () => {
      const response = await postsApi.getPosts({ hashtag: selectedTag });

      if (cancelled) {
        return;
      }

      if (response.data) {
        setPosts(response.data);
      } else if (response.error) {
        setPosts([]);
        setPostsError(response.error.message || '投稿の取得に失敗しました');
      }

      setIsLoadingPosts(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedTag]);

  const selectedTagDisplay = useMemo(() => {
    if (!selectedTag) {
      return '';
    }
    const matched = hashtags.find((tag) => tag.name === selectedTag);
    return matched ? matched.display : `#${selectedTag}`;
  }, [hashtags, selectedTag]);

  const handleSelectTag = (tagName: string) => {
    setSelectedTag(tagName);
  };

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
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
              <p className="mb-2 font-semibold text-gray-800">使い方のヒント</p>
              <ul className="list-disc space-y-1 pl-4">
                <li>気になるキーワードでハッシュタグを検索できます。</li>
                <li>タグをクリックすると関連する投稿が表示されます。</li>
                <li>人気タグは投稿数順で並んでいます。</li>
              </ul>
            </div>
          </aside>

          <main className="order-1 flex-1 space-y-6 lg:order-2 lg:overflow-y-auto lg:pr-3">
            <section className="rounded-lg border bg-white p-6 shadow-sm">
              <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">ハッシュタグを探す</h1>
                  <p className="text-sm text-gray-600">検索して気になるトピックの投稿をチェックしましょう。</p>
                </div>
                <form onSubmit={handleSearchSubmit} className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="#example など"
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
                    >
                      検索
                    </button>
                    <button
                      type="button"
                      onClick={handleResetSearch}
                      className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 transition-colors hover:border-blue-200 hover:text-blue-600"
                    >
                      クリア
                    </button>
                  </div>
                </form>
              </header>

              <div className="mt-6">
                {isLoadingTags ? (
                  <div className="flex items-center justify-center py-12 text-sm text-gray-600">
                    <div className="h-5 w-5 animate-spin rounded-full border-b-2 border-blue-600" aria-hidden="true" />
                    <span className="ml-2">ハッシュタグを読み込み中です...</span>
                  </div>
                ) : tagsError ? (
                  <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {tagsError}
                  </div>
                ) : hashtags.length === 0 ? (
                  <div className="rounded-md border border-gray-200 bg-gray-50 px-4 py-6 text-center text-sm text-gray-600">
                    条件に一致するハッシュタグが見つかりませんでした。
                  </div>
                ) : (
                  <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {hashtags.map((tag) => (
                      <li key={tag.name}>
                        <button
                          type="button"
                          onClick={() => handleSelectTag(tag.name)}
                          className={`flex w-full items-center justify-between rounded-md border px-4 py-3 text-left transition-colors ${
                            selectedTag === tag.name
                              ? 'border-blue-500 bg-blue-50 text-blue-700'
                              : 'border-gray-200 bg-white hover:border-blue-200 hover:bg-blue-50'
                          }`}
                        >
                          <span className="flex items-center gap-2 font-medium">
                            <MdTag className="h-5 w-5" aria-hidden="true" />
                            <span>{tag.display}</span>
                          </span>
                          <span className="text-xs text-gray-500">{tag.posts_count}件</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <section className="rounded-lg border bg-white p-6 shadow-sm">
              <header className="mb-4 flex flex-col gap-1">
                <h2 className="text-xl font-semibold text-gray-900">
                  {selectedTagDisplay ? `${selectedTagDisplay} の投稿` : 'タグを選択してください'}
                </h2>
                {selectedTag && (
                  <p className="text-sm text-gray-500">
                    最新の投稿を時系列で表示しています。
                  </p>
                )}
              </header>

              {!selectedTag ? (
                <div className="rounded-md border border-dashed border-gray-300 bg-gray-50 px-4 py-10 text-center text-sm text-gray-600">
                  左の一覧からハッシュタグを選んでください。
                </div>
              ) : isLoadingPosts ? (
                <div className="flex items-center justify-center py-12 text-sm text-gray-600">
                  <div className="h-5 w-5 animate-spin rounded-full border-b-2 border-blue-600" aria-hidden="true" />
                  <span className="ml-2">投稿を読み込み中です...</span>
                </div>
              ) : postsError ? (
                <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {postsError}
                </div>
              ) : posts.length === 0 ? (
                <div className="rounded-md border border-gray-200 bg-gray-50 px-4 py-6 text-center text-sm text-gray-600">
                  このハッシュタグの投稿はまだありません。
                </div>
              ) : (
                <div className="space-y-6">
                  {posts.map((post) => {
                    const displayName =
                      post.display_author_name ||
                      post.author?.display_name ||
                      post.author?.username ||
                      post.anonymous_name ||
                      '匿名ユーザー';
                    const avatarUrl = post.author?.avatar ?? null;
                    const initials = (displayName || '?').charAt(0).toUpperCase();
                    const postUrl = `/posts/${post.id}`;

                    return (
                      <article key={post.id} className="rounded-lg border bg-white p-5 shadow-sm">
                        <div className="mb-4 flex items-center">
                          <div className="mr-3 h-10 w-10 overflow-hidden rounded-full bg-blue-100 text-blue-600">
                            {avatarUrl ? (
                              <img src={avatarUrl} alt={`${displayName}のアイコン`} className="h-full w-full object-cover" />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-sm font-semibold">
                                {initials}
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900">{displayName}</p>
                            <p className="text-xs text-gray-500">{formatTime(post.created_at)}</p>
                          </div>
                        </div>

                        <div className="mb-4 whitespace-pre-wrap text-gray-900">{post.content}</div>

                        {post.image && (
                          <div className="mb-4">
                            <Link href={postUrl} className="group block">
                              <img
                                src={post.image}
                                alt="投稿画像"
                                className="max-h-80 w-full rounded-md border bg-gray-100 object-contain transition-transform duration-200 group-hover:scale-[1.01]"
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
                              <button
                                key={`${post.id}-${tag.name}`}
                                type="button"
                                onClick={() => handleSelectTag(tag.name)}
                                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                                  selectedTag === tag.name
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                                }`}
                              >
                                {tag.display}
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between text-sm text-gray-500">
                          <span>いいね {post.likes_count}</span>
                          <Link href={postUrl} className="font-medium text-blue-600 hover:underline">
                            詳細を見る
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </main>

          <aside className="order-3 space-y-4 lg:w-60 lg:flex-shrink-0">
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
          </aside>
        </div>
      </div>
    </div>
  );
}
