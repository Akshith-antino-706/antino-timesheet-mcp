export interface JwtPayload {
  id: string;
  email: string;
  roles: string[];
  role: string;
  developer_id: string;
  iat: number;
  exp: number;
}

export function decodeJwt(token: string): JwtPayload {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid JWT: expected 3 segments");
  }
  const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
  const padded = payload + "=".repeat((4 - (payload.length % 4)) % 4);
  const json = Buffer.from(padded, "base64").toString("utf8");
  return JSON.parse(json) as JwtPayload;
}

export function isExpired(payload: JwtPayload, skewSeconds = 30): boolean {
  return Date.now() / 1000 >= payload.exp - skewSeconds;
}
