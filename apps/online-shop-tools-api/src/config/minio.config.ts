import { wholeNumber } from "./env";

export function minioConfig() {
  return {
    timeoutMs: wholeNumber("MINIO_TIMEOUT_MS", 30_000, 1000),
    endpoint: process.env.MINIO_ENDPOINT || "127.0.0.1",
    port: Number(process.env.MINIO_PORT || 9000),
    useSSL: process.env.MINIO_USE_SSL === "true",
    accessKey: process.env.MINIO_ACCESS_KEY,
    secretKey: process.env.MINIO_SECRET_KEY,
    bucket: process.env.MINIO_BUCKET || "shop-tools-models",
    publicEndpoint: process.env.MINIO_PUBLIC_ENDPOINT,
    publicPort: process.env.MINIO_PUBLIC_PORT ? Number(process.env.MINIO_PUBLIC_PORT) : undefined,
    publicUseSSL: process.env.MINIO_PUBLIC_USE_SSL === "true",
    region: process.env.MINIO_REGION || "us-east-1",
  };
}
