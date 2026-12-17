FROM node:24-alpine AS ui
WORKDIR /build
RUN npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY src src
COPY static/logo.svg static/
RUN pnpm run build

FROM nginx:stable-alpine AS proxy
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=ui /build/static/ /srv/static/

FROM python:3.13-slim AS backend
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 DJANGO_SETTINGS_MODULE=office.production
COPY requirements*.txt ./
RUN python -m pip install --no-cache-dir --upgrade "pip>=26.2" && python -m pip install --no-cache-dir -r requirements-release.txt && python -m pip check
COPY manage.py .
COPY office office
COPY desk desk
RUN mkdir static
USER 10001:10001
CMD ["gunicorn","office.wsgi:application","--bind","0.0.0.0:8000","--no-control-socket","--workers","2","--timeout","30","--worker-tmp-dir","/dev/shm","--forwarded-allow-ips","*"]
