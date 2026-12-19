import { spawnSync } from "node:child_process";

process.env.DATABASE_URL ||= "postgresql://user:password@ep-example.region.aws.neon.tech/neondb?sslmode=require";
process.env.DIRECT_URL ||= process.env.DATABASE_URL;

const result = spawnSync("npx", ["prisma", "generate"], {
  stdio: "inherit",
  shell: true,
  env: process.env,
});
process.exit(result.status ?? 1);
