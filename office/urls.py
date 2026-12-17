from django.urls import path
from django.contrib.auth import views as auth
from desk import views
from desk.accounts import activate

urlpatterns = [
    path("", views.home),
    path("login/", auth.LoginView.as_view(template_name="access.html"), name="login"),
    path("logout/", auth.LogoutView.as_view(), name="logout"),
    path("activate/", activate, name="activate"),
    path("api/", views.documents),
    path("api/documents/<int:pk>/", views.detail),
]
