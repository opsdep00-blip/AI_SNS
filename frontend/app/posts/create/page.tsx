/**
 * 投稿作成ページ
 * 新しい投稿を作成するためのフォームを提供
 */
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth, ProtectedRoute } from '@/contexts/AuthContext';
import { postsApi } from '@/lib/api';

export default function CreatePostPage() {
const { user } = useAuth();
const router = useRouter();

// フォームの状態管理
const [content, setContent] = useState('');
const [isSubmitting, setIsSubmitting] = useState(false);
const [error, setError] = useState<string>('');

/**
 * フォーム送信処理
 */
const handleSubmit = async (e: React.FormEvent) => {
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
    
    setIsSubmitting(true);
    setError('');
    
    try {
    const response = await postsApi.createPost({ 
        content: content.trim() 
    });
    
    if (response.error) {
        if (response.error.errors && typeof response.error.errors === 'object') {
        const errorMessages = Object.values(response.error.errors).flat();
        setError(errorMessages.join(', '));
        } else {
        setError(response.error.message || '投稿の作成に失敗しました');
        }
    } else {
        // 投稿作成成功 - タイムラインページにリダイレクト
        router.push('/timeline');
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

return (
    <ProtectedRoute>
    <div className="min-h-screen bg-gray-50">
        {/* ナビゲーションバー */}
        <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between h-16">
            <div className="flex items-center">
                <Link href="/timeline" className="text-xl font-bold text-gray-900">
                SNS App
                </Link>
            </div>
            <div className="flex items-center space-x-4">
                <span className="text-gray-700">
                {user?.first_name || user?.username}さん
                </span>
                <Link
                href="/timeline"
                className="text-gray-500 hover:text-gray-700 px-3 py-2 rounded-md text-sm font-medium"
                >
                タイムライン
                </Link>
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
                今何を考えていますか？あなたの thoughts をシェアしましょう。
            </p>
            </div>

            {/* 投稿フォーム */}
            <form onSubmit={handleSubmit}>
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
            </ul>
            </div>
        </div>
        </div>
    </div>
    </ProtectedRoute>
);
}