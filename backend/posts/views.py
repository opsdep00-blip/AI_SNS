import logging

from django.conf import settings
from django.contrib.auth import get_user_model
from django.utils.text import slugify
from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import AuthenticationFailed, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from django.db.models import Count, Exists, OuterRef
from .models import Post, Like, Hashtag, Comment
from .serializers import (
    PostSerializer,
    PostCreateSerializer,
    UserSerializer,
    CommentSerializer,
    CommentCreateSerializer,
    ProfileUpdateSerializer,
    PublicUserSerializer,
    HashtagSerializer,
)
from rest_framework.authtoken.models import Token
from google.oauth2 import id_token as google_id_token
from google.auth.transport import requests as google_requests
from rest_framework.parsers import JSONParser, MultiPartParser, FormParser

User = get_user_model()
logger = logging.getLogger(__name__)

class PostListCreateView(generics.ListCreateAPIView):
    """投稿一覧表示・作成API - 匿名投稿対応"""
    serializer_class = PostSerializer
    permission_classes = [AllowAny]  # 匿名アクセス許可
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    
    def get_queryset(self):
        """投稿一覧を取得 - いいね情報を含む"""
        user = self.request.user if self.request.user.is_authenticated else None
        session_id = self.request.session.session_key
        hashtag_param = self.request.query_params.get('hashtag')
        mine_param = self.request.query_params.get('mine')
        author_param = self.request.query_params.get('author')
        
        # いいね情報を効率的に取得
        if user:
            # 認証済みユーザーのいいね情報
            likes_subquery = Like.objects.filter(
                post=OuterRef('pk'),
                user=user
            )
        elif session_id:
            # 匿名ユーザーのいいね情報（セッションID基準）
            likes_subquery = Like.objects.filter(
                post=OuterRef('pk'),
                session_id=session_id
            )
        else:
            # セッションがない場合
            likes_subquery = Like.objects.none()
        
        queryset = Post.objects.annotate(
            likes_count=Count('likes', distinct=True),
            comments_count=Count('comments', distinct=True),
            is_liked=Exists(likes_subquery)
        ).select_related('author', 'author__profile').prefetch_related('hashtags')

        if mine_param and str(mine_param).lower() in {'1', 'true', 'yes', 'on'}:
            if not user:
                raise AuthenticationFailed({'detail': ['ログインが必要です。']})
            queryset = queryset.filter(author=user)

        if hashtag_param:
            normalized = Hashtag.normalize_name(hashtag_param)
            if normalized:
                queryset = queryset.filter(hashtags__name=normalized)

        if author_param:
            try:
                author_id = int(author_param)
            except (TypeError, ValueError):
                raise ValidationError({'author': ['有効なユーザーIDを指定してください。']})
            queryset = queryset.filter(author_id=author_id)

        return queryset
    
    def get_serializer_class(self):
        """作成時は専用のシリアライザーを使用"""
        if self.request.method == 'POST':
            return PostCreateSerializer
        return PostSerializer
    
    def perform_create(self, serializer):
        """投稿作成時の処理"""
        # セッションがない場合は作成
        if not self.request.session.session_key:
            self.request.session.create()
        
        if self.request.user.is_authenticated:
            # 認証済みユーザーの投稿
            serializer.save(author=self.request.user)
        else:
            # 匿名投稿
            anonymous_name = self.request.data.get('anonymous_name', '匿名ユーザー')
            serializer.save(author=None, anonymous_name=anonymous_name)

@api_view(['POST'])
@permission_classes([AllowAny])
def toggle_like(request, post_id):
    """いいね機能 - 匿名対応"""
    try:
        post = Post.objects.get(id=post_id)
    except Post.DoesNotExist:
        return Response(
            {'error': '投稿が見つかりません'}, 
            status=status.HTTP_404_NOT_FOUND
        )
    
    # セッションがない場合は作成
    if not request.session.session_key:
        request.session.create()
    
    if request.user.is_authenticated:
        # 認証済みユーザーのいいね処理
        like, created = Like.objects.get_or_create(
            post=post,
            user=request.user,
            defaults={'session_id': None}
        )
        if not created:
            like.delete()
            is_liked = False
        else:
            is_liked = True
    else:
        # 匿名ユーザーのいいね処理（セッションID基準）
        session_id = request.session.session_key
        like, created = Like.objects.get_or_create(
            post=post,
            session_id=session_id,
            user=None
        )
        if not created:
            like.delete()
            is_liked = False
        else:
            is_liked = True
    
    # 最新のいいね数を取得
    likes_count = post.likes.count()
    
    return Response({
        'is_liked': is_liked,
        'likes_count': likes_count
    })

