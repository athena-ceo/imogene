# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
# The short address leads to the one Imogene lives at, so that a garden, a sign-in and a link are the same from both.
# A site of its own for the host's nginx; certbot adds https to it. The README says how to put it there.
server {
    listen 80;
    listen [::]:80;
    server_name imogene.athenadecisions.com;
    location / {
        return 302 https://apps.athenadecisions.com/imogene$request_uri;
    }
}
