import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";

interface AuditEvent {
  organizationId: string;
  userId?: string;
  action: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export async function logAuditEvent(event: AuditEvent): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      organizationId: event.organizationId,
      userId: event.userId,
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId,
      metadataJson: event.metadata,
      ipAddress: event.ipAddress,
      userAgent: event.userAgent,
    });
  } catch (err) {
    // Audit logging must never throw and break the main flow
    console.error("[audit]", err);
  }
}

export function extractClientInfo(request: Request) {
  const headersList = new Headers(request.headers);
  return {
    ipAddress:
      headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      headersList.get("x-real-ip") ??
      undefined,
    userAgent: headersList.get("user-agent") ?? undefined,
  };
}
