# For hosts that run containers (Railway, Fly.io, a VPS). No npm dependencies.
FROM node:22-alpine
WORKDIR /app
COPY . .
ENV NODE_ENV=production TRUST_PROXY=1 QC_DB=/data/quayclash.json
# mount a persistent volume at /data so accounts and saves survive restarts
VOLUME ["/data"]
EXPOSE 8787
CMD ["node", "server.js"]
