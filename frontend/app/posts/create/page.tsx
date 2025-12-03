/**
 * 投稿作成ページ
 * 認証済みユーザーと匿名ユーザーの両方に対応
 */
'use client';

import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { MdPeopleOutline } from 'react-icons/md';
import { FaRegPaperPlane } from 'react-icons/fa';
import { useAuth } from '@/contexts/AuthContext';
import { postsApi } from '@/lib/api';

export default function CreatePostPage() {
  const { user, isAuthenticated, logout } = useAuth();
  const router = useRouter();

  // フォームの状態管理
  const [content, setContent] = useState('');
  const [anonymousName, setAnonymousName] = useState('匿名ユーザー');
  const [hashtagsInput, setHashtagsInput] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  /**
   * フォーム送信処理
   */
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    // バリデーション
    if (!content.trim()) {
      setError('投稿内容を入力してください');
      return;
    }
    
    if (content.length > 500) {
      setError('投稿内容は500文字以内で入力してください');
      return;
    }

    if (!isAuthenticated && (!anonymousName.trim() || anonymousName.length > 50)) {
      setError('表示名は1文字以上50文字以内で入力してください');
      return;
    }
    
    setIsSubmitting(true);
    setError('');
    
    try {
      const hashtags = hashtagsInput
        .split(/[\s,]+/)
        .map((tag) => tag.replace(/^#|^＃/, '').trim())
        .filter((tag) => tag.length > 0);

      const postData = {
        content: content.trim(),
        ...(isAuthenticated ? {} : { anonymous_name: anonymousName.trim() }),
        ...(imageFile ? { image: imageFile } : {}),
        ...(hashtags.length > 0 ? { hashtags } : {}),
      };

      const response = await postsApi.createPost(postData);
      
      if (response.error) {
        if (response.error.errors && typeof response.error.errors === 'object') {
          const errorMessages = Object.values(response.error.errors).flat();
          setError(errorMessages.join(', '));
        } else {
          setError(response.error.message || '投稿の作成に失敗しました');
        }
      } else {
        // 投稿作成成功 - フォームをリセットしてタイムラインページにリダイレクト
        console.log('✅ 投稿が正常に作成されました:', response.data);
        setContent('');
        setAnonymousName('匿名ユーザー');
        setHashtagsInput('');
        if (imagePreview) {
          URL.revokeObjectURL(imagePreview);
        }
        setImagePreview(null);
        setImageFile(null);
        
        // 少し遅延をつけて、ユーザーに成功を伝える
        setTimeout(() => {
          router.push('/timeline');
        }, 100);
      }
    } catch (err) {
      console.error('投稿作成エラー:', err);
      setError('ネットワークエラーが発生しました');
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * 文字数カウント
   */
  const characterCount = content.length;
  const isOverLimit = characterCount > 500;

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;

    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }

    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    } else {
      setImageFile(null);
      setImagePreview(null);
    }
  };

  const handleRemoveImage = () => {
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(null);
    setImagePreview(null);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ナビゲーションバー */}
      <nav className="border-b bg-white shadow-sm">
        <div className="mx-auto h-16 max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-full items-center justify-between">
            <div className="flex items-center">
              <Link href="/timeline" className="text-xl font-bold text-gray-900">
                SNS App
              </Link>
              <div className="ml-8 hidden space-x-6 md:flex">
                <Link
                  href="/timeline"
                  className="flex items-center gap-2 border-b-2 border-blue-600 px-1 py-2 text-sm font-medium text-blue-600"
                >
                  <MdPeopleOutline className="h-4 w-4" aria-hidden="true" />
                  <span>みんなの投稿</span>
                </Link>
                {isAuthenticated && (
                  <Link
                    href="/posts/create"
                    className="flex items-center gap-2 px-1 py-2 text-sm font-medium text-gray-500 transition-colors hover:text-blue-600"
                  >
                    <FaRegPaperPlane className="h-4 w-4" aria-hidden="true" />
                    <span>投稿作成</span>
                  </Link>
                )}
              </div>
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
                    href="/timeline"
                    className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-gray-500 transition-colors hover:text-gray-700"
                  >
                    <MdPeopleOutline className="h-4 w-4" aria-hidden="true" />
                    <span>みんなの投稿</span>
                  </Link>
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
        </div>
      </nav>

      {/* メインコンテンツ */}
      <div className="max-w-2xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-lg shadow-sm border p-6">
          {/* ヘッダー */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              新しい投稿を作成
            </h1>
            <p className="text-gray-600">
              {isAuthenticated 
                ? '今何を考えていますか？あなたの thoughts をシェアしましょう。'
                : '匿名で投稿できます。お気軽にご投稿ください。'
              }
            </p>
          </div>

          {/* 投稿フォーム */}
          <form onSubmit={handleSubmit} encType="multipart/form-data">
            {/* エラーメッセージ表示 */}
            {error && (
              <div className="mb-4 rounded-md bg-red-50 p-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-red-800">
                      {error}
                    </h3>
                  </div>
                </div>
              </div>
            )}

            {/* 匿名投稿時の表示名入力 */}
            {!isAuthenticated && (
              <div className="mb-4">
                <label htmlFor="anonymousName" className="block text-sm font-medium text-gray-700 mb-2">
                  表示名（匿名投稿）
                </label>
                <input
                  type="text"
                  id="anonymousName"
                  name="anonymousName"
                  value={anonymousName}
                  onChange={(e) => setAnonymousName(e.target.value)}
                  placeholder="匿名ユーザー"
                  maxLength={50}
                  className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                />
                <p className="mt-1 text-xs text-gray-500">
                  この名前で投稿が表示されます（50文字以内）
                </p>
              </div>
            )}

            {/* 投稿内容入力 */}
            <div className="mb-4">
              <label htmlFor="content" className="block text-sm font-medium text-gray-700 mb-2">
                投稿内容
              </label>
              <textarea
                id="content"
                name="content"
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className={`block w-full px-3 py-2 border ${
                  isOverLimit ? 'border-red-300' : 'border-gray-300'
                } rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm resize-none`}
                placeholder="今何を考えていますか？"
                disabled={isSubmitting}
              />
              
              {/* 文字数カウンター */}
              <div className="mt-2 flex justify-between items-center">
                <div className="text-xs text-gray-500">
                  投稿は500文字以内で入力してください
                </div>
                <div className={`text-sm ${isOverLimit ? 'text-red-600' : 'text-gray-500'}`}>
                  {characterCount}/500
                </div>
              </div>
            </div>

            {/* ハッシュタグ入力 */}
            <div className="mb-4">
              <label htmlFor="hashtags" className="block text-sm font-medium text-gray-700 mb-2">
                ハッシュタグ
              </label>
              <input
                type="text"
                id="hashtags"
                name="hashtags"
                value={hashtagsInput}
                onChange={(event) => setHashtagsInput(event.target.value)}
                placeholder="#example #ニュース #日常"
                className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                disabled={isSubmitting}
              />
              <p className="mt-1 text-xs text-gray-500">
                複数入力する場合はスペースまたはカンマで区切ってください（最大50文字／タグ）
              </p>
            </div>

            {/* 画像アップロード */}
            <div className="mb-6">
              <label htmlFor="image" className="block text-sm font-medium text-gray-700 mb-2">
                画像を追加（任意）
              </label>
              <input
                type="file"
                id="image"
                name="image"
                accept="image/*"
                onChange={handleImageChange}
                disabled={isSubmitting}
                className="block w-full text-sm text-gray-500
                  file:mr-4 file:py-2 file:px-4
                  file:rounded-md file:border-0
                  file:text-sm file:font-semibold
                  file:bg-blue-50 file:text-blue-700
                  hover:file:bg-blue-100"
              />
              {imagePreview && (
                <div className="mt-3">
                  <div className="relative inline-block">
                    <img
                      src={imagePreview}
                      alt="選択した画像のプレビュー"
                      className="max-h-48 w-full rounded-md border bg-gray-100 object-contain"
                    />
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="absolute top-2 right-2 rounded-full bg-black/60 text-white p-1 text-xs hover:bg-black/80"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )}
              <p className="mt-1 text-xs text-gray-500">
                JPEG/PNGなどの画像ファイルを添付できます。投稿後に自動的にリサイズされます。
              </p>
            </div>

            {/* アクションボタン */}
            <div className="flex justify-between items-center">
              <Link
                href="/timeline"
                className="inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                キャンセル
              </Link>
              
              <button
                type="submit"
                disabled={isSubmitting || !content.trim() || isOverLimit}
                className="inline-flex items-center px-6 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    投稿中...
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                    </svg>
                    投稿する
                  </>
                )}
              </button>
            </div>
          </form>

          {/* 投稿のヒント */}
          <div className="mt-6 p-4 bg-blue-50 rounded-md">
            <h3 className="text-sm font-medium text-blue-800 mb-2">
              💡 投稿のヒント
            </h3>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• 読みやすい文章を心がけましょう</li>
              <li>• 他のユーザーに興味を持ってもらえる内容を書きましょう</li>
              <li>• 誹謗中傷や不適切な内容は避けましょう</li>
              <li>• ハッシュタグ（#）を使ってトピックを明確にしましょう</li>
              {!isAuthenticated && (
                <li>• 匿名投稿では後から編集・削除ができません</li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}