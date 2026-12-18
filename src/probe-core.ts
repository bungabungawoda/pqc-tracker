import {
  buildClientHello,
  concat,
  hasShareFor,
  parseTlsRecords,
} from "./tls-wire";
import type { ProbeOutcome, ProbeSpec } from "./types";

export interface ProbeTransport {
  connect(): Promise<void>;
  write(data: Uint8Array): Promise<void>;
  read(): Promise<Uint8Array | null>;
  close(): void;
}

export type ProbeTransportFactory = () => ProbeTransport;

export async function executeProbe(
  host: string,
  spec: ProbeSpec,
  transportFactory: ProbeTransportFactory,
  timeoutMs = probeTimeoutMs(),
): Promise<ProbeOutcome> {
  const first = await executeProbeOnce(
    host,
    spec,
    transportFactory,
    timeoutMs,
  );

  if (
    spec.retryHrr !== false &&
    first.kind === "hrr" &&
    first.selectedGroup !== undefined &&
    hasShareFor(first.selectedGroup)
  ) {
    return executeProbeOnce(
      host,
      {
        name: `${spec.name}-hrr`,
        groups: spec.groups,
        shares: [first.selectedGroup],
      },
      transportFactory,
      timeoutMs,
    );
  }

  return first;
}

export async function executeProbeOnce(
  host: string,
  spec: ProbeSpec,
  transportFactory: ProbeTransportFactory,
  timeoutMs = probeTimeoutMs(),
): Promise<ProbeOutcome> {
  const started = Date.now();
  const transport = transportFactory();

  try {
    await withTimeout(transport.connect(), timeoutMs, "connect timeout");
    await withTimeout(
      transport.write(buildClientHello(host, spec)),
      timeoutMs,
      "write timeout",
    );
    const outcome = await withTimeout(
      readServerHello(transport),
      timeoutMs,
      "handshake timeout",
    );
    return { ...outcome, latencyMs: Date.now() - started };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    if (
      message.includes("cannot connect to the specified address") ||
      message.includes("disallowed")
    ) {
      return {
        kind: "blocked",
        message,
        latencyMs: Date.now() - started,
      };
    }

    if (
      message.includes("ENOTFOUND") ||
      message.includes("EAI_AGAIN") ||
      message.includes("ECONNREFUSED") ||
      message.includes("EHOSTUNREACH") ||
      message.includes("ENETUNREACH")
    ) {
      return {
        kind: "unreachable",
        message,
        latencyMs: Date.now() - started,
      };
    }

    if (message.includes("timeout")) {
      return {
        kind: "timeout",
        message,
        latencyMs: Date.now() - started,
      };
    }

    return {
      kind: "error",
      message,
      latencyMs: Date.now() - started,
    };
  } finally {
    transport.close();
  }
}

async function readServerHello(
  transport: ProbeTransport,
): Promise<ProbeOutcome> {
  let buffer: Uint8Array = new Uint8Array(0);

  while (true) {
    const value = await transport.read();
    if (value === null) {
      return { kind: "closed", message: "socket closed before ServerHello" };
    }

    buffer = concat(buffer, value);
    const parsed = parseTlsRecords(buffer);
    if (parsed.outcome) return parsed.outcome;
    buffer = parsed.rest;

    if (buffer.length > 65536) {
      return { kind: "error", message: "response too large" };
    }
  }
}

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<T>((_, reject) => {
    timer = setTimeout(() => reject(new Error(label)), ms);
  });

  return Promise.race([promise, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

function probeTimeoutMs(): number {
  const value = Number(process.env.TRACKER_PROBE_TIMEOUT_MS ?? "8000");
  return Number.isFinite(value) && value > 0 ? Math.min(value, 30_000) : 8000;
}
