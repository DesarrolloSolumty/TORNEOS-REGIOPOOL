import os from "node:os";
import { describe, expect, it } from "vitest";
import { appBaseUrl, pickLanIPv4 } from "./lan";

const ipv4 = (address: string, internal = false): os.NetworkInterfaceInfo => ({
  address,
  netmask: "255.255.255.0",
  family: "IPv4",
  mac: "00:00:00:00:00:00",
  internal,
  cidr: null,
});

describe("dirección de la red local", () => {
  it("ignora adaptadores virtuales y se queda con la IPv4 de la casa", () => {
    const ip = pickLanIPv4({
      "vEthernet (WSL)": [ipv4("172.28.0.1")],
      "VirtualBox Host-Only": [ipv4("192.168.56.1")],
      Ethernet: [ipv4("192.168.1.20")],
      Loopback: [ipv4("127.0.0.1", true)],
    });
    expect(ip).toBe("192.168.1.20");
  });

  it("PUBLIC_BASE_URL gana sobre la IP local", () => {
    const previous = process.env.PUBLIC_BASE_URL;
    process.env.PUBLIC_BASE_URL = "https://regio-pool-torneos.onrender.com/";
    expect(appBaseUrl()).toBe("https://regio-pool-torneos.onrender.com");
    if (previous === undefined) delete process.env.PUBLIC_BASE_URL;
    else process.env.PUBLIC_BASE_URL = previous;
  });
});
