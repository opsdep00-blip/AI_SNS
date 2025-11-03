/**
 * API通信用のユーティリティ関数
 * Django REST Framework バックエンドとの通信を管理
 */

// バックエンドのベースURL（Docker composeで設定されたホスト名を使用）
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

/**
 * APIリクエストのエラー型定義
 */
export interface ApiError {
message: string;
status?: number;
errors?: Record<string, string[]>;
}

/**
 * API レスポンス型定義
 */
export interface ApiResponse<T = any> {
data?: T;
error?: ApiError;
status: number;
}

/**
 * HTTPクライアントクラス
 * 認証トークンの管理とAPIリクエストの共通処理を担当
 */
class ApiClient {
private baseURL: string;
private token: string | null = null;

constructor(baseURL: string) {
    this.baseURL = baseURL;
    // ローカルストレージからトークンを取得（初期化時）
    if (typeof window !== 'undefined') {
    this.token = localStorage.getItem('authToken');
    }
}

/**
 * 認証トークンを設定
 * @param token JWT認証トークン
 */
setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined') {
    if (token) {
        localStorage.setItem('authToken', token);
    } else {
        localStorage.removeItem('authToken');
    }
    }
}

/**
 * 現在の認証トークンを取得
 */
getToken(): string | null {
    return this.token;
}

/**
 * HTTPリクエストヘッダーを構築
 */
private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    };

    // 認証トークンがある場合はAuthorizationヘッダーに追加
    if (this.token) {
    headers['Authorization'] = `Token ${this.token}`;
    }

    return headers;
}

/**
 * APIレスポンスを処理し、エラーハンドリングを行う
 */
private async handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
    const contentType = response.headers.get('content-type');
    const isJson = contentType?.includes('application/json');
    
    try {
    const data = isJson ? await response.json() : await response.text();
    
    if (response.ok) {
        return {
        data,
        status: response.status,
        };
    } else {
        // エラーレスポンスの処理
        const error: ApiError = {
        message: data.message || data.detail || 'APIエラーが発生しました',
        status: response.status,
        errors: data.errors || data,
        };
        
        return {
        error,
        status: response.status,
        };
    }
    } catch (err) {
    // JSONパースエラーなどの処理
    return {
        error: {
        message: 'レスポンスの解析に失敗しました',
        status: response.status,
        },
        status: response.status,
    };
    }
}

/**
 * GETリクエスト
 */
async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    try {
    const url = `${this.baseURL}${endpoint}`;
    console.log('API GET Request:', { url, endpoint, baseURL: this.baseURL });
    
    const response = await fetch(url, {
        method: 'GET',
        headers: this.getHeaders(),
    });
    
    console.log('API GET Response:', { status: response.status, ok: response.ok });
    
    return this.handleResponse<T>(response);
    } catch (error) {
    console.error('API GET Error:', error);
    return {
        error: {
        message: 'ネットワークエラーが発生しました',
        },
        status: 0,
    };
    }
};

/**
 * POSTリクエスト
 */
async post<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    try {
    const response = await fetch(`${this.baseURL}${endpoint}`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: data ? JSON.stringify(data) : undefined,
    });
    
    return this.handleResponse<T>(response);
    } catch (error) {
    return {
        error: {
        message: 'ネットワークエラーが発生しました',
        },
        status: 0,
    };
    }
}

/**
 * PUTリクエスト
 */
async put<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    try {
    const response = await fetch(`${this.baseURL}${endpoint}`, {
        method: 'PUT',
        headers: this.getHeaders(),
        body: data ? JSON.stringify(data) : undefined,
    });
    
    return this.handleResponse<T>(response);
    } catch (error) {
    return {
        error: {
        message: 'ネットワークエラーが発生しました',
        },
        status: 0,
    };
    }
}

/**
 * DELETEリクエスト
 */
async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    try {
    const response = await fetch(`${this.baseURL}${endpoint}`, {
        method: 'DELETE',
        headers: this.getHeaders(),
    });
    
    return this.handleResponse<T>(response);
    } catch (error) {
    return {
        error: {
        message: 'ネットワークエラーが発生しました',
        },
        status: 0,
    };
    }
}
}

// APIクライアントのシングルトンインスタンス
export const apiClient = new ApiClient(API_BASE_URL);

/**
 * 認証関連のAPI型定義
 */
export interface LoginRequest {
username: string;
password: string;
}

export interface RegisterRequest {
username: string;
email: string;
password: string;
password_confirm?: string;
first_name?: string;
last_name?: string;
}

export interface AuthResponse {
token: string;
user: User;
}

