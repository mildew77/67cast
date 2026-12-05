import json
import os
import re
import uuid
from datetime import datetime, timezone
from urllib.parse import unquote, urlparse

import boto3
from botocore.exceptions import ClientError


TABLE_NAME = os.environ.get("CAST_USERS_TABLE", "cast-users")
USER_HANDLES_TABLE_NAME = os.environ.get("CAST_USER_HANDLES_TABLE", "user_handle")
VIDEOS_TABLE_NAME = os.environ.get("CAST_VIDEOS_TABLE", "cast_videos")
BUCKET_NAME = os.environ.get("CAST_VIDEO_BUCKET", "cast-video-bucket")
THUMBNAIL_BUCKET_NAME = os.environ.get("CAST_THUMBNAIL_BUCKET", "cast-thumbnail-bucket")
VIDEO_KEY = os.environ.get("CAST_VIDEO_KEY", "videos/marshall-hawkins-intro.mp4")

_table = boto3.resource("dynamodb").Table(TABLE_NAME)
_handles_table = boto3.resource("dynamodb").Table(USER_HANDLES_TABLE_NAME)
_videos_table = boto3.resource("dynamodb").Table(VIDEOS_TABLE_NAME)
_s3 = boto3.client("s3")


def _response(status_code: int, body: dict) -> dict:
    return {
        "statusCode": status_code,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(body),
    }


def _read_body(event: dict) -> dict:
    body = event.get("body") or "{}"
    return json.loads(body)


def _build_user_information(user: dict) -> dict:
    phone_number = user["phoneNumber"]
    email_address = user["emailAddress"]
    profile_image_url = ""
    profile_image_bucket_name = user.get("profileImageBucketName", "")
    profile_image_object_key = user.get("profileImageObjectKey", "")
    if profile_image_bucket_name and profile_image_object_key:
        profile_image_url = _s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": profile_image_bucket_name, "Key": profile_image_object_key},
            ExpiresIn=3600,
        )
    return {
        "name": user["name"],
        "emailAddress": email_address,
        "phoneNumber": phone_number,
        "pageHandle": user.get("pageHandle", ""),
        "marketingEmailAddress": user.get("marketingEmailAddress") or email_address,
        "marketingPhoneNumber": user.get("marketingPhoneNumber") or phone_number,
        "profileImageUrl": profile_image_url,
    }


def _sanitize_file_name(file_name: str) -> str:
    cleaned_name = re.sub(r"[^A-Za-z0-9._-]+", "-", file_name.strip())
    return cleaned_name or "uploaded-video.mp4"


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _normalize_page_handle(value: str) -> str:
    return (value or "").strip().lower()


def _is_valid_page_handle(value: str) -> bool:
    return bool(re.fullmatch(r"[a-z0-9](?:[a-z0-9_-]{1,28}[a-z0-9])?", value))


def _serialize_video(video_record: dict) -> dict:
    thumbnail_bucket_name = video_record.get("thumbnailBucketName", "")
    thumbnail_object_key = video_record.get("thumbnailObjectKey", "")
    thumbnail_url = ""
    if thumbnail_bucket_name and thumbnail_object_key:
        thumbnail_url = _s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": thumbnail_bucket_name, "Key": thumbnail_object_key},
            ExpiresIn=3600,
        )

    return {
        "videoId": video_record.get("videoId", ""),
        "videoName": video_record.get("videoName", ""),
        "fileName": video_record.get("fileName", ""),
        "emailAddress": video_record.get("emailAddress", ""),
        "dateUploaded": video_record.get("dateUploaded", ""),
        "datePublished": video_record.get("datePublished", ""),
        "isPublished": bool(video_record.get("isPublished", False)),
        "gateway": video_record.get("gateway") or {},
        "bucketName": video_record.get("bucketName", ""),
        "objectKey": video_record.get("objectKey", ""),
        "thumbnailBucketName": thumbnail_bucket_name,
        "thumbnailObjectKey": thumbnail_object_key,
        "thumbnailUrl": thumbnail_url,
        "captionsVtt": video_record.get("captionsVtt", ""),
        "captionsLanguage": video_record.get("captionsLanguage", "en"),
        "transcript": video_record.get("transcript", ""),
        "audioDescriptionUrl": video_record.get("audioDescriptionUrl", ""),
    }


