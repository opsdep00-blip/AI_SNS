from django.urls import path
from . import views

urlpatterns = [
    path('register/', views.register, name='auth-register'),
    path('login/', views.login, name='auth-login'),
    path('logout/', views.logout, name='auth-logout'),
    path('user/', views.current_user, name='auth-current-user'),
    path('profile/', views.ProfileView.as_view(), name='auth-profile'),
    path('token/refresh/', views.refresh_token, name='auth-refresh-token'),
]
