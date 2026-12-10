# Static build served by nginx. /api is proxied to the backend (BACKEND_URL).
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# APP_MODE: "site" = public website (www), "app" = login portal + application (app), "all" = both on one domain
ARG APP_MODE=all
ARG VITE_APP_URL=""
ARG VITE_SITE_URL=""
ARG VITE_GOOGLE_MAPS_API_KEY=""
ENV VITE_APP_URL=$VITE_APP_URL VITE_SITE_URL=$VITE_SITE_URL VITE_GOOGLE_MAPS_API_KEY=$VITE_GOOGLE_MAPS_API_KEY
RUN npx tsc -b && npx vite build --mode $APP_MODE && mkdir -p /out && cp -r $( [ "$APP_MODE" = all ] && echo dist || echo dist-$APP_MODE )/. /out/

FROM nginx:1.27-alpine
ENV BACKEND_URL=http://backend:8080
ENV PORT=8080
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /out /usr/share/nginx/html
EXPOSE 8080
