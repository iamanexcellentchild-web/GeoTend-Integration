import logging
import time

from django.conf import settings
from django.http import FileResponse, HttpResponse, JsonResponse
from django.views.decorators.http import require_GET


logger = logging.getLogger(__name__)
HOUR = 60 * 60
next_cleanup = 0


def daily_cleanup():
    """Render's free plan has no scheduler, but it calls the health check all the
    time. Use that to erase old locations once a day in each worker process."""
    global next_cleanup
    if time.monotonic() < next_cleanup:
        return
    next_cleanup = time.monotonic() + HOUR  # if this fails, try again in an hour
    from attendance.services.location import forget_old_locations
    try:
        erased = forget_old_locations()
    except Exception:
        logger.exception('Could not erase old locations')  # the site itself is still up
        return
    next_cleanup = time.monotonic() + 24 * HOUR
    if erased:
        logger.info('Erased the location from %s old check-ins', erased)


@require_GET
def health(request):
    daily_cleanup()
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
