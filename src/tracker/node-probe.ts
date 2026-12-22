import net from "node:net";
import {
  executeProbe,
  executeProbeOnce,
  type ProbeTransport,
} from "../probe-core";
import type { ProbeOutcome, ProbeSpec } from "../types";

class NodeTransport implements ProbeTransport {
  private socket: net.Socket | undefined;
  private iterator: AsyncIterator<Buffer> | undefined;

  constructor(
    private readonly host: string,
    private readonly address?: string,
  ) {}

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const socket = net.createConnection({
        host: this.address ?? this.host,
        port: 443,
      });
      this.socket = socket;
      socket.setNoDelay(true);
      socket.once("connect", resolve);
      socket.once("error", reject);
    });
  }

  write(data: Uint8Array): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.socket) {
        reject(new Error("socket is not connected"));
        return;
      }
      this.socket.write(data, (error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }

  async read(): Promise<Uint8Array | null> {
    if (!this.socket) throw new Error("socket is not connected");
    this.iterator ??= this.socket[Symbol.asyncIterator]();
    const next = await this.iterator.next();
    return next.done ? null : new Uint8Array(next.value);
  }

  close(): void {
    this.socket?.destroy();
  }
}

export function probeFromNode(
  host: string,
  spec: ProbeSpec,
  address?: string,
): Promise<ProbeOutcome> {
  return executeProbe(host, spec, () => new NodeTransport(host, address));
}

export function probeOnceFromNode(
  host: string,
  spec: ProbeSpec,
  timeoutMs = 8000,
  address?: string,
): Promise<ProbeOutcome> {
  return executeProbeOnce(
    host,
    spec,
    () => new NodeTransport(host, address),
    timeoutMs,
  );
}
