# Construit depuis la racine du dépôt (voir docker-compose.example.yml) : le site
# reprend three.js et la carte d'exemple là où ils vivent, sans copie dans server/.
FROM node:22-alpine
WORKDIR /app
COPY server/server.js .
COPY server/lib ./lib
COPY server/public ./public
COPY viewer/vendor ./vendor
COPY examples/demo-run/constellation/constellation-data.json ./demo/constellation-data.json
ENV DATAROOT=/data PUB=/app/public VENDOR=/app/vendor DEMO_DATA=/app/demo/constellation-data.json PORT=8080
EXPOSE 8080
CMD ["node", "server.js"]
