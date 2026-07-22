import { Controller, Get, NotFoundException, Req, UseGuards } from "@nestjs/common";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { withTenant } from "../db/pool";

@Controller("v1/tenant")
export class TenantController {
  /**
   * The isolation suite's API target: note there is NO WHERE clause below —
   * RLS on `tenants` (id = app.tenant_id) is what scopes the row. A forged
   * JWT with tenant B's tid must only ever see B.
   */
  @UseGuards(JwtAuthGuard)
  @Get("profile")
  async profile(@Req() req: AuthedRequest): Promise<Record<string, unknown>> {
    return withTenant(req.tid, async (db) => {
      const { rows } = await db.query(
        "SELECT id, name, industry_pack, plan, status, locale, timezone FROM tenants",
      );
      if (rows.length === 0) {
        throw new NotFoundException("Tenant not found");
      }
      return rows[0] as Record<string, unknown>;
    });
  }
}
