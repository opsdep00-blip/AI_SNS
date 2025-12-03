/**
 * ログインページ
 * ユーザー認証のためのログインフォームを提供
 */
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';

export default function LoginPage() {
  const router = useRouter();
  const { loginWithGoogle, isAuthenticated, isLoading } = useAuth();
  const [error, setError] = useState<string>('');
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

    const response = await loginWithGoogle(idToken);

    if (response.error) {
      const fallback = response.error.message || 'Googleログインに失敗しました';
      handleError(fallback);
    } else {
      router.push('/timeline');
    }

    isProcessingRef.current = false;
    setIsProcessing(false);
  }, [handleError, loginWithGoogle, router]);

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
            Googleアカウントでログイン
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            または{' '}
            <Link
              href="/register"
              className="font-medium text-blue-600 hover:text-blue-500"
            >
              新規アカウントを作成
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

          <GoogleSignInButton
            onCredential={handleGoogleCredential}
            onError={handleError}
            disabled={isProcessing}
            buttonType="signin"
          />

          {isProcessing && (
            <p className="text-center text-sm text-gray-500">Googleとの通信中です...</p>
          )}

          <div className="text-center text-xs text-gray-500">
            <p>このアプリケーションは Google Identity Platform で認証を行います。</p>
          </div>
        </div>
      </div>
    </div>
  );
}