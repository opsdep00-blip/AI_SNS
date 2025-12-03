// API 型定義とクライアント実装

export interface ApiResponse<T> {
  data?: T;
  error?: {
    message: string;
    details?: unknown;
    errors?: Record<string, string[]>;
  };
  status: number;
}

export interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  bio?: string;
  posts_count: number;
  avatar?: string | null;
  display_name?: string | null;
}

export interface Post {
  id: number;
  author: User | null;
  anonymous_name?: string;
  content: string;
  image?: string;
  created_at: string;
  likes_count: number;
  is_liked: boolean;
  hashtags: Hashtag[];
  updated_at?: string;
  display_author_name?: string;
  comments_count: number;
}

export interface CreatePostRequest {
  content: string;
  image?: File;
  anonymous_name?: string;
  hashtags?: string[];
}

export interface Comment {
  id: number;
  post: number;
  author: User | null;
  anonymous_name?: string;
  content: string;
  created_at: string;
  updated_at?: string;
  display_author_name?: string;
  is_anonymous: boolean;
}

export interface CreateCommentRequest {
  content: string;
  anonymous_name?: string;
}

export interface UpdateProfileRequest {
  display_name?: string;
  first_name?: string;
  last_name?: string;
  avatar?: File | null;
  removeAvatar?: boolean;
}

export interface Hashtag {
  name: string;
  display: string;
}

export interface HashtagSummary extends Hashtag {
  posts_count: number;
}

export interface GoogleSignInRequest {
  id_token: string;
}

export interface AuthResponse {
  access?: string;
  refresh?: string;
  user: User;
  is_new_user?: boolean;
}

interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

type MaybePaginated<T> = PaginatedResponse<T> | T[];

const rawApiBaseUrl = process.env.NEXT_PUBLIC_API_URL || '/api';
const API_BASE_URL = rawApiBaseUrl.replace(/\/$/, '');
const API_ORIGIN = /^https?:\/\//.test(API_BASE_URL)
  ? API_BASE_URL.replace(/\/api$/, '')
  : '';
const computedMediaBase = API_ORIGIN ? `${API_ORIGIN}/media` : '/media';
const MEDIA_BASE_URL = (process.env.NEXT_PUBLIC_MEDIA_URL || computedMediaBase).replace(/\/$/, '');

function resolveMediaUrl(imagePath?: string | null): string | undefined {
  if (!imagePath) {
    return undefined;
  }

  try {
    if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
      return imagePath;
    }

    const normalizedPath = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;

    if (normalizedPath.startsWith('/media/')) {
      return `${API_ORIGIN}${normalizedPath}`;
    }

    return `${MEDIA_BASE_URL}${normalizedPath}`;
  } catch (error) {
    console.warn('Failed to resolve media URL:', { imagePath, error });
    return imagePath;
  }
}

function normalizeUser(user: any): User {
  if (!user || typeof user !== 'object') {
    throw new Error('Invalid user payload');
  }

  const username = typeof user.username === 'string' ? user.username.trim() : '';
  const firstName = typeof user.first_name === 'string' ? user.first_name.trim() : '';
  const lastName = typeof user.last_name === 'string' ? user.last_name.trim() : '';
  const rawDisplayName =
    (typeof user.display_name === 'string' && user.display_name.trim()) ||
    firstName ||
    lastName ||
    username;

  return {
    ...user,
    username,
    first_name: firstName,
    last_name: lastName,
    posts_count: typeof user.posts_count === 'number' ? user.posts_count : 0,
    avatar: resolveMediaUrl(user.avatar) ?? null,
    display_name: rawDisplayName || null,
  } as User;
}

function normalizePost(post: any): Post {
  const author = post.author ? normalizeUser(post.author) : null;
  const likesCount = typeof post.likes_count === 'number' ? post.likes_count : 0;
  const isLiked = Boolean(post.is_liked);
  const commentsCount = typeof post.comments_count === 'number' ? post.comments_count : 0;
  const hashtags = Array.isArray(post.hashtags) ? post.hashtags : [];

  return {
    ...post,
    author,
    image: resolveMediaUrl(post.image),
    hashtags,
    comments_count: commentsCount,
    likes_count: likesCount,
    is_liked: isLiked,
    display_author_name:
      typeof post.display_author_name === 'string' && post.display_author_name.trim()
        ? post.display_author_name.trim()
        : author?.display_name || author?.username || post.anonymous_name || '匿名ユーザー',
  } as Post;
}

function normalizeComment(comment: any): Comment {
  const author = comment.author ? normalizeUser(comment.author) : null;
  const displayName =
    comment.display_author_name ||
    author?.display_name ||
    author?.username ||
    comment.anonymous_name ||
    '匿名ユーザー';

  return {
    ...comment,
    author,
    display_author_name: displayName,
    is_anonymous: Boolean(comment.is_anonymous ?? !author),
  } as Comment;
}

