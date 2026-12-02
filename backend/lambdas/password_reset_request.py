import hashlib
import hmac
import json
import os
import secrets
from datetime import datetime, timezone
from decimal import Decimal
from urllib.parse import urlencode

import boto3


TABLE_NAME = os.environ.get("CAST_USERS_TABLE", "cast-users")
SES_SOURCE_EMAIL = os.environ.get("SES_SOURCE_EMAIL", "noreply@67cast.com")
PASSWORD_RESET_BASE_URL = os.environ.get("PASSWORD_RESET_BASE_URL", "http://localhost:5173/reset-password")
PASSWORD_ITERATIONS = 100_000

_table = boto3.resource("dynamodb").Table(TABLE_NAME)
_ses = boto3.client("ses")


def _response(status_code: int, body: dict) -> dict:
    return {
        "statusCode": status_code,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(body),
    }


def _read_body(event: dict) -> dict:
    body = event.get("body") or "{}"
    return json.loads(body)


def _hash_value(value: str, salt: str | None = None) -> tuple[str, str]:
    value_salt = salt or secrets.token_hex(16)
    value_hash = hashlib.pbkdf2_hmac(
        "sha256",
        value.encode("utf-8"),
        value_salt.encode("utf-8"),
        PASSWORD_ITERATIONS,
    ).hex()
    return value_salt, value_hash


def _build_reset_link(email_address: str, token: str) -> str:
    return f"{PASSWORD_RESET_BASE_URL}?{urlencode({'email': email_address, 'token': token})}"


def lambda_handler(event, context):
    payload = _read_body(event)
    email_address = (payload.get("emailAddress") or "").lower()
    if not email_address:
        return _response(400, {"success": False, "errorMessage": "Email address is required."})

    result = _table.get_item(Key={"emailAddress": email_address})
    user = result.get("Item")

    if user:
        reset_token = secrets.token_urlsafe(24)
        token_salt, token_hash = _hash_value(reset_token)
        reset_link = _build_reset_link(email_address, reset_token)

        _table.update_item(
            Key={"emailAddress": email_address},
            UpdateExpression="SET passwordResetTokenSalt = :salt, passwordResetTokenHash = :hash, passwordResetExpiresAt = :expiresAt",
            ExpressionAttributeValues={
                ":salt": token_salt,
                ":hash": token_hash,
                ":expiresAt": Decimal(str(datetime.now(timezone.utc).timestamp() + (60 * 60))),
            },
        )

        _ses.send_email(
            Source=SES_SOURCE_EMAIL,
            Destination={"ToAddresses": [email_address]},
            Message={
                "Subject": {"Data": "Reset your 67cast password"},
                "Body": {
                    "Text": {
                        "Data": (
                            "We received a request to reset your 67cast password.\n\n"
                            f"Use this link to reset it:\n{reset_link}\n\n"
                            "If you did not request this, you can safely ignore this email."
                        )
                    }
                },
            },
        )

    return _response(
        200,
        {
            "success": True,
            "message": "A reset email has been sent."
        },
    )
