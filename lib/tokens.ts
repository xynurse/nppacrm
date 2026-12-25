import { createHash, randomBytes } from "node:crypto";

/** Opaque bearer secret. Show it once; store only `hashToken` of it. */
export function mintToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}
