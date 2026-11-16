FROM nginx:1.27-alpine
COPY apps/developer-portal/ /usr/share/nginx/html/
COPY contracts/protobuf/ /usr/share/nginx/html/contracts/protobuf/
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
