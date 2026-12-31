# The game as a static site: only what a browser loads, served by nginx.
FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html LICENSE LICENSE-CC-BY-NC-SA-4.0.txt NOTICE.md /usr/share/nginx/html/
COPY src /usr/share/nginx/html/src
COPY assets /usr/share/nginx/html/assets
# Which commit this is, so a deploy can check that it is the one being served.
ARG REVISION=unknown
USER root
RUN echo "$REVISION" > /usr/share/nginx/html/version.txt
USER 101
