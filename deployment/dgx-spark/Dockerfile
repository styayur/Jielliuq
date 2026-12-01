FROM node:24-bookworm-slim
WORKDIR /app
COPY .runtime/agent/ ./
RUN npm ci --omit=dev --no-fund --no-audit
COPY service.mjs .
USER node
CMD ["node","service.mjs"]
