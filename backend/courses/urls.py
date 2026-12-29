from django.urls import path

from . import views

urlpatterns = [
    path('', views.CourseListView.as_view()),
    path('enrol/', views.EnrolView.as_view()),
    path('<int:course_id>/students/', views.CourseStudentsView.as_view()),
    path('<int:course_id>/students/<int:student_id>/', views.CourseStudentView.as_view()),
]
