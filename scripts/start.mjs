import { spawn } from "node:child_process";

if (process.env.NODE_ENV === "production" && !process.env.PUBLIC_BASE_URL?.trim()) {
  console.warn("PUBLIC_BASE_URL no está definida. Los QR no van a apuntar a la dirección pública.");
}

const port = process.env.PORT || "43124";
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0", "--port", port], {
  stdio: "inherit",
});
child.on("exit", (code) => process.exit(code ?? 0));
