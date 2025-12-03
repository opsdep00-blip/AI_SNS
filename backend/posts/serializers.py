from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import Post, Like, Hashtag, Comment, UserProfile

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """認証レスポンス用ユーザーシリアライザー"""

    posts_count = serializers.SerializerMethodField()
    avatar = serializers.SerializerMethodField()
    display_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'first_name',
            'last_name',
            'email',
            'posts_count',
            'avatar',
            'display_name',
        ]

    def get_posts_count(self, obj):
        annotated = getattr(obj, 'posts_count', None)
        if isinstance(annotated, int):
            return annotated
        if hasattr(obj, 'posts'):
            return obj.posts.count()
        return 0

    def get_avatar(self, obj):
        profile = getattr(obj, 'profile', None)
        if not profile or not profile.avatar:
            return None

        request = self.context.get('request') if hasattr(self, 'context') else None
        try:
            url = profile.avatar.url
        except Exception:  # pragma: no cover - storage edge cases
            return None

        if request:
            return request.build_absolute_uri(url)
        return url

    def get_display_name(self, obj):
        """プロフィールで設定された表示名を返す"""
        candidates = [getattr(obj, 'first_name', '').strip(), getattr(obj, 'last_name', '').strip(), getattr(obj, 'username', '').strip()]
        for value in candidates:
            if value:
                return value
        return ''


class PublicUserSerializer(UserSerializer):
    """公開プロフィール表示用ユーザーシリアライザー"""

    class Meta(UserSerializer.Meta):
        fields = [
            'id',
            'username',
            'first_name',
            'last_name',
            'posts_count',
            'avatar',
            'display_name',
        ]


class RegisterSerializer(serializers.Serializer):
    """ユーザー登録用シリアライザー"""

    username = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    bio = serializers.CharField(max_length=500, required=False, allow_blank=True)

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError('このユーザー名は既に使用されています。')
        return value

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError({'password_confirm': ['パスワードが一致しません。']})
        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm', None)
        bio = validated_data.pop('bio', '')

        user = User.objects.create_user(**validated_data)
        # bio フィールドがユーザーモデルになければ無視する
        if hasattr(user, 'bio'):
            user.bio = bio
            user.save(update_fields=['bio'])
        return user

class HashtagSerializer(serializers.ModelSerializer):
    """ハッシュタグ表示用シリアライザー"""

    display = serializers.SerializerMethodField()
    posts_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Hashtag
        fields = ['name', 'display', 'posts_count']

    def get_display(self, obj):
        return f'#{obj.name}'


class PostSerializer(serializers.ModelSerializer):
    """投稿表示用シリアライザー - 匿名投稿対応"""
    author = serializers.SerializerMethodField()
    is_liked = serializers.BooleanField(read_only=True)
    likes_count = serializers.IntegerField(read_only=True)
    comments_count = serializers.IntegerField(read_only=True, default=0)
    is_anonymous = serializers.BooleanField(read_only=True)
    display_author_name = serializers.CharField(read_only=True)
    hashtags = HashtagSerializer(many=True, read_only=True)
    
    class Meta:
        model = Post
        fields = [
            'id', 'content', 'image', 'created_at', 'updated_at',
            'author', 'anonymous_name', 'is_anonymous', 'display_author_name',
            'is_liked', 'likes_count', 'comments_count', 'hashtags'
        ]
    
    def get_author(self, obj):
        """投稿者情報を返す（匿名の場合はNone）"""
        if obj.is_anonymous:
            return {
                'id': None,
                'username': obj.anonymous_name,
                'first_name': '',
                'last_name': '',
                'avatar': None,
                'bio': '',
                'posts_count': 0,
                'is_anonymous': True
            }
        
        if obj.author:
            profile = getattr(obj.author, 'profile', None)
            avatar_url = None
            request = self.context.get('request') if hasattr(self, 'context') else None
            if profile and profile.avatar:
                try:
                    avatar_url = profile.avatar.url
                    if request:
                        avatar_url = request.build_absolute_uri(avatar_url)
                except Exception:  # pragma: no cover
                    avatar_url = None

            name_candidates = [
                getattr(obj.author, 'first_name', '').strip(),
                getattr(obj.author, 'last_name', '').strip(),
                getattr(obj.author, 'username', '').strip(),
            ]
            display_name = next((value for value in name_candidates if value), '')

            return {
                'id': obj.author.id,
                'username': obj.author.username,
                'first_name': getattr(obj.author, 'first_name', ''),
                'last_name': getattr(obj.author, 'last_name', ''),
                'avatar': avatar_url,
                'bio': getattr(obj.author, 'bio', ''),
                'posts_count': obj.author.posts.count() if obj.author else 0,
                'is_anonymous': False,
                'display_name': display_name,
            }
        
        return None

