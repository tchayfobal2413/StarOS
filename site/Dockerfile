# StarOS website: static files served by nginx, as a non-root user, on port 8080.
FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html style.css icon.svg /usr/share/nginx/html/
COPY en /usr/share/nginx/html/en
COPY img /usr/share/nginx/html/img
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/health || exit 1
