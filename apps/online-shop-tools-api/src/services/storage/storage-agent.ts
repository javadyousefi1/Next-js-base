import * as http from "node:http";
import * as https from "node:https";
import { Socket } from "node:net";

/**
 * HTTP agent for MinIO that destroys a connection after `idleTimeoutMs` without
 * traffic. The MinIO client sets no timeout, so a hung server would otherwise
 * stall a request, and the worker slot running it, forever. Destroying the socket
 * fails the request or the download stream with ECONNRESET.
 */
export function storageAgent(useSSL: boolean, idleTimeoutMs: number): http.Agent {
  // `timeout` makes Node keep the idle timeout on pooled sockets when they are reused.
  const options = { keepAlive: true, timeout: idleTimeoutMs };
  const agent = useSSL ? new https.Agent(options) : new http.Agent(options);
  const createConnection = agent.createConnection.bind(agent) as typeof agent.createConnection;
  agent.createConnection = (connectionOptions, callback) => {
    const socket = createConnection(connectionOptions, callback) as Socket | null | undefined;
    socket?.on("timeout", () => socket.destroy());
    return socket;
  };
  return agent;
}