class PostCreateSerializer(serializers.ModelSerializer):
    """投稿作成用シリアライザー"""
    anonymous_name = serializers.CharField(
        max_length=50, 
        required=False, 
        default='匿名ユーザー',
        help_text='匿名投稿時の表示名（ログインしていない場合のみ有効）'
    )
    hashtags = serializers.ListField(
        child=serializers.CharField(max_length=50),
        required=False,
        allow_empty=True,
        write_only=True,
        help_text='投稿に紐づけるハッシュタグ（#なし、重複不可）'
    )
    
    class Meta:
        model = Post
        fields = ['content', 'image', 'anonymous_name', 'hashtags']
    
    def validate_content(self, value):
        """投稿内容のバリデーション"""
        if not value or not value.strip():
            raise serializers.ValidationError('投稿内容を入力してください。')
        
        if len(value) > 500:
            raise serializers.ValidationError('投稿内容は500文字以内で入力してください。')
        
        return value.strip()
    
    def validate_anonymous_name(self, value):
        """匿名名のバリデーション"""
        if not value or not value.strip():
            return '匿名ユーザー'
        
        if len(value) > 50:
            raise serializers.ValidationError('表示名は50文字以内で入力してください。')
        
        # 不適切な名前をフィルタリング
        inappropriate_names = ['admin', 'administrator', 'root', 'system']
        if value.lower() in inappropriate_names:
            raise serializers.ValidationError('この表示名は使用できません。')
        
        return value.strip()

    def validate_hashtags(self, value):
        """ハッシュタグのバリデーションと正規化"""

        normalized_tags = []
        seen = set()

        for raw_tag in value:
            normalized = Hashtag.normalize_name(raw_tag)

            if not normalized:
                raise serializers.ValidationError('空のハッシュタグは使用できません。')

            if len(normalized) > 50:
                raise serializers.ValidationError('ハッシュタグは50文字以内で指定してください。')

            if normalized in seen:
                continue

            seen.add(normalized)
            normalized_tags.append(normalized)

        return normalized_tags

    def create(self, validated_data):
        hashtags = validated_data.pop('hashtags', [])
        post = Post.objects.create(**validated_data)

        if hashtags:
            hashtag_objects = []
            for name in hashtags:
                hashtag, _ = Hashtag.objects.get_or_create(name=name)
                hashtag_objects.append(hashtag)

            post.hashtags.set(hashtag_objects)

        return post


