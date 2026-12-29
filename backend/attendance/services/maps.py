"""Opens short Google Maps links. Browsers cannot follow these for us."""

import http.client
from urllib.parse import urljoin, urlsplit

SHORT_HOSTS = {'maps.app.goo.gl', 'goo.gl', 'g.co'}


def _is_google_maps(url):
    parts = urlsplit(url)
    host = parts.hostname or ''
    return host == 'maps.google.com' or (host.startswith('www.google.') and parts.path.startswith('/maps'))


def expand(url):
    """Return the full Google Maps address behind a short link, or None.

    Only the fixed hosts above are ever contacted, over HTTPS, so a link
    cannot be used to make this server reach anything else.
    """
    for _ in range(3):
        if _is_google_maps(url):
            return url
        parts = urlsplit(url)
        if parts.scheme != 'https' or parts.netloc not in SHORT_HOSTS:
            return None
        connection = http.client.HTTPSConnection(parts.netloc, timeout=5)
        try:
            connection.request('GET', f'{parts.path or "/"}{"?" + parts.query if parts.query else ""}')
            target = connection.getresponse().getheader('Location')
        except (OSError, http.client.HTTPException, ValueError):
            return None
        finally:
            connection.close()
        if not target:
            return None
        url = urljoin(url, target)
    return url if _is_google_maps(url) else None