class ApiClient {
  private baseURL: string;
  private authToken: string | null;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
    this.authToken = this.loadToken();
  }

  private loadToken(): string | null {
    if (typeof window === 'undefined') {
      return null;
    }
    const token = window.localStorage.getItem('authToken');
    return token || null;
  }

  setToken(token: string | null) {
    this.authToken = token;
    if (typeof window === 'undefined') {
      return;
    }
    if (token) {
      window.localStorage.setItem('authToken', token);
    } else {
      window.localStorage.removeItem('authToken');
    }
  }

  private buildHeaders(isFormData: boolean, extra?: HeadersInit): HeadersInit {
    const headers: Record<string, string> = {};

    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }
    if (this.authToken) {
      headers['Authorization'] = `Token ${this.authToken}`;
    }

    if (extra) {
      if (extra instanceof Headers) {
        extra.forEach((value, key) => {
          headers[key] = value;
        });
      } else if (Array.isArray(extra)) {
        for (const [key, value] of extra) {
          headers[key] = value;
        }
      } else {
        Object.assign(headers, extra);
      }
    }

    return headers;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}, isFormData = false): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`;
    const headers = this.buildHeaders(isFormData, options.headers);

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        credentials: 'include',
      });

      const contentType = response.headers.get('content-type');
      const hasJson = contentType && contentType.includes('application/json');

      if (response.ok) {
        if (response.status === 204) {
          return { status: response.status };
        }
        const data = hasJson ? await response.json() : undefined;
        return {
          data: data as T,
          status: response.status,
        };
      }

      let errorPayload: any = null;
      if (hasJson) {
        try {
          errorPayload = await response.json();
        } catch (parseErr) {
          errorPayload = null;
        }
      }

      const message = errorPayload?.message || errorPayload?.detail || `HTTP ${response.status}`;
      const payload = (errorPayload ?? {}) as {
        errors?: Record<string, string[]>;
      };

      return {
        error: {
          message,
          details: errorPayload,
          errors: payload.errors,
        },
        status: response.status,
      };
    } catch (error) {
      console.error('API request failed:', error);
      return {
        error: {
          message: error instanceof Error ? error.message : 'ネットワークエラーが発生しました',
          details: error,
        },
        status: 0,
      };
    }
  }

  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  async post<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    const options: RequestInit = {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    };
    return this.request<T>(endpoint, options);
  }

  async postForm<T>(endpoint: string, formData: FormData): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'POST', body: formData }, true);
  }

  async put<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    const options: RequestInit = {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    };
    return this.request<T>(endpoint, options);
  }

  async putForm<T>(endpoint: string, formData: FormData): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'PUT', body: formData }, true);
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

const apiClient = new ApiClient(API_BASE_URL);

function extractResults<T>(payload: MaybePaginated<T>): T[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  return payload.results;
}

export const postsApi = {
  async getPosts(params?: { hashtag?: string; mine?: boolean; authorId?: number }): Promise<ApiResponse<Post[]>> {
    const searchParams = new URLSearchParams();

    if (params?.hashtag) {
      searchParams.set('hashtag', params.hashtag);
    }

    if (params?.mine) {
      searchParams.set('mine', 'true');
    }

    if (typeof params?.authorId === 'number' && Number.isFinite(params.authorId)) {
      searchParams.set('author', String(params.authorId));
    }

    const queryString = searchParams.toString();
    const response = await apiClient.get<MaybePaginated<any>>(
      `/posts/${queryString ? `?${queryString}` : ''}`,
    );

    if (response.data) {
      const posts = extractResults(response.data);
      const normalizedPosts = posts.map(normalizePost);
      return {
        data: normalizedPosts,
        status: response.status,
      };
    }

    return {
      error: response.error,
      status: response.status,
    };
  },

  async getPost(id: number): Promise<ApiResponse<Post>> {
    const response = await apiClient.get<any>(`/posts/${id}/`);

    if (response.data) {
      return {
        data: normalizePost(response.data),
        status: response.status,
      };
    }

    return {
      error: response.error,
      status: response.status,
    };
  },

  async createPost(postData: CreatePostRequest): Promise<ApiResponse<Post>> {
    const formData = new FormData();
    formData.append('content', postData.content);

    if (postData.image) {
      formData.append('image', postData.image);
    }

    if (postData.anonymous_name) {
      formData.append('anonymous_name', postData.anonymous_name);
    }

    if (postData.hashtags) {
      postData.hashtags.forEach((tag) => {
        formData.append('hashtags', tag);
      });
    }

    const response = await apiClient.postForm<Post>('/posts/', formData);

    if (response.data) {
      return {
        data: normalizePost(response.data),
        status: response.status,
      };
    }

    return {
      error: response.error,
      status: response.status,
    };
  },

  async deletePost(id: number): Promise<ApiResponse<{ message: string }>> {
    return apiClient.delete<{ message: string }>(`/posts/${id}/`);
  },

  async toggleLike(id: number): Promise<ApiResponse<{ is_liked: boolean; likes_count: number }>> {
    return apiClient.post<{ is_liked: boolean; likes_count: number }>(`/posts/${id}/like/`, {});
  },
};

export const hashtagsApi = {
  async list(params?: { query?: string; limit?: number }): Promise<ApiResponse<HashtagSummary[]>> {
    const searchParams = new URLSearchParams();

    if (params?.query) {
      searchParams.set('q', params.query);
    }

    if (typeof params?.limit === 'number' && Number.isFinite(params.limit)) {
      const bounded = Math.min(Math.max(Math.trunc(params.limit), 1), 100);
      searchParams.set('limit', String(bounded));
    }

    const queryString = searchParams.toString();
    const response = await apiClient.get<HashtagSummary[]>(`/posts/hashtags/${queryString ? `?${queryString}` : ''}`);

    if (response.data) {
      const normalized = response.data.map((tag) => ({
        name: tag.name,
        display: tag.display || `#${tag.name}`,
        posts_count: typeof tag.posts_count === 'number' ? tag.posts_count : 0,
      }));

      return {
        data: normalized,
        status: response.status,
      };
    }

    return {
      error: response.error,
      status: response.status,
    };
  },
};

