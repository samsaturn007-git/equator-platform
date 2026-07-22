import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { tenantId, type TenantId } from "@equator/shared-types";
import type { Request } from "express";
import jwt from "jsonwebtoken";
import { env } from "../env";

export interface AuthedRequest extends Request {
  tid: TenantId;
}

/**
 * SEC-01: no API path returns data without a tenant scope resolved from auth.
 * The `tid` claim is the ONLY source of tenant scope for owner-app routes —
 * never a query param, header, or body field.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw new UnauthorizedException("Missing bearer token");
    }
    let payload: string | jwt.JwtPayload;
    try {
      payload = jwt.verify(header.slice("Bearer ".length), env.JWT_SECRET);
    } catch {
      throw new UnauthorizedException("Invalid token");
    }
    const tid = typeof payload === "object" ? payload.tid : undefined;
    if (typeof tid !== "string") {
      throw new UnauthorizedException("Token has no tenant scope (tid claim)");
    }
    try {
      req.tid = tenantId(tid);
    } catch {
      throw new UnauthorizedException("Malformed tenant id in token");
    }
    return true;
  }
}
