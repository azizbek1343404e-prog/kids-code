import { BlockList, isIP } from 'node:net';

/** Special-purpose IPv4 networks (IANA registry) plus the cloud address that looks public but is not. */
const closed4 = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8], // "this" network
  ['10.0.0.0', 8], // private
  ['100.64.0.0', 10], // carrier NAT, also used by cloud metadata
  ['127.0.0.0', 8], // loopback
  ['168.63.129.16', 32], // Azure internal services
  ['169.254.0.0', 16], // link-local, cloud metadata
  ['172.16.0.0', 12], // private
  ['192.0.0.0', 24], // protocol assignments, cloud metadata
  ['192.0.2.0', 24], // documentation
  ['192.88.99.0', 24], // old IPv6 relays
  ['192.168.0.0', 16], // private
  ['198.18.0.0', 15], // benchmarks
  ['198.51.100.0', 24], // documentation
  ['203.0.113.0', 24], // documentation
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reserved, broadcast
] as const) {
  closed4.addSubnet(network, prefix, 'ipv4');
}

/** Only global unicast is public in IPv6. Everything that can wrap an IPv4 address is closed. */
const global6 = new BlockList();
global6.addSubnet('2000::', 3, 'ipv6');
const closed6 = new BlockList();
for (const [network, prefix] of [
  ['2001::', 23], // protocol assignments, Teredo
  ['2001:db8::', 32], // documentation
  ['2002::', 16], // 6to4
  ['3fff::', 20], // documentation
] as const) {
  closed6.addSubnet(network, prefix, 'ipv6');
}

/** True only for addresses on the open internet. Anything unclear counts as closed. */
export function isPublicAddress(address: string): boolean {
  switch (isIP(address)) {
    case 4:
      return !closed4.check(address, 'ipv4');
    case 6:
      // A zone index (fe80::1%eth0) only exists on local networks.
      return !address.includes('%') && global6.check(address, 'ipv6') && !closed6.check(address, 'ipv6');
    default:
      return false;
  }
}

/** Databases, mail, remote shells and control panels never expect a payment request. */
const CLOSED_PORTS = new Set([
  1080, 1433, 1521, 1723, 2049, 2181, 2375, 2376, 2379, 2380, 2525, 3128, 3306, 3389, 5060, 5061, 5432, 5672, 5984, 5985, 5986, 6379, 6443, 9042, 9092, 9200, 9300, 10250, 11211, 27017, 27018, 27019,
]);
const CLOSED_RANGES = [
  [5900, 5999], // VNC
  [6000, 6063], // X11
  [6660, 6669], // IRC
] as const;

export function isAllowedPort(port: number): boolean {
  if (port === 80 || port === 443) return true;
  return port >= 1024 && port <= 65535 && !CLOSED_PORTS.has(port) && !CLOSED_RANGES.some(([from, to]) => port >= from && port <= to);
}
