import logging
import os
import re
from io import BytesIO

from django.core.files.base import ContentFile
from django.db import models
from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from django.conf import settings
from PIL import Image, ImageOps, UnidentifiedImageError

from .services.firestore_media import delete_post_media_metadata, sync_post_media_metadata


logger = logging.getLogger(__name__)


class Hashtag(models.Model):
    """投稿に紐づくハッシュタグモデル"""

    name = models.CharField(max_length=50, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f'#{self.name}'

    @staticmethod
    def normalize_name(value: str) -> str:
        """入力されたハッシュタグを正規化して保存用の名前に変換する"""

        if value is None:
            return ''

        # 全角ハッシュを半角に変換し、前後の空白を削除
        tag = value.replace('＃', '#').strip()

        if tag.startswith('#'):
            tag = tag[1:]

        # 空白類を除去
        tag = re.sub(r'[\s\u3000]+', '', tag)

        # 大文字・記号の揺れを抑えるために小文字化
        tag = tag.lower()

        return tag


class Post(models.Model):
    """投稿モデル - 匿名投稿対応"""
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, 
        on_delete=models.CASCADE, 
        related_name='posts',
        null=True,  # 匿名投稿を許可するためにnull=True
        blank=True
    )
    # 匿名投稿用の名前フィールド
    anonymous_name = models.CharField(
        max_length=50, 
        default='匿名ユーザー',
        help_text='匿名投稿時の表示名'
    )
    content = models.TextField(max_length=500)
    image = models.ImageField(upload_to='posts/', null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    hashtags = models.ManyToManyField(Hashtag, related_name='posts', blank=True)
    
    # 匿名投稿かどうかを判定するプロパティ
    @property
    def is_anonymous(self):
        return self.author is None
    
    # 表示用の投稿者名を取得
    @property
    def display_author_name(self):
        if self.is_anonymous:
            return self.anonymous_name
        if not self.author:
            return '不明'

        for value in (
            getattr(self.author, 'first_name', ''),
            getattr(self.author, 'last_name', ''),
            getattr(self.author, 'username', ''),
        ):
            if value:
                return value.strip()

        return '不明'
    
    class Meta:
        ordering = ['-created_at']
        
    def __str__(self):
        author_name = self.display_author_name
        return f'{author_name}: {self.content[:50]}...'

    def save(self, *args, **kwargs):
        self._resize_image_if_needed()
        super().save(*args, **kwargs)
        try:
            sync_post_media_metadata(self)
        except Exception:  # pragma: no cover - Firestore errors are logged in service
            logger.exception('Failed to sync Firestore metadata for post', extra={'post_id': self.pk})

    def _resize_image_if_needed(self):
        if not self.image:
            return

        file_field = self.image

        try:
            file_field.open('rb')
        except (FileNotFoundError, ValueError):
            return

        try:
            file_field.seek(0)
        except (AttributeError, OSError):
            pass

        try:
            image = Image.open(file_field)
        except (OSError, UnidentifiedImageError):
            try:
                file_field.seek(0)
            except Exception:
                pass
            return

        with image:
            image = ImageOps.exif_transpose(image)

            max_width = getattr(settings, 'POST_IMAGE_MAX_WIDTH', 1280)
            max_height = getattr(settings, 'POST_IMAGE_MAX_HEIGHT', 1280)

            if image.width <= max_width and image.height <= max_height:
                try:
                    file_field.seek(0)
                except Exception:
                    pass
                return

            resampling = getattr(Image, 'Resampling', Image)
            image.thumbnail((max_width, max_height), resampling.LANCZOS)

            output = BytesIO()
            original_name = file_field.name or ''
            root, ext = os.path.splitext(original_name)
            format_hint = (image.format or '').upper()

            if format_hint == 'PNG' or ext.lower() == '.png':
                image.save(output, format='PNG', optimize=True)
                new_extension = '.png'
            else:
                if image.mode != 'RGB':
                    image = image.convert('RGB')
                image.save(output, format='JPEG', quality=85, optimize=True)
                new_extension = '.jpg'

            output.seek(0)
            upload_stem = root or os.path.splitext(os.path.basename(original_name))[0] or 'post_image'
            upload_name = f"{upload_stem}{new_extension}"

            file_field.save(upload_name, ContentFile(output.read()), save=False)
            new_name = file_field.name

            if original_name and original_name != new_name:
                try:
                    file_field.storage.delete(original_name)
                except Exception:
                    pass

        try:
            file_field.seek(0)
        except Exception:
            pass

class Like(models.Model):
    """いいねモデル - 匿名ユーザーには簡易対応"""
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='likes')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, 
        on_delete=models.CASCADE,
        null=True,  # 匿名いいねを許可
        blank=True
    )
    # 匿名いいね用のセッションID（簡易実装）
    session_id = models.CharField(max_length=100, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        # ユーザーまたはセッションIDごとに1つのいいねのみ許可
        constraints = [
            models.UniqueConstraint(
                fields=['post', 'user'], 
                name='unique_user_like',
                condition=models.Q(user__isnull=False)
            ),
            models.UniqueConstraint(
                fields=['post', 'session_id'], 
                name='unique_session_like',
                condition=models.Q(session_id__isnull=False)
            )
        ]
        
    def __str__(self):
        if self.user:
            return f'{self.user.username} liked {self.post.id}'
        return f'Anonymous ({self.session_id}) liked {self.post.id}'


class UserProfile(models.Model):
    """ユーザーの拡張プロフィール"""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile',
    )
    avatar = models.ImageField(upload_to='avatars/', blank=True, null=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:  # pragma: no cover - 表示用途
        return f"Profile for {self.user.username}"


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def ensure_user_profile(sender, instance, created, **kwargs):
    """ユーザー作成時にプロフィールを自動生成"""

    if created:
        UserProfile.objects.get_or_create(user=instance)


class Comment(models.Model):
    """投稿へのコメントモデル"""

    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='comments')
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='comments',
    )
    anonymous_name = models.CharField(
        max_length=50,
        default='匿名ユーザー',
        help_text='匿名コメント時の表示名',
    )
    content = models.TextField(max_length=300)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        author_name = self.display_author_name
        return f'Comment by {author_name} on post {self.post_id}'

    @property
    def is_anonymous(self) -> bool:
        return self.author is None

    @property
    def display_author_name(self) -> str:
        if self.author:
            for value in (
                getattr(self.author, 'first_name', ''),
                getattr(self.author, 'last_name', ''),
                getattr(self.author, 'username', ''),
            ):
                if value:
                    return value.strip()
            return '不明'
        return self.anonymous_name or '匿名ユーザー'


@receiver(post_delete, sender=Post)
def remove_post_media_metadata(sender, instance, **kwargs):
    try:
        delete_post_media_metadata(instance.pk)
    except Exception:  # pragma: no cover - Firestore errors handled downstream
        logger.exception('Failed to delete Firestore metadata for post', extra={'post_id': instance.pk})