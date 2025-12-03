import logging
import mimetypes
import os
from typing import Any, Dict, Optional, Tuple

from django.conf import settings
try:  # Import lazily-friendly reference for mypy/IDE hints
    from google.cloud import firestore as firestore_module
    from google.api_core.exceptions import NotFound as FirestoreNotFound
except ImportError:  # pragma: no cover - optional dependency guarded in settings
    firestore_module = None
    FirestoreNotFound = None

from PIL import Image

logger = logging.getLogger(__name__)
_FIRESTORE_CLIENT = None


def _is_enabled() -> bool:
    """Return True when Firestore sync is configured."""

    return bool(
        firestore_module
        and getattr(settings, "USE_FIRESTORE_MEDIA_METADATA", False)
        and getattr(settings, "FIRESTORE_MEDIA_COLLECTION", "")
    )


def _firestore_client():
    """Return a cached Firestore client instance."""

    global _FIRESTORE_CLIENT
    if _FIRESTORE_CLIENT or not _is_enabled():
        return _FIRESTORE_CLIENT

    project_id = getattr(settings, "GCP_PROJECT_ID", None) or os.environ.get("GCP_PROJECT_ID")
    kwargs = {"project": project_id} if project_id else {}

    try:
        _FIRESTORE_CLIENT = firestore_module.Client(**kwargs)  # type: ignore[call-arg]
    except Exception:  # pragma: no cover - network/auth failures
        logger.exception("Failed to initialize Firestore client", extra={"project": project_id})
        _FIRESTORE_CLIENT = None

    return _FIRESTORE_CLIENT


def _document_ref(post_id: int):
    client = _firestore_client()
    if not client:
        return None
    collection = getattr(settings, "FIRESTORE_MEDIA_COLLECTION", "mediaFiles")
    return client.collection(collection).document(f"post-{post_id}")


def _guess_content_type(path: Optional[str], file_obj: Any) -> Optional[str]:
    content_type = None
    candidate = getattr(file_obj, "content_type", None)
    if candidate:
        content_type = str(candidate)
    if not content_type:
        content_type, _ = mimetypes.guess_type(path or "")
    return content_type


def _resolve_dimensions(image_field) -> Tuple[Optional[int], Optional[int]]:
    if not image_field or not image_field.name:
        return None, None

    try:
        image_field.open("rb")
        with Image.open(image_field) as img:
            width, height = img.size
    except Exception:  # pragma: no cover - corrupt image or missing file
        return None, None
    finally:
        try:
            image_field.close()
        except Exception:  # pragma: no cover - storage implementations may not support close
            pass
    return width, height


def _build_metadata(post) -> Dict[str, Any]:
    image_field = getattr(post, "image", None)
    if not image_field:
        return {}

    try:
        public_url = image_field.url
    except Exception:  # pragma: no cover - storage edge cases
        public_url = None

    storage = getattr(image_field, "storage", None)
    bucket_name = getattr(storage, "bucket_name", None)

    size = None
    try:
        size = image_field.size
    except Exception:  # pragma: no cover
        pass

    content_type = None
    file_obj = getattr(image_field, "file", None)
    if file_obj:
        content_type = _guess_content_type(image_field.name, file_obj)
    else:
        content_type = _guess_content_type(image_field.name, None)

    width, height = _resolve_dimensions(image_field)

    metadata = {
        "postId": getattr(post, "pk", None),
        "ownerId": getattr(post, "author_id", None),
        "anonymousName": getattr(post, "anonymous_name", None),
        "storagePath": image_field.name,
        "fileName": os.path.basename(image_field.name),
        "bucket": bucket_name,
        "publicUrl": public_url,
        "contentType": content_type,
        "size": size,
        "width": width,
        "height": height,
        "syncedAt": firestore_module.SERVER_TIMESTAMP if firestore_module else None,
    }

    # Drop empty values to keep Firestore docs tidy
    return {key: value for key, value in metadata.items() if value is not None}


def sync_post_media_metadata(post) -> None:
    """Persist the latest media metadata for a post to Firestore."""

    if not _is_enabled() or not getattr(post, "pk", None):
        return

    doc_ref = _document_ref(post.pk)
    if not doc_ref:
        return

    image_field = getattr(post, "image", None)
    if not image_field:
        delete_post_media_metadata(post.pk)
        return

    metadata = _build_metadata(post)
    if not metadata:
        return

    try:
        doc_ref.set(metadata, merge=True)
    except Exception:  # pragma: no cover - Firestore errors
        logger.exception("Failed to sync Firestore media metadata", extra={"post_id": post.pk})


def delete_post_media_metadata(post_id: int) -> None:
    if not _is_enabled() or not post_id:
        return

    doc_ref = _document_ref(post_id)
    if not doc_ref:
        return

    try:
        doc_ref.delete()
    except Exception as exc:  # pragma: no cover - NotFound/permission errors
        if FirestoreNotFound and isinstance(exc, FirestoreNotFound):
            logger.debug("Firestore metadata already removed", extra={"post_id": post_id})
        else:
            logger.warning(
                "Failed to delete Firestore media metadata", exc_info=True, extra={"post_id": post_id}
            )