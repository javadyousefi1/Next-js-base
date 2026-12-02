import { Injectable, Logger, OnModuleInit, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as Minio from "minio";

import { minioConfig } from "../../config/minio.config";
import { storageAgent } from "./storage-agent";

export interface StorageObject {
  key: string;
  buffer: Buffer;
  type: string;
}

/** Lifetime of a signed image URL. */
const SIGNED_URL_SECONDS = 300;

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private client: Minio.Client;
  private presigner: Minio.Client;
  private bucket: string;
  private initialization?: Promise<void>;
  private healthProbe?: Promise<boolean>;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    try {
      await this.ensureReady();
    } catch {
      this.logger.warn("MinIO is unavailable. Storage will retry on the next request.");
    }
  }

  async upload(key: string, buffer: Buffer, mimeType: string): Promise<void> {
    await this.ensureReady();
    await this.client.putObject(this.bucket, key, buffer, buffer.length, {
      "Content-Type": mimeType,
    });
  }

  /**
   * Uploads every object or none: after a failure it tries to delete what this call
   * wrote, then rethrows. Call it before the database save that references the keys.
   */
  async uploadAll(objects: StorageObject[]): Promise<void> {
    const attempted: string[] = [];
    try {
      for (const { key, buffer, type } of objects) {
        attempted.push(key);
        await this.upload(key, buffer, type);
      }
    } catch (error) {
      const cleanup = await Promise.allSettled(attempted.map((key) => this.delete(key)));
      if (cleanup.some((result) => result.status === "rejected")) {
        this.logger.warn(`Could not clean up after a failed upload: ${attempted.join(", ")}`);
      }
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    await this.ensureReady();
    await this.client.removeObject(this.bucket, key);
  }

  async download(key: string) {
    await this.ensureReady();
    const stat = await this.client.statObject(this.bucket, key);
    const stream = await this.client.getObject(this.bucket, key);
    return {
      stream,
      size: stat.size,
      type: stat.metaData?.["content-type"] ?? "application/octet-stream",
    };
  }

  /** True when the object exists, false when storage says it does not; throws on an outage. */
  async exists(key: string): Promise<boolean> {
    await this.ensureReady();
    try {
      await this.client.statObject(this.bucket, key);
      return true;
    } catch (error) {
      if (isMissingObject(error)) return false;
      throw error;
    }
  }

  /** Downloads a whole object into memory. */
  async downloadBuffer(key: string): Promise<Buffer> {
    const { stream } = await this.download(key);
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks);
  }

  async signedImageUrl(key: string): Promise<string> {
    await this.ensureReady();
    return this.presigner.presignedGetObject(this.bucket, key, SIGNED_URL_SECONDS, {
      "response-cache-control": "private, no-store",
    });
  }

  async ping(): Promise<boolean> {
    this.healthProbe ??= this.ensureReady()
      .then(() => this.client.bucketExists(this.bucket))
      .catch(() => false)
      .finally(() => {
        this.healthProbe = undefined;
      });

    let timeout: ReturnType<typeof setTimeout>;
    try {
      return await Promise.race([
        this.healthProbe,
        new Promise<boolean>((resolve) => {
          timeout = setTimeout(() => resolve(false), 2000);
        }),
      ]);
    } finally {
      clearTimeout(timeout);
    }
  }

  private ensureReady(): Promise<void> {
    this.initialization ??= this.ensureBucket().catch(() => {
      this.initialization = undefined;
      throw new ServiceUnavailableException("Storage service is not available");
    });
    return this.initialization;
  }

  private async ensureBucket(): Promise<void> {
    const {
      endpoint,
      port,
      useSSL,
      accessKey,
      secretKey,
      bucket,
      region,
      publicEndpoint,
      publicPort,
      publicUseSSL,
      timeoutMs,
    } = this.config.getOrThrow<ReturnType<typeof minioConfig>>("minio");
    if (!accessKey || !secretKey) throw new Error("MinIO credentials are required");
    this.client = new Minio.Client({
      endPoint: endpoint,
      port,
      useSSL,
      accessKey,
      secretKey,
      region,
      transportAgent: storageAgent(useSSL, timeoutMs),
    });
    this.presigner = publicEndpoint
      ? new Minio.Client({
          endPoint: publicEndpoint,
          port: publicPort,
          useSSL: publicUseSSL,
          accessKey,
          secretKey,
          region,
        })
      : this.client;
    this.bucket = bucket;
    if (await this.client.bucketExists(bucket)) return;
    try {
      await this.client.makeBucket(bucket, region);
    } catch (error) {
      // Another API instance may have created the bucket after the existence check.
      if (!(await this.client.bucketExists(bucket))) throw error;
    }
  }
}

/** True when storage answered that the object does not exist (not an outage). */
export function isMissingObject(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return code === "NoSuchKey" || code === "NotFound";
}