def _publication_key(video: dict) -> tuple:
    for value in (video.get("datePublished"), video.get("dateUploaded")):
        if not value:
            continue
        try:
            date = datetime.fromisoformat(value.replace("Z", "+00:00"))
            if date.tzinfo is None:
                date = date.replace(tzinfo=timezone.utc)
            return date.timestamp(), video.get("videoId", "")
        except (ValueError, TypeError, AttributeError, OverflowError):
            continue
    return float("-inf"), video.get("videoId", "")


def _latest_public_videos() -> dict:
    # DynamoDB filters apply per scan page, so follow every continuation key
    # before choosing the newest records. Retain only the best twelve candidates.
    candidates = []
    creators = {}
    scan = {
        "FilterExpression": "#published = :published",
        "ExpressionAttributeNames": {"#published": "isPublished"},
        "ExpressionAttributeValues": {":published": True},
        "ProjectionExpression": "videoId, videoName, emailAddress, datePublished, dateUploaded, #published, thumbnailBucketName, thumbnailObjectKey",
        "ConsistentRead": True,
    }
    while True:
        result = _videos_table.scan(**scan)
        for video in result.get("Items", []):
            if video.get("isPublished") is not True or not video.get("videoId"):
                continue
            if len(candidates) == 12 and _publication_key(video) <= _publication_key(candidates[-1]):
                continue
            email = (video.get("emailAddress") or "").lower()
            if not email:
                continue
            if email not in creators:
                user = _table.get_item(Key={"emailAddress": email}, ConsistentRead=True).get("Item") or {}
                handle = _normalize_page_handle(user.get("pageHandle", ""))
                owner = (_handles_table.get_item(Key={"userHandle": handle}, ConsistentRead=True).get("Item") or {}) if _is_valid_page_handle(handle) else {}
                creators[email] = (user.get("name") or "67cast Creator", handle) if (owner.get("emailAddress") or "").lower() == email else None
            if not creators[email]:
                continue
            candidates.append(video)
            candidates.sort(key=_publication_key, reverse=True)
            candidates = candidates[:12]
        if not result.get("LastEvaluatedKey"):
            break
        scan["ExclusiveStartKey"] = result["LastEvaluatedKey"]

    videos = []
    for video in candidates:
        creator_name, handle = creators[video["emailAddress"].lower()]
        thumbnail_url = ""
        if video.get("thumbnailBucketName") and video.get("thumbnailObjectKey"):
            thumbnail_url = _s3.generate_presigned_url("get_object", Params={
                "Bucket": video["thumbnailBucketName"], "Key": video["thumbnailObjectKey"]
            }, ExpiresIn=3600)
        # Deliberately omit email, storage keys, drafts, captions and other private metadata.
        videos.append({
            "videoId": video["videoId"], "videoName": video.get("videoName", ""),
            "creatorName": creator_name, "pageHandle": handle,
            "datePublished": video.get("datePublished") or video.get("dateUploaded", ""),
            "thumbnailUrl": thumbnail_url,
        })
    response = _response(200, {"videos": videos})
    response["headers"]["Cache-Control"] = "no-store"
    return response


def _validate_accessibility(fields: dict) -> str:
    for field in ("captionsVtt", "transcript"):
        # Bound UTF-8 bytes as well as characters to stay below DynamoDB's item limit.
        if len(fields.get(field, "").encode("utf-8")) > 100000:
            return "Captions and transcripts must each be 100 KB or less."
    vtt = fields.get("captionsVtt", "").lstrip("\ufeff")
    if vtt and (not re.match(r"^WEBVTT(?:[ \t][^\n]*)?\r?\n", vtt)
                or "-->" not in vtt or re.search(r"<script\b", vtt, re.I)):
        return "Captions must be a WebVTT document with timed cues."
    language = fields.get("captionsLanguage", "en")
    if len(language) > 35 or not re.fullmatch(r"[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{1,8})*", language):
        return "Enter a valid caption language code, such as en or es."
    url = fields.get("audioDescriptionUrl", "")
    if url:
        try:
            parsed = urlparse(url)
            if (len(url) > 2048 or parsed.scheme != "https" or not parsed.hostname
                    or parsed.username or parsed.password or re.search(r"\s", url)):
                return "Use a valid HTTPS URL for the audio-described video."
        except ValueError:
            return "Use a valid HTTPS URL for the audio-described video."
    return ""