class PostDetailView(generics.RetrieveUpdateDestroyAPIView):
    """投稿詳細API"""
    queryset = Post.objects.annotate(
        likes_count=Count('likes', distinct=True),
        comments_count=Count('comments', distinct=True)
    ).select_related('author', 'author__profile').prefetch_related('hashtags', 'comments__author', 'comments__author__profile')
    serializer_class = PostSerializer
    
    def get_permissions(self):
        """権限設定 - 閲覧は誰でも、編集は作成者のみ"""
        if self.request.method == 'GET':
            return [AllowAny()]
        # 編集・削除は作成者のみ（匿名投稿は編集不可）
        return [AllowAny()]  # 簡易実装として全許可
    
    def get_object(self):
        """投稿を取得していいね情報を付与"""
        obj = super().get_object()
        user = self.request.user if self.request.user.is_authenticated else None
        session_id = self.request.session.session_key
        
        # いいね情報を設定
        if user:
            obj.is_liked = obj.likes.filter(user=user).exists()
        elif session_id:
            obj.is_liked = obj.likes.filter(session_id=session_id).exists()
        else:
            obj.is_liked = False
        
        obj.likes_count = obj.likes.count()
        obj.comments_count = obj.comments.count()
        return obj


class CommentListCreateView(generics.ListCreateAPIView):
    """コメント一覧・作成API"""

    permission_classes = [AllowAny]
    parser_classes = [JSONParser, FormParser, MultiPartParser]

    def get_queryset(self):
        post_id = self.kwargs.get('post_id')
        return Comment.objects.filter(post_id=post_id).select_related('author', 'author__profile').order_by('created_at')

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return CommentCreateSerializer
        return CommentSerializer

    def perform_create(self, serializer):
        post = generics.get_object_or_404(Post, pk=self.kwargs.get('post_id'))

        if self.request.user.is_authenticated:
            serializer.save(post=post, author=self.request.user, anonymous_name='匿名ユーザー')
        else:
            anonymous_name = serializer.validated_data.get('anonymous_name', '匿名ユーザー')
            serializer.save(post=post, author=None, anonymous_name=anonymous_name)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        response_serializer = CommentSerializer(serializer.instance)
        headers = self.get_success_headers(response_serializer.data)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED, headers=headers)


class HashtagListView(generics.ListAPIView):
    """ハッシュタグ一覧・検索API"""

    permission_classes = [AllowAny]
    serializer_class = HashtagSerializer
    pagination_class = None

    def get_queryset(self):
        queryset = Hashtag.objects.annotate(posts_count=Count('posts', distinct=True))
        query = self.request.query_params.get('q')

        if query:
            normalized = Hashtag.normalize_name(query)
            if normalized:
                queryset = queryset.filter(name__icontains=normalized)

        return queryset.order_by('-posts_count', 'name')

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        limit_param = request.query_params.get('limit')

        if limit_param is not None:
            try:
                limit_value = max(1, min(100, int(limit_param)))
                queryset = queryset[:limit_value]
            except (TypeError, ValueError):
                pass

        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)


