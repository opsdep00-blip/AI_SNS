from django.urls import path
from . import views

urlpatterns = [
    path('', views.PostListCreateView.as_view(), name='post-list-create'),
    path('<int:pk>/', views.PostDetailView.as_view(), name='post-detail'),
    path('<int:post_id>/like/', views.toggle_like, name='toggle-like'),
    path('<int:post_id>/comments/', views.CommentListCreateView.as_view(), name='comment-list-create'),
    path('users/<int:pk>/', views.PublicUserProfileView.as_view(), name='public-user-profile'),
    path('hashtags/', views.HashtagListView.as_view(), name='hashtag-list'),
]