def _is_presign_request(event: dict) -> bool:
    raw_path = event.get("rawPath") or event.get("path") or ""
    return raw_path.endswith("/presign")


def _is_thumbnail_request(event: dict) -> bool:
    raw_path = event.get("rawPath") or event.get("path") or ""
    return "/thumbnail" in raw_path


def _is_public_handle_request(event: dict) -> bool:
    raw_path = event.get("rawPath") or event.get("path") or ""
    return raw_path.startswith("/public/")


def _is_public_video_request(event: dict) -> bool:
    raw_path = event.get("rawPath") or event.get("path") or ""
    return "/videos/" in raw_path and raw_path.startswith("/public/")


def _is_profile_image_request(event: dict) -> bool:
    raw_path = event.get("rawPath") or event.get("path") or ""
    return "/profile-image" in raw_path


def lambda_handler(event, context):
    method = (event.get("requestContext") or {}).get("http", {}).get("method") or event.get("httpMethod", "GET")
    # Reserved handle: handles must start with an alphanumeric character.
    if method.upper() == "GET" and (event.get("rawPath") or event.get("path") or "").rstrip("/") == "/public/_latest":
        return _latest_public_videos()
    if method.upper() == "GET" and _is_public_handle_request(event):
        page_handle = _normalize_page_handle(unquote((event.get("pathParameters") or {}).get("pageHandle", "")))
        if not page_handle:
            return _response(400, {"message": "A page handle is required."})

        handle_result = _handles_table.get_item(Key={"userHandle": page_handle})
        handle_item = handle_result.get("Item")
        if not handle_item:
            return _response(404, {"message": "This page handle was not found."})

        public_email_address = (handle_item.get("emailAddress") or "").lower()
        if not public_email_address:
            return _response(404, {"message": "This page handle was not found."})

        public_user_result = _table.get_item(Key={"emailAddress": public_email_address})
        public_user = public_user_result.get("Item")
        if not public_user:
            return _response(404, {"message": "This page handle was not found."})

        if _is_public_video_request(event):
            public_video_id = unquote((event.get("pathParameters") or {}).get("videoId", ""))
            if not public_video_id:
                return _response(400, {"message": "A video id is required."})

            public_video_result = _videos_table.get_item(Key={"videoId": public_video_id})
            public_video = public_video_result.get("Item")
            if not public_video:
                return _response(404, {"message": "This published video was not found."})

            if public_video.get("emailAddress", "").lower() != public_email_address or not public_video.get("isPublished"):
                return _response(404, {"message": "This published video was not found."})

            playback_url = _s3.generate_presigned_url(
                "get_object",
                Params={
                    "Bucket": public_video.get("bucketName") or BUCKET_NAME,
                    "Key": public_video.get("objectKey", ""),
                },
                ExpiresIn=3600,
            )

            return _response(
                200,
                {
                    "title": public_video.get("videoName", "Published video"),
                    "description": "Watch this published creator video on 67cast.",
                    "pageHandle": page_handle,
                    "creatorName": public_user.get("name", "67cast Creator"),
                    "profileImageUrl": _build_user_information(public_user).get("profileImageUrl", ""),
                    "video": _serialize_video(public_video),
                    "playbackUrl": playback_url,
                },
            )

        public_videos_response = _videos_table.scan(
            FilterExpression="emailAddress = :emailAddress AND isPublished = :isPublished",
            ExpressionAttributeValues={
                ":emailAddress": public_email_address,
                ":isPublished": True,
            },
        )
        published_videos = sorted(
            [_serialize_video(item) for item in public_videos_response.get("Items", []) if item.get("isPublished")],
            key=lambda item: item.get("datePublished") or item.get("dateUploaded", ""),
            reverse=True,
        )

        return _response(
            200,
            {
                "title": f"@{page_handle} on 67cast",
                "description": "Browse this creator's published videos.",
                "pageHandle": page_handle,
                "creatorName": public_user.get("name", "67cast Creator"),
                "profileImageUrl": _build_user_information(public_user).get("profileImageUrl", ""),
                "videos": published_videos,
            },
        )

    email_address = unquote((event.get("pathParameters") or {}).get("emailAddress", "")).lower()
    video_id = unquote((event.get("pathParameters") or {}).get("videoId", ""))
    if not email_address:
        return _response(400, {"message": "Email address is required."})

    result = _table.get_item(Key={"emailAddress": email_address})
    user = result.get("Item")
    if not user:
        return _response(404, {"message": "User not found."})

    if method.upper() == "POST" and _is_presign_request(event):
        if _is_profile_image_request(event):
            payload = _read_body(event)
            file_name = payload.get("fileName", "").strip()
            content_type = payload.get("contentType") or "image/png"

            if not file_name:
                return _response(400, {"message": "An image file name is required."})

            safe_file_name = _sanitize_file_name(file_name)
            timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
            profile_image_object_key = f"profiles/{email_address}/{timestamp}-{safe_file_name}"
            profile_image_signed_url = _s3.generate_presigned_url(
                "put_object",
                Params={
                    "Bucket": THUMBNAIL_BUCKET_NAME,
                    "Key": profile_image_object_key,
                    "ContentType": content_type,
                },
                ExpiresIn=900,
            )

            return _response(
                200,
                {
                    "success": True,
                    "uploadUrl": profile_image_signed_url,
                    "profileImageObjectKey": profile_image_object_key,
                    "profileImageBucketName": THUMBNAIL_BUCKET_NAME,
                    "headers": {
                        "Content-Type": content_type,
                    },
                },
            )

        if video_id and _is_thumbnail_request(event):
            video_result = _videos_table.get_item(Key={"videoId": video_id})
            video_record = video_result.get("Item")

            if not video_record:
                return _response(404, {"message": "Video not found."})

            if video_record.get("emailAddress", "").lower() != email_address:
                return _response(403, {"message": "You do not have access to update this video."})

            payload = _read_body(event)
            file_name = payload.get("fileName", "").strip()
            content_type = payload.get("contentType") or "image/png"

            if not file_name:
                return _response(400, {"message": "A thumbnail file name is required."})

            safe_file_name = _sanitize_file_name(file_name)
            timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
            thumbnail_object_key = f"thumbnails/{email_address}/{video_id}-{timestamp}-{safe_file_name}"
            thumbnail_signed_url = _s3.generate_presigned_url(
                "put_object",
                Params={
                    "Bucket": THUMBNAIL_BUCKET_NAME,
                    "Key": thumbnail_object_key,
                    "ContentType": content_type,
                },
                ExpiresIn=900,
            )

            return _response(
                200,
                {
                    "success": True,
                    "uploadUrl": thumbnail_signed_url,
                    "thumbnailObjectKey": thumbnail_object_key,
                    "thumbnailBucketName": THUMBNAIL_BUCKET_NAME,
                    "headers": {
                        "Content-Type": content_type,
                    },
                },
            )

        payload = _read_body(event)
        video_name = payload.get("videoName", "").strip()
        file_name = payload.get("fileName", "").strip()
        content_type = payload.get("contentType") or "application/octet-stream"
        thumbnail_file_name = payload.get("thumbnailFileName", "").strip()
        thumbnail_content_type = payload.get("thumbnailContentType") or "image/png"

        if not video_name or not file_name or not thumbnail_file_name:
            return _response(400, {"message": "A video file name is required."})

        safe_file_name = _sanitize_file_name(file_name)
        safe_thumbnail_file_name = _sanitize_file_name(thumbnail_file_name)
        timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        object_key = f"videos/{email_address}/{timestamp}-{safe_file_name}"
        thumbnail_object_key = f"thumbnails/{email_address}/{timestamp}-{safe_thumbnail_file_name}"
        signed_url = _s3.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": BUCKET_NAME,
                "Key": object_key,
                "ContentType": content_type,
            },
            ExpiresIn=900,
        )
        thumbnail_signed_url = _s3.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": THUMBNAIL_BUCKET_NAME,
                "Key": thumbnail_object_key,
                "ContentType": thumbnail_content_type,
            },
            ExpiresIn=900,
        )

        return _response(
            200,
            {
                "success": True,
                "uploadUrl": signed_url,
                "objectKey": object_key,
                "bucketName": BUCKET_NAME,
                "headers": {
                    "Content-Type": content_type,
                },
                "thumbnailUploadUrl": thumbnail_signed_url,
                "thumbnailObjectKey": thumbnail_object_key,
                "thumbnailBucketName": THUMBNAIL_BUCKET_NAME,
                "thumbnailHeaders": {
                    "Content-Type": thumbnail_content_type,
                },
            },
        )

    if method.upper() == "POST":
        payload = _read_body(event)
        video_name = payload.get("videoName", "").strip()
        file_name = payload.get("fileName", "").strip()
        object_key = payload.get("objectKey", "").strip()
        content_type = payload.get("contentType") or "application/octet-stream"
        thumbnail_object_key = payload.get("thumbnailObjectKey", "").strip()
        gateway = payload.get("gateway") or {}

        if not video_name or not file_name or not object_key or not thumbnail_object_key:
            return _response(400, {"message": "Uploaded video information is incomplete."})

        try:
            _s3.head_object(Bucket=BUCKET_NAME, Key=object_key)
        except _s3.exceptions.ClientError:
            return _response(400, {"message": "The uploaded video could not be found in storage."})

        try:
            _s3.head_object(Bucket=THUMBNAIL_BUCKET_NAME, Key=thumbnail_object_key)
        except _s3.exceptions.ClientError:
            return _response(400, {"message": "The uploaded thumbnail could not be found in storage."})

        video_id = uuid.uuid4().hex
        uploaded_at = _utc_now_iso()
        video_record = {
            "videoId": video_id,
            "fileName": file_name,
            "videoName": video_name,
            "emailAddress": email_address,
            "dateUploaded": uploaded_at,
            "datePublished": "",
            "isPublished": False,
            "gateway": gateway,
            "bucketName": BUCKET_NAME,
            "objectKey": object_key,
            "thumbnailBucketName": THUMBNAIL_BUCKET_NAME,
            "thumbnailObjectKey": thumbnail_object_key,
            "contentType": content_type,
        }
        _videos_table.put_item(Item=video_record)

        return _response(
            200,
            {
                "success": True,
                "message": "Video uploaded successfully.",
                "uploadedVideo": _serialize_video(video_record),
            },
        )

    if method.upper() == "PUT":
        if _is_profile_image_request(event) and not video_id:
            payload = _read_body(event)
            profile_image_object_key = payload.get("profileImageObjectKey", "").strip()

            if not profile_image_object_key:
                return _response(400, {"message": "Profile image upload information is incomplete."})

            try:
                _s3.head_object(Bucket=THUMBNAIL_BUCKET_NAME, Key=profile_image_object_key)
            except _s3.exceptions.ClientError:
                return _response(400, {"message": "The uploaded profile image could not be found in storage."})

            previous_profile_image_object_key = user.get("profileImageObjectKey")
            if previous_profile_image_object_key and previous_profile_image_object_key != profile_image_object_key:
                _s3.delete_object(Bucket=user.get("profileImageBucketName") or THUMBNAIL_BUCKET_NAME, Key=previous_profile_image_object_key)

            _table.update_item(
                Key={"emailAddress": email_address},
                UpdateExpression="SET profileImageBucketName = :profileImageBucketName, profileImageObjectKey = :profileImageObjectKey",
                ExpressionAttributeValues={
                    ":profileImageBucketName": THUMBNAIL_BUCKET_NAME,
                    ":profileImageObjectKey": profile_image_object_key,
                },
            )

            updated_user = _table.get_item(Key={"emailAddress": email_address}).get("Item", user)
            return _response(
                200,
                {
                    "success": True,
                    "userInformation": _build_user_information(updated_user),
                },
            )

        if video_id:
            if _is_thumbnail_request(event):
                payload = _read_body(event)
                thumbnail_object_key = payload.get("thumbnailObjectKey", "").strip()
                video_result = _videos_table.get_item(Key={"videoId": video_id})
                video_record = video_result.get("Item")

                if not video_record:
                    return _response(404, {"message": "Video not found."})

                if video_record.get("emailAddress", "").lower() != email_address:
                    return _response(403, {"message": "You do not have access to update this video."})

                if not thumbnail_object_key:
                    return _response(400, {"message": "Thumbnail upload information is incomplete."})

                try:
                    _s3.head_object(Bucket=THUMBNAIL_BUCKET_NAME, Key=thumbnail_object_key)
                except _s3.exceptions.ClientError:
                    return _response(400, {"message": "The uploaded thumbnail could not be found in storage."})

                previous_thumbnail_object_key = video_record.get("thumbnailObjectKey")
                if previous_thumbnail_object_key and previous_thumbnail_object_key != thumbnail_object_key:
                    _s3.delete_object(Bucket=THUMBNAIL_BUCKET_NAME, Key=previous_thumbnail_object_key)

                _videos_table.update_item(
                    Key={"videoId": video_id},
                    UpdateExpression="SET thumbnailBucketName = :thumbnailBucketName, thumbnailObjectKey = :thumbnailObjectKey",
                    ExpressionAttributeValues={
                        ":thumbnailBucketName": THUMBNAIL_BUCKET_NAME,
                        ":thumbnailObjectKey": thumbnail_object_key,
                    },
                )

                updated_video = _videos_table.get_item(Key={"videoId": video_id}).get("Item", video_record)
                return _response(
                    200,
                    {
                        "success": True,
                        "uploadedVideo": _serialize_video(updated_video),
                    },
                )

            payload = _read_body(event)
            video_result = _videos_table.get_item(Key={"videoId": video_id})
            video_record = video_result.get("Item")

            if not video_record:
                return _response(404, {"message": "Video not found."})

            if video_record.get("emailAddress", "").lower() != email_address:
                return _response(403, {"message": "You do not have access to update this video."})

            if "videoName" in payload:
                video_name = (payload.get("videoName") or "").strip()
                if not video_name:
                    return _response(400, {"message": "A video name is required."})

                if len(video_name) > 160:
                    return _response(400, {"message": "Video names must be 160 characters or fewer."})
                # Missing fields preserve existing metadata when a client only renames a video.
                accessibility = {}
                for field in ("captionsVtt", "captionsLanguage", "transcript", "audioDescriptionUrl"):
                    if field in payload and payload[field] is not None:
                        if not isinstance(payload[field], str):
                            return _response(400, {"message": "Accessibility details must be text."})
                        accessibility[field] = payload[field]
                validation_error = _validate_accessibility(accessibility)
                if validation_error:
                    return _response(400, {"message": validation_error})
                values = {":videoName": video_name}
                updates = ["videoName = :videoName"]
                for field, value in accessibility.items():
                    values[f":{field}"] = value
                    updates.append(f"{field} = :{field}")
                _videos_table.update_item(
                    Key={"videoId": video_id},
                    UpdateExpression="SET " + ", ".join(updates),
                    ExpressionAttributeValues=values,
                )

                updated_video = _videos_table.get_item(Key={"videoId": video_id}).get("Item", video_record)
                return _response(
                    200,
                    {
                        "success": True,
                        "uploadedVideo": _serialize_video(updated_video),
                    },
                )

            is_published = bool(payload.get("isPublished"))
            if is_published and not (user.get("pageHandle") or "").strip():
                return _response(400, {"message": "Create a page handle before publishing any video."})

            _videos_table.update_item(
                Key={"videoId": video_id},
                UpdateExpression="SET isPublished = :isPublished, datePublished = :datePublished",
                ExpressionAttributeValues={
                    ":isPublished": is_published,
                    ":datePublished": _utc_now_iso() if is_published else "",
                },
            )

            updated_video = _videos_table.get_item(Key={"videoId": video_id}).get("Item", video_record)
            return _response(
                200,
                {
                    "success": True,
                    "uploadedVideo": _serialize_video(updated_video),
                },
            )

        payload = _read_body(event)
        phone_number = payload.get("phoneNumber") or user["phoneNumber"]
        page_handle = _normalize_page_handle(payload.get("pageHandle") if "pageHandle" in payload else user.get("pageHandle", ""))
        marketing_email = payload.get("marketingEmailAddress") or user.get("marketingEmailAddress") or user["emailAddress"]
        marketing_phone = payload.get("marketingPhoneNumber") or user.get("marketingPhoneNumber") or phone_number
        current_page_handle = _normalize_page_handle(user.get("pageHandle", ""))

        if page_handle and not _is_valid_page_handle(page_handle):
            return _response(400, {"message": "Page handle must be 3-30 characters and use only lowercase letters, numbers, hyphens, or underscores."})

        if page_handle != current_page_handle:
            if page_handle:
                try:
                    _handles_table.put_item(
                        Item={
                            "userHandle": page_handle,
                            "emailAddress": email_address,
                        },
                        ConditionExpression="attribute_not_exists(userHandle) OR emailAddress = :emailAddress",
                        ExpressionAttributeValues={
                            ":emailAddress": email_address,
                        },
                    )
                except ClientError as err:
                    if err.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                        return _response(400, {"message": "This handle already exists. Please pick something else."})
                    raise

            if current_page_handle:
                _handles_table.delete_item(Key={"userHandle": current_page_handle})

        _table.update_item(
            Key={"emailAddress": email_address},
            UpdateExpression=(
                "SET #name = :name, phoneNumber = :phoneNumber, pageHandle = :pageHandle, "
                "marketingEmailAddress = :marketingEmailAddress, marketingPhoneNumber = :marketingPhoneNumber"
            ),
            ExpressionAttributeNames={"#name": "name"},
            ExpressionAttributeValues={
                ":name": payload.get("name") or user["name"],
                ":phoneNumber": phone_number,
                ":pageHandle": page_handle,
                ":marketingEmailAddress": marketing_email,
                ":marketingPhoneNumber": marketing_phone,
            },
        )

        updated_user = _table.get_item(Key={"emailAddress": email_address}).get("Item", user)
        return _response(
            200,
            {
                "success": True,
                "userInformation": _build_user_information(updated_user),
            },
        )

    if method.upper() == "DELETE":
        if not video_id:
            return _response(400, {"message": "A video id is required."})

        video_result = _videos_table.get_item(Key={"videoId": video_id})
        video_record = video_result.get("Item")

        if not video_record:
            return _response(404, {"message": "Video not found."})

        if video_record.get("emailAddress", "").lower() != email_address:
            return _response(403, {"message": "You do not have access to delete this video."})

        object_key = video_record.get("objectKey")
        thumbnail_object_key = video_record.get("thumbnailObjectKey")
        bucket_name = video_record.get("bucketName") or BUCKET_NAME
        thumbnail_bucket_name = video_record.get("thumbnailBucketName") or THUMBNAIL_BUCKET_NAME

        if object_key:
            _s3.delete_object(Bucket=bucket_name, Key=object_key)

        if thumbnail_object_key:
            _s3.delete_object(Bucket=thumbnail_bucket_name, Key=thumbnail_object_key)

        _videos_table.delete_item(Key={"videoId": video_id})

        return _response(
            200,
            {
                "success": True,
                "videoId": video_id,
            },
        )

    signed_url = _s3.generate_presigned_url(
        "get_object",
        Params={"Bucket": BUCKET_NAME, "Key": VIDEO_KEY},
        ExpiresIn=3600,
    )

    uploaded_videos_response = _videos_table.scan(
        FilterExpression="emailAddress = :emailAddress",
        ExpressionAttributeValues={":emailAddress": email_address},
    )
    uploaded_videos = sorted(
        [_serialize_video(item) for item in uploaded_videos_response.get("Items", [])],
        key=lambda item: item.get("dateUploaded", ""),
        reverse=True,
    )

    return _response(
        200,
        {
            "title": "67Cast Dashboard",
            "welcomeMessage": f"Welcome back, {user['name']}.",
            "description": "This dashboard allows you to upload videos, customize your video access gateways, review and download lead information and monitor revenue.",
            "userInformation": _build_user_information(user),
            "video": {
                "title": "Featured seminar session",
                "description": "Stream or download the seminar video using the presigned Amazon S3 link below.",
                "downloadUrl": signed_url,
            },
            "uploadedVideos": uploaded_videos,
        },
    )
