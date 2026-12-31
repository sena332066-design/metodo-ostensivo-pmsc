#!/usr/bin/env bash
set -euo pipefail
umask 077
dir="${1:?temporary directory required}"
mkdir -p "$dir"
# Disposable trust anchor; never installed in system trust and never archived.
openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 1 -subj '/CN=PN Disposable Test CA' -addext 'basicConstraints=critical,CA:TRUE' -addext 'keyUsage=critical,keyCertSign,cRLSign' -keyout "$dir/ca.key" -out "$dir/ca.crt" >/dev/null 2>&1
openssl req -new -newkey rsa:2048 -nodes -subj '/CN=localhost' -keyout "$dir/server.key" -out "$dir/server.csr" >/dev/null 2>&1
printf 'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:localhost,IP:127.0.0.1\n' > "$dir/ext.cnf"
openssl x509 -req -in "$dir/server.csr" -CA "$dir/ca.crt" -CAkey "$dir/ca.key" -CAcreateserial -days 1 -sha256 -extfile "$dir/ext.cnf" -out "$dir/server.crt" >/dev/null 2>&1
openssl verify -CAfile "$dir/ca.crt" "$dir/server.crt"
