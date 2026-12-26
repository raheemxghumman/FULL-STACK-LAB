#!/bin/sh
# Starts nginx. First it writes /tmp/upstream.conf, which says where /api goes:
#   - Docker Compose: the backend container, http://backend:3000 (the default)
#   - a cloud: the backend's own address, given as BACKEND_URL (e.g. https://api.example.com)
set -eu

backend="${BACKEND_URL:-http://backend:3000}"

# nginx looks the address up itself, so it needs the DNS server of this container.
nameserver=$(awk '/^nameserver/ { print $2; exit }' /etc/resolv.conf)
case "$nameserver" in *:*) nameserver="[$nameserver]" ;; esac

# A backend on the internet must get its own name as Host; inside Compose the visitor's Host is kept.
case "$backend" in
  https://*) host="${backend#https://}"; host_header="${host%%/*}" ;;
  *) host_header='$http_host' ;;
esac

cat > /tmp/upstream.conf <<CONF
resolver $nameserver valid=10s;
set \$backend $backend;
set \$backend_host $host_header;
CONF

echo "nginx: /api goes to $backend"
exec nginx -g 'daemon off;'
