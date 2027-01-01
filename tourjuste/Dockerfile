FROM node:24-slim
ENV NODE_ENV=production DB_PATH=/data/tourjuste.db SAUVEGARDES=/data/sauvegardes
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && mkdir /data && chown node:node /data
COPY server server
COPY public public
COPY scripts scripts
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK CMD node -e "fetch('http://localhost:'+(process.env.PORT||3000)+'/sante').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node","--disable-warning=ExperimentalWarning","server/index.js"]