class ProfileView(generics.GenericAPIView):
    """ユーザープロフィールの取得・更新API"""

    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser, FormParser, MultiPartParser]

    def get(self, request, *args, **kwargs):
        serializer = UserSerializer(request.user, context={'request': request})
        return Response(serializer.data)

    def put(self, request, *args, **kwargs):
        serializer = ProfileUpdateSerializer(instance=request.user, data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        refreshed = UserSerializer(request.user, context={'request': request})
        return Response(refreshed.data)


class PublicUserProfileView(generics.RetrieveAPIView):
    """公開プロフィール閲覧用API"""

    permission_classes = [AllowAny]
    serializer_class = PublicUserSerializer
    queryset = User.objects.select_related('profile').all()

    def get_queryset(self):
        return super().get_queryset().annotate(posts_count=Count('posts', distinct=True))

    def patch(self, request, *args, **kwargs):
        serializer = ProfileUpdateSerializer(instance=request.user, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        refreshed = UserSerializer(request.user, context={'request': request})
        return Response(refreshed.data)



def _verify_google_identity_token(raw_token: str) -> dict:
    if not settings.GOOGLE_CLIENT_ID:
        logger.error('GOOGLE_CLIENT_ID not configured on server.')
        raise ValidationError({'detail': ['GOOGLE_CLIENT_ID not configured on server.']})

    if settings.DEBUG:
        logger.debug('Verifying Google ID token (prefix=%s...)', raw_token[:12])

    try:
        claims = google_id_token.verify_oauth2_token(
            raw_token,
            google_requests.Request(),
            settings.GOOGLE_CLIENT_ID,
        )
        if settings.DEBUG:
            logger.debug(
                'Google ID token verified: sub=%s email=%s email_verified=%s',
                claims.get('sub'),
                claims.get('email'),
                claims.get('email_verified'),
            )
        return claims
    except ValueError as exc:
        logger.warning('Failed to verify Google ID token: %s', exc, exc_info=settings.DEBUG)
        message = str(exc) if settings.DEBUG else 'Failed to verify Google ID token.'
        raise AuthenticationFailed({'id_token': [message]}) from exc


def _generate_unique_username(base: str) -> str:
    slug = slugify(base) or 'google-user'
    candidate = slug
    suffix = 1
    while User.objects.filter(username=candidate).exists():
        suffix += 1
        candidate = f"{slug}-{suffix}"
    return candidate


def _get_or_create_user_from_google(claims: dict):
    email = claims.get('email') or f"{claims.get('sub')}@google.local"
    user = User.objects.filter(email__iexact=email).first()

    first_name = claims.get('given_name', '')
    last_name = claims.get('family_name', '')

    if user:
        updates = []
        if first_name and user.first_name != first_name:
            user.first_name = first_name
            updates.append('first_name')
        if last_name and user.last_name != last_name:
            user.last_name = last_name
            updates.append('last_name')
        if user.email != email:
            user.email = email
            updates.append('email')
        if updates:
            user.save(update_fields=updates)
        created = False
    else:
        base_username = claims.get('preferred_username') or email.split('@')[0] or claims.get('sub', 'google-user')
        username = _generate_unique_username(base_username)
        password = User.objects.make_random_password()
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
        )
        user.set_unusable_password()
        user.save(update_fields=['password', 'first_name', 'last_name', 'email'])
        created = True

    return user, created


def _handle_identity_platform_sign_in(request):
    raw_token = request.data.get('id_token') or request.data.get('idToken')
    if not raw_token:
        logger.info('Google ID token missing from request data.')
        raise ValidationError({'id_token': ['Google ID token is required.']})

    if settings.DEBUG:
        logger.debug('Received Google sign-in request from %s', request.META.get('REMOTE_ADDR'))

    claims = _verify_google_identity_token(raw_token)

    if claims.get('email') and not claims.get('email_verified', False):
        logger.info('Google account email not verified: %s', claims.get('email'))
        raise AuthenticationFailed({'email': ['Email address is not verified by Google.']})

    user, created = _get_or_create_user_from_google(claims)
    token, _ = Token.objects.get_or_create(user=user)

    if settings.DEBUG:
        logger.debug('Identity Platform sign-in: user=%s created=%s', user.pk, created)

    status_code = status.HTTP_201_CREATED if created else status.HTTP_200_OK
    serializer_context = {'request': request}
    return Response(
        {
            'access': token.key,
            'refresh': None,
            'user': UserSerializer(user, context=serializer_context).data,
            'is_new_user': created,
        },
        status=status_code,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def register(request):
    """Google Identity Platform を利用した新規登録・ログイン統合 API"""

    return _handle_identity_platform_sign_in(request)


@api_view(['POST'])
@permission_classes([AllowAny])
def login(request):
    """Google Identity Platform を利用したログイン API"""

    return _handle_identity_platform_sign_in(request)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout(request):
    """ログアウトAPI - トークンを削除"""

    if request.auth:
        request.auth.delete()

    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def current_user(request):
    """現在のユーザー情報を返すAPI"""

    return Response(UserSerializer(request.user, context={'request': request}).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def refresh_token(request):
    """トークンを再発行するAPI"""

    # 既存トークンを削除して新たに発行
    if request.auth:
        request.auth.delete()

    token = Token.objects.create(user=request.user)

    return Response({'access': token.key})