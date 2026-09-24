# Stage 1: build the static site with Node.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: serve it with nginx, which also forwards /api/ to the API.
FROM nginx:1.29-alpine
# Files in /etc/nginx/templates have ${VARIABLES} filled in from the environment at startup.
ENV API_URL=http://api:8000
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
