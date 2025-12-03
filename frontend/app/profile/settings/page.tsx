'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { MdPeopleOutline } from 'react-icons/md';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { profileApi, type UpdateProfileRequest, type User } from '@/lib/api';

function buildInitials(user: User | null): string {
  if (!user) {
    return '?';
  }
  const base = user.display_name || user.first_name || user.username || user.last_name || '?';
  return base.charAt(0).toUpperCase();
}

export default function ProfileSettingsPage() {
  const { user, isAuthenticated, isLoading, refreshUser } = useAuth();
  const router = useRouter();

  const [profile, setProfile] = useState<User | null>(user);
  const [displayName, setDisplayName] = useState('');
  const [isFetching, setIsFetching] = useState(true);
  const [submitError, setSubmitError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const currentAvatar = useMemo(() => {
    if (selectedFile && previewUrl) {
      return previewUrl;
    }
    if (removeAvatar) {
      return null;
    }
    return profile?.avatar || null;
  }, [profile?.avatar, previewUrl, selectedFile, removeAvatar]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login?redirect=/profile/settings');
    }
  }, [isLoading, isAuthenticated, router]);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    let cancelled = false;

    const loadProfile = async () => {
      try {
        setIsFetching(true);
        const response = await profileApi.getProfile();
        if (cancelled) {
          return;
        }
        if (response.data) {
          setProfile(response.data);
          setDisplayName(
            response.data.display_name || response.data.first_name || response.data.last_name || '',
          );
        }
      } catch (error) {
        console.error('Failed to load profile:', error);
      } finally {
        if (!cancelled) {
          setIsFetching(false);
        }
      }
    };

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setRemoveAvatar(false);
      setSubmitError('');
      setStatusMessage('');
    }
  };

  const handleRemoveAvatar = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setRemoveAvatar(true);
    setSubmitError('');
    setStatusMessage('');
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isAuthenticated) {
      return;
    }

    try {
      setIsSubmitting(true);
      setSubmitError('');
      setStatusMessage('');

      const payload: UpdateProfileRequest = {
        display_name: displayName,
      };

      if (selectedFile) {
        payload.avatar = selectedFile;
      } else if (removeAvatar) {
        payload.avatar = null;
        payload.removeAvatar = true;
      }

      const response = await profileApi.updateProfile(payload);

      if (response.data) {
        setProfile(response.data);
        setDisplayName(
          response.data.display_name || response.data.first_name || response.data.last_name || '',
        );
        setSelectedFile(null);
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
        }
        setPreviewUrl(null);
        setRemoveAvatar(!response.data.avatar);
        setStatusMessage('プロフィールを更新しました。');
        await refreshUser();
      } else if (response.error) {
        setSubmitError(response.error.message || 'プロフィールの更新に失敗しました');
      }
    } catch (error) {
      console.error('Failed to update profile:', error);
      setSubmitError('プロフィールの更新中にエラーが発生しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading || isFetching) {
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
    return null;
  }

  const initials = buildInitials(profile);

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="sticky top-0 z-10 border-b bg-white shadow-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center">
            <Link href="/timeline" className="text-xl font-bold text-blue-600">
              SNS App
            </Link>
          </div>
          <div className="flex items-center space-x-4">
            <Link
              href="/timeline"
              className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-gray-500 transition-colors hover:text-gray-700"
            >
              <MdPeopleOutline className="h-4 w-4" aria-hidden="true" />
              <span>みんなの投稿</span>
            </Link>
            <Link
              href="/mypage"
              className="rounded-md px-3 py-2 text-sm font-medium text-gray-500 transition-colors hover:text-gray-700"
            >
              マイページ
            </Link>
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">プロフィール設定</h1>
            <p className="mt-1 text-sm text-gray-600">表示名やアイコン画像を変更できます。</p>
          </div>
          <Link
            href="/mypage"
            className="rounded-md border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:border-blue-200 hover:text-blue-600"
          >
            ← マイページに戻る
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8 rounded-lg border bg-white p-6 shadow-sm">
          <section>
            <h2 className="text-lg font-semibold text-gray-900">アイコン画像</h2>
            <p className="mt-1 text-sm text-gray-500">推奨サイズ: 512x512px 以内の正方形画像</p>

            <div className="mt-4 flex items-center gap-6">
              <div className="h-24 w-24 overflow-hidden rounded-full border border-gray-200 bg-gray-100">
                {currentAvatar ? (
                  <img src={currentAvatar} alt="アバター" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-2xl font-semibold text-blue-500">
                    {initials}
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-2 text-sm">
                <label className="inline-flex cursor-pointer items-center justify-center rounded-md bg-blue-600 px-4 py-2 font-semibold text-white transition-colors hover:bg-blue-700">
                  画像を選択
                  <input type="file" accept="image/*" className="sr-only" onChange={handleFileChange} />
                </label>
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  className="inline-flex items-center justify-center rounded-md border border-gray-300 px-4 py-2 font-medium text-gray-600 transition-colors hover:bg-gray-50"
                >
                  アイコンを削除
                </button>
              </div>
            </div>
          </section>

          <section>
            <label htmlFor="display-name" className="block text-sm font-medium text-gray-700">
              表示名
            </label>
            <input
              id="display-name"
              type="text"
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
                setSubmitError('');
                setStatusMessage('');
              }}
              maxLength={150}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <p className="mt-1 text-xs text-gray-500">タイムラインやコメントで表示される名前です。</p>
          </section>

          {submitError && <p className="text-sm text-red-600">{submitError}</p>}
          {statusMessage && <p className="text-sm text-green-600">{statusMessage}</p>}

          <div className="flex justify-end gap-3">
            <Link
              href="/mypage"
              className="rounded-md border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:border-blue-200 hover:text-blue-600"
            >
              キャンセル
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
            >
              {isSubmitting ? '保存中...' : '設定を保存'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
