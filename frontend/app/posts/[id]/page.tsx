'use client';

import { useEffect, useMemo, useState, FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { MdPeopleOutline } from 'react-icons/md';
import { postsApi, Post, commentsApi, Comment } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

export default function PostDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, logout, isAuthenticated } = useAuth();
  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const postId = Number(rawId);
  const [post, setPost] = useState<Post | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsFetchError, setCommentsFetchError] = useState('');
  const [commentError, setCommentError] = useState('');
  const [commentContent, setCommentContent] = useState('');
  const [anonymousName, setAnonymousName] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  useEffect(() => {
    if (!postId || Number.isNaN(postId)) {
      setError('無効な投稿IDです。');
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    const fetchPost = async () => {
      setIsLoading(true);
      const response = await postsApi.getPost(postId);
      if (cancelled) {
        return;
      }

      if (response.data) {
        setPost(response.data);
        setError('');
      } else {
        setError(response.error?.message || '投稿の取得に失敗しました');
        setPost(null);
      }
      setIsLoading(false);
    };

    fetchPost();

    return () => {
      cancelled = true;
    };
  }, [postId]);

  useEffect(() => {
    if (!postId || Number.isNaN(postId)) {
      return;
    }

    let cancelled = false;

    const fetchComments = async () => {
      setCommentsLoading(true);
      const response = await commentsApi.getComments(postId);

      if (cancelled) {
        return;
      }

      if (response.data) {
        const fetchedComments = response.data;
        setComments(fetchedComments);
        setCommentsFetchError('');
        setPost((prev) => {
          if (!prev) {
            return prev;
          }
          return { ...prev, comments_count: fetchedComments.length };
        });
      } else {
        setCommentsFetchError(response.error?.message || 'コメントの取得に失敗しました');
        setComments([]);
        setPost((prev) => {
          if (!prev) {
            return prev;
          }
          return { ...prev, comments_count: 0 };
        });
      }

      setCommentsLoading(false);
    };

    fetchComments();

    return () => {
      cancelled = true;
    };
  }, [postId]);

  const displayAuthorName = useMemo(() => {
    if (!post) {
      return '';
    }
    return (
      post.author?.display_name ||
      post.display_author_name ||
      post.author?.username ||
      post.anonymous_name ||
      '匿名ユーザー'
    );
  }, [post]);

  const createdAtLabel = post ? new Date(post.created_at).toLocaleString('ja-JP') : '';
  const updatedAtLabel = post?.updated_at ? new Date(post.updated_at).toLocaleString('ja-JP') : null;

  const formatRelativeTime = (dateString: string) => {
    const date = new Date(dateString);
    const diffMs = Date.now() - date.getTime();

    if (Number.isNaN(diffMs)) {
      return '';
    }

    const minutes = Math.floor(diffMs / 60000);
    const hours = Math.floor(diffMs / 3600000);
    const days = Math.floor(diffMs / 86400000);

    if (minutes < 1) return 'たった今';
    if (minutes < 60) return `${minutes}分前`;
    if (hours < 24) return `${hours}時間前`;
    if (days < 7) return `${days}日前`;

    return date.toLocaleString('ja-JP');
  };

  const handleHashtagClick = (tag: string) => {
    const query = tag ? `?hashtag=${encodeURIComponent(tag)}` : '';
    router.push(`/timeline${query}`);
  };

  const openImageModal = () => {
    if (post?.image) {
      setIsImageModalOpen(true);
    }
  };

  const closeImageModal = () => {
    setIsImageModalOpen(false);
  };

  useEffect(() => {
    if (!isImageModalOpen) {
      return;
    }

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isImageModalOpen]);

  const handleSubmitComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!postId || Number.isNaN(postId)) {
      return;
    }

    const trimmedContent = commentContent.trim();
    const trimmedName = anonymousName.trim();

    if (!trimmedContent) {
      setCommentError('コメント内容を入力してください。');
      return;
    }

    if (!isAuthenticated && !trimmedName) {
      setCommentError('表示名を入力してください。');
      return;
    }

    try {
      setIsSubmittingComment(true);
      setCommentError('');

      const response = await commentsApi.createComment(postId, {
        content: trimmedContent,
        anonymous_name: isAuthenticated ? undefined : trimmedName,
      });

      if (response.data) {
        const newComment = response.data;
        setComments((prev) => [...prev, newComment]);
        setCommentContent('');
        if (!isAuthenticated) {
          setAnonymousName('');
        }
        setPost((prev) => {
          if (!prev) {
            return prev;
          }
          const currentCount = typeof prev.comments_count === 'number' ? prev.comments_count : 0;
          return { ...prev, comments_count: currentCount + 1 };
        });
      } else {
        setCommentError(response.error?.message || 'コメントの投稿に失敗しました');
      }
    } catch (submissionError) {
      console.error('Failed to submit comment:', submissionError);
      setCommentError('コメントの投稿中にエラーが発生しました。');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <Link href="/timeline" className="text-xl font-bold text-blue-600">
                SNS App
              </Link>
              <div className="hidden md:flex ml-8 space-x-6">
                <Link
                  href="/timeline"
                  className="flex items-center gap-2 border-b-2 border-blue-600 px-1 py-2 text-sm font-medium text-blue-600"
                >
                  <MdPeopleOutline className="h-4 w-4" aria-hidden="true" />
                  <span>みんなの投稿</span>
                </Link>
                <Link
                  href="/posts/create"
                  className="text-gray-500 hover:text-blue-600 px-1 py-2 text-sm font-medium"
                >
                  投稿作成
                </Link>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              {isAuthenticated ? (
                <>
                  <span className="text-gray-700 text-sm">
                    {(user?.display_name || user?.first_name || user?.username) ?? ''}さん
                  </span>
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

      <div className="max-w-3xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <Link
          href="/timeline"
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-700"
        >
          ←
          <MdPeopleOutline className="h-4 w-4" aria-hidden="true" />
          <span>みんなの投稿に戻る</span>
        </Link>

        {isLoading ? (
          <div className="bg-white border rounded-lg shadow-sm p-12 text-center">
            <div className="flex flex-col items-center space-y-4">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <p className="text-gray-600">投稿を読み込み中です...</p>
            </div>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
            <h3 className="text-lg font-medium text-red-800 mb-2">エラーが発生しました</h3>
            <p className="text-red-600 mb-4">{error}</p>
            <Link
              href="/timeline"
              className="inline-flex items-center gap-2 rounded-md border border-transparent bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
            >
              <MdPeopleOutline className="h-4 w-4" aria-hidden="true" />
              <span>みんなの投稿へ戻る</span>
            </Link>
          </div>
        ) : post ? (
          <article className="bg-white rounded-lg shadow-sm border p-6">
            <header className="mb-6 flex items-start justify-between">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center text-lg font-semibold text-white">
                  {displayAuthorName.charAt(0).toUpperCase()}
                </div>
                <div className="ml-4">
                  <h1 className="text-xl font-bold text-gray-900">{displayAuthorName}</h1>
                  <p className="text-sm text-gray-500">公開日: {createdAtLabel}</p>
                  {updatedAtLabel && (
                    <p className="text-xs text-gray-400">最終更新: {updatedAtLabel}</p>
                  )}
                </div>
              </div>
              <div className="text-right text-sm text-gray-500">
                <div className="font-medium">いいね: {post.likes_count}</div>
                <div>ID: {post.id}</div>
              </div>
            </header>

            <section className="mb-6">
              <p className="whitespace-pre-wrap text-gray-900 leading-relaxed">{post.content}</p>
            </section>

            {post.image && (
              <section className="mb-6">
                <button
                  type="button"
                  onClick={openImageModal}
                  className="group relative block w-full"
                  aria-label="画像を拡大表示"
                >
                  <img
                    src={post.image}
                    alt="投稿画像"
                    className="max-h-[28rem] w-full rounded-lg border bg-gray-100 object-contain transition-transform duration-200 group-hover:scale-[1.01]"
                  />
                  <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 text-xs text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    クリックで拡大
                  </span>
                </button>
              </section>
            )}

            {post.hashtags && post.hashtags.length > 0 && (
              <section className="mb-6 flex flex-wrap gap-2">
                {post.hashtags.map((tag) => (
                  <button
                    key={tag.name}
                    type="button"
                    onClick={() => handleHashtagClick(tag.name)}
                    className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-200"
                  >
                    {tag.display}
                  </button>
                ))}
              </section>
            )}

            <footer className="flex items-center justify-between text-sm text-gray-500">
              <div>
                <span>公開: {createdAtLabel}</span>
                {updatedAtLabel && <span className="ml-4">更新: {updatedAtLabel}</span>}
              </div>
              <Link
                href="/timeline"
                className="inline-flex items-center gap-2 text-blue-600 hover:underline"
              >
                <MdPeopleOutline className="h-4 w-4" aria-hidden="true" />
                <span>みんなの投稿へ戻る</span>
              </Link>
            </footer>

            <section className="mt-8 border-t pt-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">コメント</h2>
                <span className="text-sm text-gray-500">
                  {post.comments_count ?? 0}件
                </span>
              </div>

              <form onSubmit={handleSubmitComment} className="mt-4 space-y-4">
                {!isAuthenticated && (
                  <div>
                    <label htmlFor="comment-name" className="block text-sm font-medium text-gray-700">
                      表示名
                    </label>
                    <input
                      id="comment-name"
                      type="text"
                      value={anonymousName}
                      onChange={(event) => {
                        setAnonymousName(event.target.value);
                        setCommentError('');
                      }}
                      maxLength={50}
                      className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="匿名ユーザー"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="comment-content" className="block text-sm font-medium text-gray-700">
                    コメント内容
                  </label>
                  <textarea
                    id="comment-content"
                    value={commentContent}
                    onChange={(event) => {
                      setCommentContent(event.target.value);
                      setCommentError('');
                    }}
                    maxLength={300}
                    rows={4}
                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    placeholder="コメントを入力してください"
                  />
                  <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
                    <span>{commentContent.length}/300</span>
                    <button
                      type="submit"
                      disabled={isSubmittingComment}
                      className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
                    >
                      {isSubmittingComment ? '送信中...' : 'コメントを投稿'}
                    </button>
                  </div>
                </div>

                {commentError && (
                  <p className="text-sm text-red-600">{commentError}</p>
                )}
              </form>

              <div className="mt-6">
                {commentsLoading ? (
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <div className="h-4 w-4 animate-spin rounded-full border-b-2 border-blue-600" />
                    <span>コメントを読み込み中...</span>
                  </div>
                ) : commentsFetchError ? (
                  <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {commentsFetchError}
                  </div>
                ) : comments.length === 0 ? (
                  <p className="text-sm text-gray-500">まだコメントはありません。</p>
                ) : (
                  <ul className="space-y-4">
                    {comments.map((comment) => (
                      <li key={comment.id} className="rounded-lg border border-gray-200 bg-gray-50 p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-semibold text-gray-800">
                              {comment.display_author_name || comment.anonymous_name || '匿名ユーザー'}
                            </p>
                            {comment.is_anonymous && (
                              <span className="mt-0.5 inline-block rounded-full bg-gray-200 px-2 py-0.5 text-[11px] font-medium text-gray-600">
                                匿名
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-gray-500">{formatRelativeTime(comment.created_at)}</span>
                        </div>
                        <p className="mt-3 whitespace-pre-wrap text-sm text-gray-800">{comment.content}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </article>
        ) : null}
      </div>

      {isImageModalOpen && post?.image && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          onClick={closeImageModal}
        >
          <button
            type="button"
            className="absolute top-4 right-4 rounded-full bg-white/20 px-3 py-2 text-sm font-medium text-white backdrop-blur hover:bg-white/30"
            onClick={closeImageModal}
          >
            閉じる
          </button>
          <div
            className="relative max-h-[90vh] w-full max-w-5xl"
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={post.image}
              alt="拡大表示された投稿画像"
              className="max-h-[90vh] w-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
