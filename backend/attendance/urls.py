from django.urls import path

from . import views

urlpatterns = [
    path('sessions/', views.SessionListView.as_view()),
    path('sessions/join/', views.SessionJoinView.as_view()),
    path('map-link/', views.MapLinkView.as_view()),
    path('sessions/<int:session_id>/', views.SessionDetailView.as_view()),
    path('sessions/<int:session_id>/end/', views.SessionEndView.as_view()),
    path('sessions/<int:session_id>/mark/', views.ManualMarkView.as_view()),
    path('sessions/<int:session_id>/export/', views.SessionExportView.as_view()),
    path('records/<int:record_id>/review/', views.RecordReviewView.as_view()),
    path('courses/<int:course_id>/report/', views.CourseReportView.as_view()),
    path('courses/<int:course_id>/report/export/', views.CourseReportExportView.as_view()),
    path('history/', views.AttendanceHistoryView.as_view()),
]
