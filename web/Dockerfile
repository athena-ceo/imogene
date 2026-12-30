# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
# Built from the top of the repository: the screens read the gene catalogue in genome/.
FROM node:24-alpine AS build
WORKDIR /imogene/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY genome/imogene_genome /imogene/genome/imogene_genome
COPY web .
RUN npm run check && npx vite build && sed -i "s/ADDRESS/$(cat address)/" nginx.conf

FROM nginx:1-alpine
COPY --from=build /imogene/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /imogene/web/dist /usr/share/nginx/html
