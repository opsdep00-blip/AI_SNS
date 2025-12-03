/**
 * ユーザー登録ページ
 * 新規ユーザーの登録フォームを提供
 */
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';

export default function RegisterPage() {
  const router = useRouter();
  const { registerWithGoogle, isAuthenticated, isLoading } = useAuth();
  const [error, setError] = useState<string>('');
  const [notice, setNotice] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const isProcessingRef = useRef(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.push('/timeline');
    }
  }, [isAuthenticated, isLoading, router]);

  const handleError = useCallback((message: string) => {
    setError(message);
  }, []);

  const handleGoogleCredential = useCallback(async (idToken: string) => {
    if (isProcessingRef.current) {
      return;
    }

    isProcessingRef.current = true;
    setIsProcessing(true);
    setError('');
    setNotice('');

    const response = await registerWithGoogle(idToken);

    if (response.error) {
      const fallback = response.error.message || 'Googleアカウント連携に失敗しました';
      handleError(fallback);
    } else {
      if (response.data?.is_new_user) {
        setNotice('Googleアカウントを新規登録しました。タイムラインへ移動します。');
      }
      router.push('/timeline');
    }

    isProcessingRef.current = false;
    setIsProcessing(false);
  }, [handleError, registerWithGoogle, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-gray-600">読み込み中...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            Googleアカウントを連携して登録
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            既にアカウントをお持ちの場合は{' '}
            <Link
              href="/login"
              className="font-medium text-blue-600 hover:text-blue-500"
            >
              ログインはこちら
            </Link>
          </p>
        </div>

        <div className="mt-8 space-y-6">
          {error && (
            <div className="rounded-md bg-red-50 p-4">
              <div className="flex">
                <div className="flex-shrink-0">
                  <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-red-800">{error}</h3>
                </div>
              </div>
            </div>
          )}

          {notice && (
            <div className="rounded-md bg-blue-50 p-4">
              <p className="text-sm text-blue-700 text-center">{notice}</p>
            </div>
          )}

          <GoogleSignInButton
            onCredential={handleGoogleCredential}
            onError={handleError}
            disabled={isProcessing}
            buttonType="signup"
          />

          <div className="space-y-2 text-sm text-gray-600">
            <p>・ Google Identity Platform を利用して安全に認証します。</p>
            <p>・ 初回サインイン時にプロフィールが自動作成されます。</p>
            <p>・ アプリ内で必要に応じてプロフィールを編集できます。</p>
          </div>

          {isProcessing && (
            <p className="text-center text-sm text-gray-500">Googleと通信中です...</p>
          )}
        </div>
      </div>
    </div>
  );
}