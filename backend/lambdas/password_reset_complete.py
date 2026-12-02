import hashlib
import hmac
import json
import os
import secrets
from datetime import datetime, timezone

import boto3


TABLE_NAME = os.environ.get("CAST_USERS_TABLE", "cast-users")
PASSWORD_ITERATIONS = 100_000

_table = boto3.resource("dynamodb").Table(TABLE_NAME)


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


def lambda_handler(event, context):
    payload = _read_body(event)
    email_address = (payload.get("emailAddress") or "").lower()
    reset_token = payload.get("resetToken") or ""
    password = payload.get("password") or ""

    if not email_address or not reset_token or not password:
        return _response(400, {"success": False, "errorMessage": "Email, reset token, and password are required."})

    result = _table.get_item(Key={"emailAddress": email_address})
    user = result.get("Item")
    if not user:
        return _response(404, {"success": False, "errorMessage": "We could not find that account."})

    expires_at = float(user.get("passwordResetExpiresAt", 0))
    if datetime.now(timezone.utc).timestamp() > expires_at:
        return _response(400, {"success": False, "errorMessage": "This reset link has expired. Please request a new one."})

    token_salt = user.get("passwordResetTokenSalt")
    token_hash = user.get("passwordResetTokenHash")
    if not token_salt or not token_hash:
        return _response(400, {"success": False, "errorMessage": "This reset link is invalid. Please request a new one."})

    _, candidate_hash = _hash_value(reset_token, token_salt)
    if not hmac.compare_digest(candidate_hash, token_hash):
        return _response(400, {"success": False, "errorMessage": "This reset link is invalid. Please request a new one."})

    password_salt, password_hash = _hash_value(password)
    _table.update_item(
        Key={"emailAddress": email_address},
        UpdateExpression=(
            "SET passwordSalt = :passwordSalt, passwordHash = :passwordHash "
            "REMOVE passwordResetTokenSalt, passwordResetTokenHash, passwordResetExpiresAt"
        ),
        ExpressionAttributeValues={
            ":passwordSalt": password_salt,
            ":passwordHash": password_hash,
        },
    )

    return _response(
        200,
        {
            "success": True,
            "message": "Success"
        },
    )
