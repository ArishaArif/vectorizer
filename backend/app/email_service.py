"""Email delivery for account verification."""

import smtplib
import ssl
from email.message import EmailMessage
from urllib.parse import urlencode

from .config import settings


def send_verification_email(email: str, name: str, token: str) -> None:
    """Send an account verification link by email."""

    if not all(
        [
            settings.smtp_host,
            settings.smtp_username,
            settings.smtp_password,
            settings.smtp_from_email,
        ]
    ):
        raise RuntimeError(
            "Email service is not configured. "
            "Please configure the SMTP environment variables."
        )

    query = urlencode({"token": token})
    verification_url = (
        f"{settings.frontend_url.rstrip('/')}/verify-email?{query}"
    )

    message = EmailMessage()
    message["Subject"] = "Verify your Vector AI account"
    message["From"] = settings.smtp_from_email
    message["To"] = email

    message.set_content(
        f"""Hello {name},

Thank you for registering with Vector AI.

Please verify your email address by opening this link:

{verification_url}

This link expires in {settings.verification_token_expire_minutes} minutes.

If you did not create this account, you can ignore this email.

Vector AI Team
"""
    )

    context = ssl.create_default_context()

    with smtplib.SMTP(
        settings.smtp_host,
        settings.smtp_port,
        timeout=20,
    ) as server:
        if settings.smtp_use_tls:
            server.starttls(context=context)

        server.login(
            settings.smtp_username,
            settings.smtp_password.get_secret_value(),
        )

        server.send_message(message)