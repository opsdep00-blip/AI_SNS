/**
 * 認証状態管理Context
 * ユーザーの認証状態とユーザー情報をアプリケーション全体で共有
 */
'use client';

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { authApi, type User, type LoginRequest, type RegisterRequest, type ApiResponse } from '@/lib/api';

/**
 * 認証状態の型定義
 */
interface AuthState {
  user: User | null;           // 現在ログイン中のユーザー情報
  isLoading: boolean;          // 認証状態の読み込み中フラグ
  isAuthenticated: boolean;    // 認証済みかどうか
}

/**
 * 認証Context の型定義
 */
interface AuthContextType extends AuthState {
  // 認証アクション
  login: (credentials: LoginRequest) => Promise<ApiResponse<any>>;
  register: (userData: RegisterRequest) => Promise<ApiResponse<any>>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

/**
 * AuthContext の作成
 */
const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * AuthContext Provider のProps型定義
 */
interface AuthProviderProps {
  children: ReactNode;
}

/**
 * 認証状態管理Provider
 * アプリケーション全体で認証状態を管理し、認証関連の操作を提供
 */
export function AuthProvider({ children }: AuthProviderProps) {
  // 認証状態の管理
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    isLoading: true,  // 初期状態は読み込み中
    isAuthenticated: false,
  });

  /**
   * ユーザー情報を更新する内部関数
   */
  const setUser = (user: User | null) => {
    setAuthState(prev => ({
      ...prev,
      user,
      isAuthenticated: !!user,
      isLoading: false,
    }));
  };

  /**
   * 読み込み状態を設定する内部関数
   */
  const setLoading = (isLoading: boolean) => {
    setAuthState(prev => ({
      ...prev,
      isLoading,
    }));
  };

  /**
   * 現在のユーザー情報を取得・更新
   */
  const refreshUser = async () => {
    try {
      setLoading(true);
      const response = await authApi.getCurrentUser();
      
      if (response.data) {
        setUser(response.data);
      } else {
        // トークンが無効な場合はクリア
        setUser(null);
      }
    } catch (error) {
      console.error('ユーザー情報の取得に失敗:', error);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  /**
   * ログイン処理
   */
  const login = async (credentials: LoginRequest): Promise<ApiResponse<any>> => {
    setLoading(true);
    
    try {
      const response = await authApi.login(credentials);
      
      if (response.data) {
        // ログイン成功時はユーザー情報を設定
        setUser(response.data.user);
      } else {
        setUser(null);
      }
      
      return response;
    } catch (error) {
      console.error('ログインエラー:', error);
      setUser(null);
      return {
        error: {
          message: 'ログインに失敗しました',
        },
        status: 0,
      };
    } finally {
      setLoading(false);
    }
  };

  /**
   * ユーザー登録処理
   */
  const register = async (userData: RegisterRequest): Promise<ApiResponse<any>> => {
    setLoading(true);
    
    try {
      const response = await authApi.register(userData);
      
      if (response.data) {
        // 登録成功時はユーザー情報を設定
        setUser(response.data.user);
      } else {
        setUser(null);
      }
      
      return response;
    } catch (error) {
      console.error('登録エラー:', error);
      setUser(null);
      return {
        error: {
          message: 'ユーザー登録に失敗しました',
        },
        status: 0,
      };
    } finally {
      setLoading(false);
    }
  };

  /**
   * ログアウト処理
   */
  const logout = async () => {
    setLoading(true);
    
    try {
      await authApi.logout();
    } catch (error) {
      console.error('ログアウトエラー:', error);
    } finally {
      // エラーの有無に関わらずユーザー情報をクリア
      setUser(null);
      setLoading(false);
    }
  };

  /**
   * コンポーネントマウント時の初期化処理
   * 保存されたトークンがあれば、ユーザー情報を取得
   */
  useEffect(() => {
    // ブラウザ環境でのみ実行
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('authToken');
      
      if (token) {
        // トークンがある場合はユーザー情報を取得
        refreshUser();
      } else {
        // トークンがない場合は読み込み完了
        setLoading(false);
      }
    }
  }, []);

  /**
   * Context の値
   */
  const contextValue: AuthContextType = {
    ...authState,
    login,
    register,
    logout,
    refreshUser,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * AuthContext を使用するためのカスタムフック
 * コンポーネント内で認証状態や認証操作にアクセスする際に使用
 */
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  
  if (context === undefined) {
    throw new Error('useAuth は AuthProvider 内で使用する必要があります');
  }
  
  return context;
}

/**
 * 認証が必要なページで使用するためのカスタムフック
 * 未認証の場合はログインページにリダイレクト
 */
export function useRequireAuth() {
  const { isAuthenticated, isLoading } = useAuth();
  
  useEffect(() => {
    // 読み込み完了後、未認証の場合はログインページにリダイレクト
    if (!isLoading && !isAuthenticated) {
      window.location.href = '/login';
    }
  }, [isAuthenticated, isLoading]);
  
  return { isAuthenticated, isLoading };
}

/**
 * 認証済みユーザー向けのProtected Route コンポーネント
 * 未認証の場合は子コンポーネントをレンダリングしない
 */
interface ProtectedRouteProps {
  children: ReactNode;
  fallback?: ReactNode;  // 未認証時に表示するコンテンツ
}

export function ProtectedRoute({ children, fallback }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading } = useAuth();
  
  // 読み込み中の場合はローディング表示
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-gray-600">読み込み中...</span>
      </div>
    );
  }
  
  // 未認証の場合はフォールバックまたは何も表示しない
  if (!isAuthenticated) {
    return fallback ? <>{fallback}</> : null;
  }
  
  // 認証済みの場合は子コンポーネントを表示
  return <>{children}</>;
}