from django.contrib import admin

from .models import Post, Like, Hashtag, Comment, UserProfile


@admin.register(Post)
class PostAdmin(admin.ModelAdmin):
	list_display = ('id', 'display_author_name', 'created_at', 'updated_at')
	list_filter = ('created_at', 'hashtags')
	search_fields = ('content', 'anonymous_name', 'author__username')
	filter_horizontal = ('hashtags',)


@admin.register(Hashtag)
class HashtagAdmin(admin.ModelAdmin):
	list_display = ('id', 'name', 'created_at')
	search_fields = ('name',)


@admin.register(Like)
class LikeAdmin(admin.ModelAdmin):
	list_display = ('id', 'post', 'user', 'session_id', 'created_at')
	list_filter = ('created_at',)
	search_fields = ('post__content', 'user__username', 'session_id')


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
	list_display = ('id', 'post', 'display_author', 'created_at')
	list_filter = ('created_at',)
	search_fields = ('content', 'anonymous_name', 'author__username')

	def display_author(self, obj):
		return obj.display_author_name
	display_author.short_description = '投稿者'


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
	list_display = ('id', 'user', 'has_avatar', 'updated_at')
	search_fields = ('user__username', 'user__first_name', 'user__last_name')

	def has_avatar(self, obj):
		return bool(obj.avatar)
	has_avatar.boolean = True
	has_avatar.short_description = 'アイコン設定'