# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
# The public address of Imogene: a site of its own for the host's nginx. The README says how to put it there; certbot
# then adds https to the installed copy, so never copy this over it again: ./imogene.sh nginx prod renews what is
# between the markers, and nothing else.
server {
    listen 80;
    listen [::]:80;
    server_name imogene.athenadecisions.com;
    # BEGIN imogene
    location / {
        proxy_pass http://127.0.0.1:3070;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Real-IP $remote_addr;
        client_max_body_size 32m;
    }
    # END imogene
}
