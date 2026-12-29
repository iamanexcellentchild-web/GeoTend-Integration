from django.conf import settings
from django.http import FileResponse, HttpResponse, JsonResponse
from django.views.decorators.http import require_GET


@require_GET
def health(request):
    return JsonResponse({'status': 'ok'})


def api_not_found(request):
    return JsonResponse({'detail': 'Not found.'}, status=404)


@require_GET
def frontend(request):
    """Serve the built React app for its own routes."""
    index = settings.FRONTEND_DIST / 'index.html'
    if not index.is_file():
        return HttpResponse('Build the frontend first, or open the Vite dev server on port 3000.', status=404)
    response = FileResponse(index.open('rb'), content_type='text/html; charset=utf-8')
    response['Cache-Control'] = 'no-cache'
    return response