export const commentsApi = {
  async getComments(postId: number): Promise<ApiResponse<Comment[]>> {
    const response = await apiClient.get<MaybePaginated<any>>(`/posts/${postId}/comments/`);

    if (response.data) {
      const comments = extractResults(response.data);
      const normalized = comments.map(normalizeComment);
      return {
        data: normalized,
        status: response.status,
      };
    }

    return {
      error: response.error,
      status: response.status,
    };
  },

  async createComment(postId: number, payload: CreateCommentRequest): Promise<ApiResponse<Comment>> {
    const body: Record<string, unknown> = {
      content: payload.content,
    };

    if (payload.anonymous_name) {
      body.anonymous_name = payload.anonymous_name;
    }

    const response = await apiClient.post<any>(`/posts/${postId}/comments/`, body);

    if (response.data) {
      return {
        data: normalizeComment(response.data),
        status: response.status,
      };
    }

    return {
      error: response.error,
      status: response.status,
    };
  },
};

export const usersApi = {
  async getPublicProfile(userId: number): Promise<ApiResponse<User>> {
    const response = await apiClient.get<any>(`/posts/users/${userId}/`);

    if (response.data) {
      try {
        return {
          data: normalizeUser(response.data),
          status: response.status,
        };
      } catch (error) {
        console.error('Failed to normalize user profile', error);
        return {
          error: {
            message: 'ユーザー情報の整形に失敗しました',
            details: error,
          },
          status: response.status,
        };
      }
    }

    return {
      error: response.error,
      status: response.status,
    };
  },
};

export const profileApi = {
  async getProfile(): Promise<ApiResponse<User>> {
    return apiClient.get<User>('/auth/profile/');
  },

  async updateProfile(payload: UpdateProfileRequest): Promise<ApiResponse<User>> {
    const formData = new FormData();

    if (typeof payload.display_name === 'string') {
      formData.append('display_name', payload.display_name);
    }

    if (typeof payload.first_name === 'string') {
      formData.append('first_name', payload.first_name);
    }

    if (typeof payload.last_name === 'string') {
      formData.append('last_name', payload.last_name);
    }

    if (payload.avatar instanceof File) {
      formData.append('avatar', payload.avatar);
    } else if (payload.avatar === null) {
      formData.append('remove_avatar', 'true');
    } else if (payload.removeAvatar) {
      formData.append('remove_avatar', 'true');
    }

    return apiClient.putForm<User>('/auth/profile/', formData);
  },
};

export const authApi = {
  async loginWithGoogle(payload: GoogleSignInRequest): Promise<ApiResponse<AuthResponse>> {
    const response = await apiClient.post<AuthResponse>('/auth/login/', payload);

    if (response.data?.access) {
      apiClient.setToken(response.data.access);
    }

    return response;
  },

  async registerWithGoogle(payload: GoogleSignInRequest): Promise<ApiResponse<AuthResponse>> {
    const response = await apiClient.post<AuthResponse>('/auth/register/', payload);

    if (response.data?.access) {
      apiClient.setToken(response.data.access);
    }

    return response;
  },

  async logout(): Promise<ApiResponse<null>> {
    const response = await apiClient.post<null>('/auth/logout/', {});
    apiClient.setToken(null);
    return response;
  },

  async getCurrentUser(): Promise<ApiResponse<User>> {
    return apiClient.get<User>('/auth/user/');
  },

  async refreshToken(): Promise<ApiResponse<{ access: string }>> {
    const response = await apiClient.post<{ access: string }>('/auth/token/refresh/', {});

    if (response.data?.access) {
      apiClient.setToken(response.data.access);
    }

    return response;
  },
};

export { apiClient };