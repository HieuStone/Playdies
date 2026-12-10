FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DB_FILE=/data/data.db TRUST_PROXY=1 COOKIE_SECURE=1
COPY package.json ./
COPY server ./server
COPY public ./public
# Chạy bằng root: ổ đĩa bền của Render/Fly mount với quyền root, user thường sẽ không ghi được data.db
RUN mkdir -p /data
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/server.js"]
