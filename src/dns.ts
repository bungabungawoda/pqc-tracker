import {
  classifyAddress,
  compareAddresses,
  type ResolvedAddress,
} from "./address";

export interface ResolvedAddresses {
  addresses: ResolvedAddress[];
  resolver: string | null;
  resolvers: string[];
}

interface DohResolver {
  name: string;
  url: (host: string, type: "A" | "AAAA") => string;
  headers?: Record<string, string>;
}

const DOH_RESOLVERS: DohResolver[] = [
  {
    name: "google",
    url: (host, type) =>
      `https://dns.google/resolve?name=${encodeURIComponent(host)}&type=${type}`,
  },
  {
    name: "cloudflare",
    url: (host, type) =>
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`,
    headers: { accept: "application/dns-json" },
  },
  {
    name: "alidns",
    url: (host, type) =>
      `https://dns.alidns.com/resolve?name=${encodeURIComponent(host)}&type=${type}`,
  },
];

export async function resolveAddresses(
  host: string,
  fetcher: typeof fetch = fetch,
  resolvers: DohResolver[] = DOH_RESOLVERS,
): Promise<ResolvedAddresses> {
  const answers = await Promise.all(
    resolvers.map(async (resolver) => {
      const [ipv4, ipv6] = await Promise.all([
        queryDoh(fetcher, resolver, host, "A"),
        queryDoh(fetcher, resolver, host, "AAAA"),
      ]);
      const addresses = [...ipv4, ...ipv6];
      return addresses.length > 0
        ? { name: resolver.name, addresses }
        : null;
    }),
  );

  const unique = new Map<string, ResolvedAddress>();
  const names: string[] = [];
  for (const answer of answers) {
    if (!answer) continue;
    names.push(answer.name);
    for (const address of answer.addresses) {
      if (!unique.has(address.address)) {
        unique.set(address.address, address);
      }
    }
  }

  return {
    addresses: [...unique.values()].sort((left, right) =>
      compareAddresses(left.address, right.address),
    ),
    resolver: names.length > 0 ? names.join(", ") : null,
    resolvers: names,
  };
}

export function parseDohAddresses(body: unknown): ResolvedAddress[] {
  if (!isRecord(body) || !Array.isArray(body.Answer)) return [];
  const addresses = new Map<string, ResolvedAddress>();
  for (const answer of body.Answer) {
    if (!isRecord(answer) || typeof answer.data !== "string") continue;
    if (answer.type !== 1 && answer.type !== 28) continue;
    const parsed = classifyAddress(answer.data);
    if (!parsed) continue;
    if (parsed.family === 4 && answer.type !== 1) continue;
    if (parsed.family === 6 && answer.type !== 28) continue;
    if (parsed.address === "0.0.0.0" || parsed.address === "::") continue;
    if (!addresses.has(parsed.address)) {
      addresses.set(parsed.address, parsed);
    }
  }
  return [...addresses.values()].sort((left, right) =>
    compareAddresses(left.address, right.address),
  );
}

async function queryDoh(
  fetcher: typeof fetch,
  resolver: DohResolver,
  host: string,
  type: "A" | "AAAA",
): Promise<ResolvedAddress[]> {
  try {
    const response = await fetcher(resolver.url(host, type), {
      headers: resolver.headers,
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return [];
    return parseDohAddresses(await response.json());
  } catch {
    return [];
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
