import json


def _response(status_code: int, body: dict) -> dict:
    return {
        "statusCode": status_code,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(body),
    }


def lambda_handler(event, context):
    route = (event.get("rawPath") or event.get("path") or "").rstrip("/")

    if route.endswith("/content/home"):
        return _response(
            200,
            {
                "title": "Virginia Seminar Hosting",
                "heroText": "Plan seminars that connect communities, presenters, and practical learning.",
                "overview": "This payload is intended to come from your AWS-hosted content service and database.",
                "highlights": [
                    "Backend-driven page content",
                    "Presenter registration and member login",
                    "Protected video delivery from Amazon S3",
                ],
            },
        )

    if route.endswith("/content/registration"):
        return _response(
            200,
            {
                "title": "Video creator signup",
                "description": "Create your account to post videos, manage your uploads, and access your creator dashboard.",
                "verificationMessage": "We will send a six-digit verification code by email or text before your account can sign in.",
            },
        )

    if route.endswith("/content/login"):
        return _response(
            200,
            {
                "title": "Member login",
                "description": "Sign in with the email and password saved during registration.",
            },
        )

    return _response(404, {"message": "Content route not found."})
