import type { Request, Response, NextFunction, RequestHandler } from "express";
import { getAuth, clerkClient } from "@clerk/express";

const DEFAULT_DOMAINS = ["moderncents.ca"];

function getAllowedDomains(): string[] {
  const raw = process.env.ALLOWED_EMAIL_DOMAINS;
  if (!raw) return DEFAULT_DOMAINS;
  return raw
    .split(",")
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

const userDomainCache = new Map<string, { allowed: boolean; expiresAt: number }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

async function isUserAllowed(userId: string): Promise<boolean> {
  const cached = userDomainCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached.allowed;

  const domains = getAllowedDomains();
  if (domains.length === 0) return true;

  const user = await clerkClient.users.getUser(userId);
  const primaryId = user.primaryEmailAddressId;
  const emails = (user.emailAddresses ?? [])
    .filter((e) =>
      primaryId
        ? e.id === primaryId || e.verification?.status === "verified"
        : e.verification?.status === "verified",
    )
    .map((e) => e.emailAddress.toLowerCase());

  const allowed = emails.some((email) => {
    const at = email.lastIndexOf("@");
    if (at < 0) return false;
    const host = email.slice(at + 1);
    return domains.some((d) => host === d || host.endsWith(`.${d}`));
  });

  userDomainCache.set(userId, { allowed, expiresAt: Date.now() + CACHE_TTL_MS });
  return allowed;
}

export function clearAllowlistCache(userId?: string): void {
  if (userId) userDomainCache.delete(userId);
  else userDomainCache.clear();
}

export function requireAllowedDomain(): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const auth = getAuth(req);
      const userId = auth?.userId;
      if (!userId) {
        res.status(401).json({ error: "unauthorized" });
        return;
      }
      const allowed = await isUserAllowed(userId);
      if (!allowed) {
        res.status(403).json({
          error: "domain_not_allowed",
          message:
            "This workspace is restricted to authorized email domains. Please contact your administrator.",
          allowedDomains: getAllowedDomains(),
        });
        return;
      }
      next();
    } catch (err) {
      req.log?.error({ err }, "allowlist check failed");
      res.status(500).json({ error: "allowlist_check_failed" });
    }
  };
}
