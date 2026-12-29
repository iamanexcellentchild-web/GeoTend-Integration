class PermissionsPolicyMiddleware:
    """Let only our own pages use the camera and location."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response.setdefault(
            'Permissions-Policy', 'camera=(self), geolocation=(self), microphone=(), payment=()'
        )
        return response