class CommentSerializer(serializers.ModelSerializer):
    """コメント表示用シリアライザー"""

    author = serializers.SerializerMethodField()
    is_anonymous = serializers.SerializerMethodField()
    display_author_name = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = [
            'id', 'post', 'content', 'created_at', 'updated_at',
            'author', 'anonymous_name', 'is_anonymous', 'display_author_name',
        ]
        read_only_fields = ['post', 'created_at', 'updated_at']

    def get_author(self, obj):
        if obj.author:
            profile = getattr(obj.author, 'profile', None)
            avatar_url = None
            request = self.context.get('request') if hasattr(self, 'context') else None
            if profile and profile.avatar:
                try:
                    avatar_url = profile.avatar.url
                    if request:
                        avatar_url = request.build_absolute_uri(avatar_url)
                except Exception:  # pragma: no cover
                    avatar_url = None

            name_candidates = [
                getattr(obj.author, 'first_name', '').strip(),
                getattr(obj.author, 'last_name', '').strip(),
                getattr(obj.author, 'username', '').strip(),
            ]
            display_name = next((value for value in name_candidates if value), '')

            return {
                'id': obj.author.id,
                'username': getattr(obj.author, 'username', ''),
                'first_name': getattr(obj.author, 'first_name', ''),
                'last_name': getattr(obj.author, 'last_name', ''),
                'avatar': avatar_url,
                'bio': getattr(obj.author, 'bio', ''),
                'posts_count': obj.author.posts.count() if hasattr(obj.author, 'posts') else 0,
                'is_anonymous': False,
                'display_name': display_name,
            }
        return None

    def get_is_anonymous(self, obj):
        return obj.is_anonymous

    def get_display_author_name(self, obj):
        return obj.display_author_name


class CommentCreateSerializer(serializers.ModelSerializer):
    """コメント作成用シリアライザー"""

    anonymous_name = serializers.CharField(
        max_length=50,
        required=False,
        allow_blank=True,
        default='匿名ユーザー',
    )

    class Meta:
        model = Comment
        fields = ['content', 'anonymous_name']

    def validate_content(self, value):
        text = (value or '').strip()
        if not text:
            raise serializers.ValidationError('コメント内容を入力してください。')
        if len(text) > 300:
            raise serializers.ValidationError('コメントは300文字以内で入力してください。')
        return text

    def validate_anonymous_name(self, value):
        name = (value or '').strip()
        if not name:
            return '匿名ユーザー'
        if len(name) > 50:
            raise serializers.ValidationError('表示名は50文字以内で入力してください。')
        inappropriate_names = {'admin', 'administrator', 'root', 'system'}
        if name.lower() in inappropriate_names:
            raise serializers.ValidationError('この表示名は使用できません。')
        return name


class ProfileUpdateSerializer(serializers.Serializer):
    """プロフィール更新用シリアライザー"""

    display_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    avatar = serializers.ImageField(required=False, allow_empty_file=False)
    remove_avatar = serializers.BooleanField(required=False, default=False)

    def update(self, instance, validated_data):
        user = instance
        profile, _ = UserProfile.objects.get_or_create(user=user)

        updated_user_fields = []

        display_name = validated_data.get('display_name')
        first_name = validated_data.get('first_name')
        last_name = validated_data.get('last_name')

        if display_name is not None:
            trimmed = display_name.strip()
            user.first_name = trimmed
            user.last_name = ''
            updated_user_fields.extend(['first_name', 'last_name'])
        else:
            if first_name is not None:
                user.first_name = first_name.strip()
                updated_user_fields.append('first_name')
            if last_name is not None:
                user.last_name = last_name.strip()
                updated_user_fields.append('last_name')

        if updated_user_fields:
            # 重複を排除して保存
            unique_fields = list(dict.fromkeys(updated_user_fields))
            user.save(update_fields=unique_fields)

        remove_avatar = validated_data.get('remove_avatar', False)

        if 'avatar' in validated_data:
            profile.avatar = validated_data['avatar']
        elif remove_avatar and profile.avatar:
            profile.avatar.delete(save=False)
            profile.avatar = None
            profile.save(update_fields=['avatar'])
            return user

        if 'avatar' in validated_data:
            profile.save(update_fields=['avatar'])

        return user

    def create(self, validated_data):  # pragma: no cover - Serializer API requires create
        raise NotImplementedError

class LikeSerializer(serializers.ModelSerializer):
    """いいねシリアライザー"""
    class Meta:
        model = Like
        fields = ['id', 'post', 'created_at']