export interface User {
id: number;
username: string;
email: string;
first_name: string;
last_name: string;
profile_image?: string;
bio?: string;
is_active: boolean;
date_joined: string;
}

/**
 * 投稿関連のAPI型定義
 */
export interface Post {
id: number;
author: {
    id: number;
    username: string;
    first_name: string;
    last_name: string;
    avatar?: string;
    bio: string;
    posts_count: number;
};
content: string;
image?: string;
created_at: string;
updated_at: string;
likes_count: number;
is_liked: boolean;
}

export interface CreatePostRequest {
content: string;
image?: File;
}

/**
 * 認証API関数群
 */
export const authApi = {
/**
 * ユーザーログイン
 */
async login(credentials: LoginRequest): Promise<ApiResponse<AuthResponse>> {
    const response = await apiClient.post<AuthResponse>('/auth/login/', credentials);
    
    // ログイン成功時はトークンをクライアントに設定
    if (response.data?.token) {
    apiClient.setToken(response.data.token);
    }
    
    return response;
},

/**
 * ユーザー登録
 */
async register(userData: RegisterRequest): Promise<ApiResponse<AuthResponse>> {
    const response = await apiClient.post<AuthResponse>('/auth/register/', userData);
    
    // 登録成功時はトークンをクライアントに設定
    if (response.data?.token) {
    apiClient.setToken(response.data.token);
    }
    
    return response;
},

/**
 * ログアウト
 */
async logout(): Promise<ApiResponse<{ message: string }>> {
    const response = await apiClient.post<{ message: string }>('/auth/logout/');
    
    // ログアウト時はトークンをクリア
    apiClient.setToken(null);
    
    return response;
},

/**
 * 現在のユーザー情報を取得
 */
async getCurrentUser(): Promise<ApiResponse<User>> {
    return apiClient.get<User>('/auth/profile/');
},

/**
 * プロフィール更新
 */
async updateProfile(userData: Partial<User>): Promise<ApiResponse<User>> {
    return apiClient.put<User>('/auth/profile/', userData);
},
};

/**
 * 投稿API関数群
 */
export const postsApi = {
/**
 * 投稿一覧を取得
 */
async getPosts(): Promise<ApiResponse<Post[]>> {
    const response = await apiClient.get<{count: number, next: string|null, previous: string|null, results: Post[]}>('/posts/');
    
    if (response.data) {
    // ページネーションレスポンスからresults配列を抽出
    return {
        data: response.data.results,
        status: response.status
    };
    }
    
    return {
    error: response.error,
    status: response.status
    };
},

/**
 * 投稿詳細を取得
 */
async getPost(id: number): Promise<ApiResponse<Post>> {
    return apiClient.get<Post>(`/posts/${id}/`);
},

/**
 * 新規投稿作成
 */
async createPost(postData: CreatePostRequest): Promise<ApiResponse<Post>> {
    // 画像がある場合はFormDataを使用
    if (postData.image) {
    const formData = new FormData();
    formData.append('content', postData.content);
    formData.append('image', postData.image);
    
    // FormDataの場合は特別なヘッダー設定が必要
    const headers: Record<string, string> = {};
    const token = apiClient.getToken();
    if (token) {
        headers['Authorization'] = `Token ${token}`;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/posts/`, {
        method: 'POST',
        headers,
        body: formData,
        });
        
        const result = await apiClient['handleResponse']<{post: Post, message: string}>(response);
        
        // バックエンドの応答形式に合わせて post フィールドを抽出
        if (result.data?.post) {
        return {
            data: result.data.post,
            status: result.status
        };
        }
        
        return {
        error: result.error,
        status: result.status
        };
    } catch (error) {
        return {
        error: {
            message: 'ネットワークエラーが発生しました',
        },
        status: 0,
        };
    }
    } else {
    // テキストのみの場合は通常のJSON API
    const response = await apiClient.post<{post: Post, message: string}>('/posts/', { content: postData.content });
    
    // バックエンドの応答形式に合わせて post フィールドを抽出
    if (response.data?.post) {
        return {
        data: response.data.post,
        status: response.status
        };
    }
    
    return {
        error: response.error,
        status: response.status
    };
    }
},

/**
 * 投稿を削除
 */
async deletePost(id: number): Promise<ApiResponse<{ message: string }>> {
    return apiClient.delete<{ message: string }>(`/posts/${id}/`);
},

/**
 * 投稿にいいね/いいね解除
 */
async toggleLike(id: number): Promise<ApiResponse<{ message: string; is_liked: boolean }>> {
    return apiClient.post<{ message: string; is_liked: boolean }>(`/posts/${id}/like/`);
},
};