from django.contrib import admin
from django.urls import include, path, re_path

from core.views import api_not_found, frontend, health

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/health/', health),
    path('api/auth/', include('accounts.urls')),
    path('api/courses/', include('courses.urls')),
    path('api/attendance/', include('attendance.urls')),
    path('api/', include('communications.urls')),
    re_path(r'^api/', api_not_found),
    # Everything else is a page in the React app.
    re_path(r'^(?!static/|assets/).*$', frontend),
]
