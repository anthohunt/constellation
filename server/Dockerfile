FROM node:22-alpine
WORKDIR /app
COPY server.js .
COPY lib ./lib
COPY public ./public
ENV DATAROOT=/data PUB=/app/public PORT=8080
EXPOSE 8080
CMD ["node", "server.js"]
