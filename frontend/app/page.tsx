/**
 * ホームページ（メインページ）
 * 認証状態に応じてダッシュボードまたはランディングページを表示
 */
'use client';

import { redirect } from 'next/navigation';

export default function HomePage() {
  redirect('/timeline');
}