import os from "node:os";

const VIRTUAL = /vethernet|wsl|virtualbox|vbox|docker|vmware|hyper-v|hyperv|loopback|bluetooth|npcap|tap|tun|tailscale|zerotier|virbr|br-|veth/i;

export function pickLanIPv4(interfaces: NodeJS.Dict<os.NetworkInterfaceInfo[]>): string | null {
  const candidates: string[] = [];
  for (const [name, addresses] of Object.entries(interfaces)) {
    if (VIRTUAL.test(name)) continue;
    for (const address of addresses ?? []) {
      const family = address.family === "IPv4";
      if (!family || address.internal) continue;
      candidates.push(address.address);
    }
  }
  const preferred = candidates.find((ip) => ip.startsWith("192.168.") || ip.startsWith("10.") || /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip));
  return preferred ?? candidates[0] ?? null;
}

export function appBaseUrl(): string {
  const override = process.env.PUBLIC_BASE_URL?.trim();
  if (override) return override.replace(/\/$/, "");
  const port = process.env.NODE_ENV === "production" ? process.env.PORT || "43124" : "43124";
  const ip = pickLanIPv4(os.networkInterfaces());
  if (!ip) return `http://127.0.0.1:${port}`;
  return `http://${ip}:${port}`;
}

export function scorerUrl(token: string): string {
  return `${appBaseUrl()}/marcador/${token}`;
}
