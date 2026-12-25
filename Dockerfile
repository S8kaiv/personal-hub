# syntax=docker/dockerfile:1

# 1. Build frontend assets with Node 22 + Vite
FROM node:22-alpine AS assets

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY vite.config.js tsconfig.json ./
COPY resources ./resources
COPY public ./public

ARG VITE_APP_NAME=Pancake
ENV VITE_APP_NAME=${VITE_APP_NAME}

RUN npm run build

# 2. Production PHP 8.4 + FrankenPHP runtime
FROM dunglas/frankenphp:1-php8.4 AS runtime

WORKDIR /app

# Install CA certificates (required for TiDB Cloud TLS) and PHP extensions (TiDB/MySQL, PostgreSQL, OPcache, intl, zip, bcmath)
RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates && \
    update-ca-certificates && \
    rm -rf /var/lib/apt/lists/* && \
    install-php-extensions \
    pdo_mysql \
    pdo_pgsql \
    pgsql \
    opcache \
    bcmath \
    intl \
    zip

# Enable production php.ini + OPcache tuning
RUN cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" && \
    { \
        echo "opcache.enable=1"; \
        echo "opcache.memory_consumption=128"; \
        echo "opcache.interned_strings_buffer=16"; \
        echo "opcache.max_accelerated_files=10000"; \
        echo "opcache.validate_timestamps=0"; \
    } > "$PHP_INI_DIR/conf.d/opcache-production.ini"

# Install Composer from official image
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Install PHP dependencies first for better layer caching
COPY composer.json composer.lock ./
RUN composer install \
    --no-dev \
    --prefer-dist \
    --no-interaction \
    --no-progress \
    --optimize-autoloader \
    --no-scripts

# Copy application source and compiled Vite assets
COPY . .
COPY --from=assets /app/public/build ./public/build

# Remove any accidental Vite hot file, finish autoload & package discovery, set permissions
RUN rm -f /app/public/hot && \
    composer dump-autoload --optimize --no-dev && \
    php artisan package:discover --ansi && \
    mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache && \
    chmod -R 775 storage bootstrap/cache

COPY docker/Caddyfile /etc/caddy/Caddyfile
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    PORT=8080

EXPOSE 8080

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
