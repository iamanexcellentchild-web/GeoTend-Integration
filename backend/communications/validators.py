import zipfile
from pathlib import PurePath

from django.conf import settings
from rest_framework.serializers import ValidationError


def check_material(upload):
    """Return "pdf" or "pptx" after checking the size and the real content.
    The browser's content type is ignored because the sender controls it."""
    limit = settings.MATERIAL_MAX_BYTES
    if upload.size > limit:
        raise ValidationError(f'Files can be up to {limit // (1024 * 1024)} MB.')

    kind = PurePath(upload.name).suffix.lower().lstrip('.')
    checks = {'pdf': _is_pdf, 'pptx': _is_pptx}
    if kind not in checks:
        raise ValidationError('Upload a PDF or PowerPoint (.pptx) file.')
    upload.seek(0)
    genuine = checks[kind](upload)
    upload.seek(0)
    if not genuine:
        raise ValidationError(f'This does not look like a real .{kind} file.')
    return kind


def _is_pdf(upload):
    return upload.read(5) == b'%PDF-'


def _is_pptx(upload):
    try:
        with zipfile.ZipFile(upload) as archive:
            names = {name.lower() for name in archive.namelist()}
    except (zipfile.BadZipFile, ValueError, NotImplementedError):
        return False
    has_macros = any(name.endswith('vbaproject.bin') for name in names)
    return {'[content_types].xml', 'ppt/presentation.xml'} <= names and not has_macros
