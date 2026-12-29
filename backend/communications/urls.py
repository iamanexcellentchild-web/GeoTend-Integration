from django.urls import path

from . import views

urlpatterns = [
    path('announcements/', views.AnnouncementListView.as_view()),
    path('announcements/<int:pk>/', views.AnnouncementDetailView.as_view()),
    path('materials/', views.MaterialListView.as_view()),
    path('materials/<int:pk>/', views.MaterialDetailView.as_view()),
    path('materials/<int:pk>/download/', views.MaterialDownloadView.as_view()),
]
