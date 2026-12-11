# Install dependencies and build the application
FROM node:24-alpine AS builder
WORKDIR /app
ARG VITE_APP_VERSION=development
ENV VITE_APP_VERSION=${VITE_APP_VERSION}
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && rm -rf dist/cyclonedx

# Serve with nginx as a non-root user (uid 101)
FROM nginx/nginx-unprivileged:alpine AS production
# The template entrypoint only substitutes variables that are set, so every
# variable in nginx.conf needs a default here.
ENV NGINX_SERVER_PORT=8081 \
    NGINX_BACKEND_URL=https://host.docker.internal:8080/ \
    NGINX_CERT_FILE=/app/certs/server.crt \
    NGINX_CERT_KEY_FILE=/app/certs/server.key \
    NGINX_PROXY_SSL_VERIFY=off \
    NGINX_HSTS=""
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 8081
CMD ["nginx", "-g", "daemon off;"]
