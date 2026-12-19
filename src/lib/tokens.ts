import { randomBytes } from "node:crypto";

export function newScoreToken(): string {
  return randomBytes(9).toString("base64url");
}
