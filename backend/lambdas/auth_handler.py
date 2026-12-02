import json
import os
import hashlib
import hmac
import secrets
from datetime import datetime, timezone
from decimal import Decimal

import boto3


TABLE_NAME = os.environ.get("CAST_USERS_TABLE", "cast-users")
PASSWORD_ITERATIONS = 100_000
VERIFICATION_CHANNEL = os.environ.get("VERIFICATION_CHANNEL", "EMAIL").upper()
SES_SOURCE_EMAIL = os.environ.get("SES_SOURCE_EMAIL", "noreply@67cast.com")
_table = boto3.resource("dynamodb").Table(TABLE_NAME)
_sns = boto3.client("sns")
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


def _hash_password(password: str, salt: str | None = None) -> tuple[str, str]:
    password_salt = salt or secrets.token_hex(16)
    password_hash = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        password_salt.encode("utf-8"),
        PASSWORD_ITERATIONS,
    ).hex()
    return password_salt, password_hash


def _generate_verification_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def _verify_password(password: str, user: dict) -> bool:
    password_salt = user.get("passwordSalt")
    password_hash = user.get("passwordHash")

    if password_salt and password_hash:
        _, candidate_hash = _hash_password(password, password_salt)
        return hmac.compare_digest(candidate_hash, password_hash)

    return hmac.compare_digest(user.get("password", ""), password)


def _mask_destination(channel: str, email_address: str, phone_number: str) -> str:
    if channel == "SMS":
        suffix = phone_number[-4:] if len(phone_number) >= 4 else phone_number
        return f"***-***-{suffix}"

    local_part, _, domain = email_address.partition("@")
    prefix = local_part[:2] if len(local_part) > 2 else local_part[:1]
    return f"{prefix}***@{domain}"


def _send_verification_code(channel: str, email_address: str, phone_number: str, code: str) -> None:
    message = f"Your 67cast creator verification code is {code}. It expires in 15 minutes."

    if channel == "SMS":
        _sns.publish(PhoneNumber=phone_number, Message=message)
        return

    if not SES_SOURCE_EMAIL:
        raise ValueError("SES_SOURCE_EMAIL must be configured for cast email verification.")

    _ses.send_email(
        Source=SES_SOURCE_EMAIL,
        Destination={"ToAddresses": [email_address]},
        Message={
            "Subject": {"Data": "Verify your 67cast creator account"},
            "Body": {"Text": {"Data": message}},
        },
    )


def register_user(payload: dict) -> dict:
    password_salt, password_hash = _hash_password(payload["password"])
    verification_code = _generate_verification_code()
    verification_salt, verification_hash = _hash_password(verification_code)
    email_address = payload["emailAddress"].lower()
    phone_number = payload["phoneNumber"]

    _send_verification_code(VERIFICATION_CHANNEL, email_address, phone_number, verification_code)

    item = {
        "emailAddress": email_address,
        "name": payload["name"],
        "phoneNumber": phone_number,
        "pageHandle": "",
        "marketingEmailAddress": email_address,
        "marketingPhoneNumber": phone_number,
        "passwordSalt": password_salt,
        "passwordHash": password_hash,
        "isVerified": False,
        "verificationChannel": VERIFICATION_CHANNEL,
        "verificationCodeSalt": verification_salt,
        "verificationCodeHash": verification_hash,
        "verificationExpiresAt": Decimal(str(datetime.now(timezone.utc).timestamp() + (15 * 60))),
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    _table.put_item(Item=item)
    return _response(
        200,
        {
            "success": True,
            "requiresVerification": True,
            "verificationChannel": VERIFICATION_CHANNEL.lower(),
            "maskedDestination": _mask_destination(VERIFICATION_CHANNEL, email_address, phone_number),
        },
    )


def verify_user(payload: dict) -> dict:
    result = _table.get_item(Key={"emailAddress": payload["emailAddress"].lower()})
    user = result.get("Item")
    if not user:
        return _response(404, {"success": False, "errorMessage": "We could not find that account."})

    if user.get("isVerified"):
        return _response(200, {"success": True})

    expires_at = float(user.get("verificationExpiresAt", 0))
    if datetime.now(timezone.utc).timestamp() > expires_at:
        return _response(400, {"success": False, "errorMessage": "Your verification code has expired. Please sign up again."})

    verification_salt = user.get("verificationCodeSalt")
    verification_hash = user.get("verificationCodeHash")
    _, candidate_hash = _hash_password(payload["verificationCode"], verification_salt)

    if not hmac.compare_digest(candidate_hash, verification_hash):
        return _response(400, {"success": False, "errorMessage": "That verification code is invalid."})

    _table.update_item(
        Key={"emailAddress": user["emailAddress"]},
        UpdateExpression="SET isVerified = :verified REMOVE verificationCodeSalt, verificationCodeHash, verificationExpiresAt",
        ExpressionAttributeValues={":verified": True},
    )
    return _response(200, {"success": True})


def login_user(payload: dict) -> dict:
    result = _table.get_item(Key={"emailAddress": payload["emailAddress"].lower()})
    user = result.get("Item")

    if not user or not _verify_password(payload["password"], user):
        return _response(401, {"success": False, "errorMessage": "Invalid email or password."})

    if not user.get("isVerified", False):
        return _response(403, {"success": False, "errorMessage": "Please verify your account before logging in."})

    return _response(
        200,
        {
            "success": True,
            "session": {
                "emailAddress": user["emailAddress"],
                "name": user["name"],
            },
        },
    )


def lambda_handler(event, context):
    route = (event.get("rawPath") or event.get("path") or "").rstrip("/")
    payload = _read_body(event)

    if route.endswith("/auth/register"):
        return register_user(payload)

    if route.endswith("/auth/login"):
        return login_user(payload)

    if route.endswith("/auth/verify"):
        return verify_user(payload)

    return _response(404, {"success": False, "errorMessage": "Auth route not found."})
