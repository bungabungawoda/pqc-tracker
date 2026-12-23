export type AddressFamily = 4 | 6;

export interface ResolvedAddress {
  address: string;
  family: AddressFamily;
}

const IPV4_PART = "(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";
const IPV4_RE = new RegExp(`^${IPV4_PART}(?:\\.${IPV4_PART}){3}$`);
const HEX_GROUP_RE = /^[0-9a-f]{1,4}$/;

export function isIpv4(value: string): boolean {
  return IPV4_RE.test(value);
}

export function normalizeIpv6(value: string): string | null {
  let text = value.trim().toLowerCase();
  if (text.startsWith("[") && text.endsWith("]")) {
    text = text.slice(1, -1);
  }
  if (!text || text.includes("%")) return null;

  if (text.includes(".")) {
    const lastColon = text.lastIndexOf(":");
    if (lastColon === -1) return null;
    const ipv4 = text.slice(lastColon + 1);
    if (!isIpv4(ipv4)) return null;
    const parts = ipv4.split(".").map(Number);
    const high = ((parts[0] << 8) | parts[1]).toString(16);
    const low = ((parts[2] << 8) | parts[3]).toString(16);
    text = `${text.slice(0, lastColon)}:${high}:${low}`;
  }

  const doubleColon = text.indexOf("::");
  if (
    doubleColon !== -1 &&
    text.indexOf("::", doubleColon + 2) !== -1
  ) {
    return null;
  }

  let groups: string[];
  if (doubleColon === -1) {
    groups = text.split(":");
    if (groups.length !== 8) return null;
  } else {
    const left = text.slice(0, doubleColon);
    const right = text.slice(doubleColon + 2);
    const leftGroups = left ? left.split(":") : [];
    const rightGroups = right ? right.split(":") : [];
    const missing = 8 - leftGroups.length - rightGroups.length;
    if (missing < 1) return null;
    groups = [
      ...leftGroups,
      ...Array.from({ length: missing }, () => "0"),
      ...rightGroups,
    ];
  }

  if (groups.some((group) => !HEX_GROUP_RE.test(group))) return null;

  const normalized = groups.map((group) =>
    Number.parseInt(group, 16).toString(16),
  );
  let bestStart = -1;
  let bestLength = 0;
  for (let index = 0; index < normalized.length; ) {
    if (normalized[index] !== "0") {
      index += 1;
      continue;
    }
    let end = index;
    while (end < normalized.length && normalized[end] === "0") end += 1;
    const length = end - index;
    if (length >= 2 && length > bestLength) {
      bestStart = index;
      bestLength = length;
    }
    index = end;
  }

  if (bestStart === -1) return normalized.join(":");
  const left = normalized.slice(0, bestStart).join(":");
  const right = normalized.slice(bestStart + bestLength).join(":");
  return `${left}::${right}`;
}

export function classifyAddress(value: string): ResolvedAddress | null {
  const text = value.trim();
  if (!text) return null;
  if (isIpv4(text)) return { address: text, family: 4 };
  const ipv6 = normalizeIpv6(text);
  return ipv6 ? { address: ipv6, family: 6 } : null;
}

export function compareAddresses(left: string, right: string): number {
  const a = classifyAddress(left);
  const b = classifyAddress(right);
  if (!a || !b) return left.localeCompare(right);
  if (a.family !== b.family) return a.family - b.family;
  if (a.family === 4) return compareIpv4(a.address, b.address);

  const aGroups = ipv6Groups(a.address);
  const bGroups = ipv6Groups(b.address);
  for (let index = 0; index < 8; index += 1) {
    if (aGroups[index] !== bGroups[index]) {
      return aGroups[index] - bGroups[index];
    }
  }
  return 0;
}

export function selectBalancedAddresses<T extends { family: AddressFamily }>(
  addresses: T[],
  limit: number,
): T[] {
  if (limit <= 0) return [];
  if (addresses.length <= limit) return addresses.slice(0, limit);

  const ipv4 = addresses.filter((address) => address.family === 4);
  const ipv6 = addresses.filter((address) => address.family === 6);
  if (ipv4.length === 0 || ipv6.length === 0) {
    return addresses.slice(0, limit);
  }

  const selected = new Set<T>();
  const ipv4Quota = Math.ceil(limit / 2);
  const ipv6Quota = Math.floor(limit / 2);
  for (const address of ipv4.slice(0, ipv4Quota)) selected.add(address);
  for (const address of ipv6.slice(0, ipv6Quota)) selected.add(address);
  for (const address of addresses) {
    if (selected.size >= limit) break;
    selected.add(address);
  }
  return addresses.filter((address) => selected.has(address));
}

function compareIpv4(left: string, right: string): number {
  const a = left.split(".").map(Number);
  const b = right.split(".").map(Number);
  for (let index = 0; index < 4; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

function ipv6Groups(value: string): number[] {
  const doubleColon = value.indexOf("::");
  if (doubleColon === -1) {
    return value.split(":").map((group) => Number.parseInt(group, 16));
  }
  const left = value.slice(0, doubleColon);
  const right = value.slice(doubleColon + 2);
  const leftGroups = left
    ? left.split(":").map((group) => Number.parseInt(group, 16))
    : [];
  const rightGroups = right
    ? right.split(":").map((group) => Number.parseInt(group, 16))
    : [];
  return [
    ...leftGroups,
    ...Array.from(
      { length: 8 - leftGroups.length - rightGroups.length },
      () => 0,
    ),
    ...rightGroups,
  ];
}
