import os
import re
from django.core.exceptions import ImproperlyConfigured
from .settings import *

DEBUG = False
DEMO = False
SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
domain = os.environ["DOMAIN"]
if not re.fullmatch(r"[a-z0-9.-]+", domain) or len(SECRET_KEY) < 50 or len(set(SECRET_KEY)) < 10:
    raise ImproperlyConfigured("Check DOMAIN and DJANGO_SECRET_KEY")
ALLOWED_HOSTS = [domain]
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 3600
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = True
SESSION_COOKIE_NAME = "__Host-lotos"
SECURE_REFERRER_POLICY = "same-origin"
DATABASES = {"default": {
    "ENGINE": "django.db.backends.postgresql",
    "NAME": "lotos", "USER": "lotos", "HOST": "db",
    "PASSWORD": os.environ["POSTGRES_PASSWORD"],
    "CONN_MAX_AGE": 60, "CONN_HEALTH_CHECKS": True,
}}
