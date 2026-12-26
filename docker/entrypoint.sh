#!/usr/bin/env sh
set -eu

rm -f /app/public/hot

php artisan config:cache
php artisan route:cache
php artisan view:cache

php artisan migrate --force

# Lightweight scheduler loop (~1MB idle); keep stderr visible in Railway Deploy Logs.
# shortcut: single-container scheduler pauses if Railway App Sleeping scales replicas to 0; switch to a Railway Cron service if you enable sleep mode.
(
    while true; do
        sleep 60
        php artisan schedule:run --no-interaction >/dev/null || true
    done
) &

exec frankenphp run --config /etc/caddy/Caddyfile --adapter caddyfile
