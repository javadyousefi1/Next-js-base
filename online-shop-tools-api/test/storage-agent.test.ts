import * as assert from "node:assert/strict";
import { createServer, Server } from "node:http";
import { AddressInfo } from "node:net";
import { buffer } from "node:stream/consumers";
import { after, before, describe, it } from "node:test";

import * as Minio from "minio";

import { storageAgent } from "../src/services/storage/storage-agent";

const TIMEOUT_MS = 500;
const BUCKET = "test-bucket";

describe("MinIO transport timeout", () => {
  let server: Server;
  let mode: "hang" | "stall" | "ok" = "ok";

  before(async () => {
    server = createServer((_request, response) => {
      if (mode === "hang") return;
      if (mode === "stall") {
        response.writeHead(200, { "content-length": "100000" });
        response.write(Buffer.alloc(100));
        return;
      }
      response.writeHead(200);
      response.end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  });

  after(() => {
    server.closeAllConnections();
    server.close();
  });

  const client = () =>
    new Minio.Client({
      endPoint: "127.0.0.1",
      port: (server.address() as AddressInfo).port,
      useSSL: false,
      accessKey: "test",
      secretKey: "test",
      region: "us-east-1",
      transportAgent: storageAgent(false, TIMEOUT_MS),
    });

  it("fails a request the server never answers", async () => {
    mode = "hang";
    await assert.rejects(client().bucketExists(BUCKET), { code: "ECONNRESET" });
  });

  it("fails a download that stalls halfway", async () => {
    mode = "stall";
    await assert.rejects(async () => buffer(await client().getObject(BUCKET, "key")));
  });

  it("keeps the timeout on a reused connection", async () => {
    const shared = client();
    mode = "ok";
    assert.equal(await shared.bucketExists(BUCKET), true);
    mode = "hang";
    await assert.rejects(shared.bucketExists(BUCKET), { code: "ECONNRESET" });
  });
});
