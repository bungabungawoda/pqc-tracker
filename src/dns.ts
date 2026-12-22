export interface ResolvedAddresses {
  addresses: string[];
  resolver: string | null;
  resolvers: string[];
}

interface DohResolver {
  name: string;
  url: (host: string) => string;
  headers?: Record<string, string>;
}

const DOH_RESOLVERS: DohResolver[] = [
  {
    name: "google",
    url: (host) =>
      `https://dns.google/resolve?name=${encodeURIComponent(host)}&type=A`,
  },
  {
    name: "cloudflare",
    url: (host) =>
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=A`,
    headers: { accept: "application/dns-json" },
  },
  {
    name: "alidns",
    url: (host) =>
      `https://dns.alidns.com/resolve?name=${encodeURIComponent(host)}&type=A`,
  },
];

const IPV4_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/;

export async function resolveIpv4(
  host: string,
  fetcher: typeof fetch = fetch,
  resolvers: DohResolver[] = DOH_RESOLVERS,
): Promise<ResolvedAddresses> {
  const answers = await Promise.all(
    resolvers.map(async (resolver) => {
      try {
        const response = await fetcher(resolver.url(host), {
          headers: resolver.headers,
          signal: AbortSignal.timeout(3000),
        });
        if (!response.ok) return null;
        const addresses = parseDohIpv4(await response.json());
        return addresses.length > 0
          ? { name: resolver.name, addresses }
          : null;
      } catch {
        return null;
      }
    }),
  );

  const all = new Set<string>();
  const names: string[] = [];
  for (const answer of answers) {
    if (!answer) continue;
    names.push(answer.name);
    for (const address of answer.addresses) all.add(address);
  }
  const addresses = [...all].sort(compareIpv4);
  return {
    addresses,
    resolver: names.length > 0 ? names.join(", ") : null,
    resolvers: names,
  };
}

export function parseDohIpv4(body: unknown): string[] {
  if (!isRecord(body) || !Array.isArray(body.Answer)) return [];
  const addresses = new Set<string>();
  for (const answer of body.Answer) {
    if (!isRecord(answer) || answer.type !== 1) continue;
    if (typeof answer.data !== "string" || !isIpv4(answer.data)) continue;
    if (answer.data !== "0.0.0.0") addresses.add(answer.data);
  }
  return [...addresses].sort(compareIpv4);
}

function isIpv4(value: string): boolean {
  if (!IPV4_RE.test(value)) return false;
  return value.split(".").every((part) => Number(part) <= 255);
}

function compareIpv4(left: string, right: string): number {
  const a = left.split(".").map(Number);
  const b = right.split(".").map(Number);
  for (let index = 0; index < 4; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
