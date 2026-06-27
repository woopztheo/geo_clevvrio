import { Resend } from "resend";
import { render } from "@react-email/components";
import { inngest } from "./inngest";
import { db } from "@/lib/db";
import {
  reports,
  organizations,
  brands,
  visibilitySnapshots,
  promptRuns,
  prompts,
  recommendations,
} from "@/lib/db/schema";
import { eq, and, lte, desc, gte, count, inArray } from "drizzle-orm";
import { WeeklyReportEmail } from "@/emails/weekly-report";

let _resend: Resend | null = null;
function getResend() {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY);
  return _resend;
}

export const sendEmailReports = inngest.createFunction(
  {
    id: "send-email-reports",
    name: "Send scheduled email reports",
    triggers: [{ cron: "0 8 * * *" }],
    retries: 2,
  },
  async ({ step }: any) => {
    const now = new Date();

    // Find all due, active reports
    const dueReports: any[] = await step.run("find-due-reports", () =>
      db.query.reports.findMany({
        where: and(
          eq(reports.active, true),
          lte(reports.nextSendAt, now)
        ),
        with: {
          brand: {
            with: { organization: true },
          },
        },
        limit: 50,
      })
    );

    let sent = 0;
    let failed = 0;

    for (const report of dueReports) {
      await step.run(`send-report-${report.id}`, async () => {
        try {
          const brand = report.brand;
          const org = brand.organization;

          // Get latest two snapshots for delta
          const snapshots = await db.query.visibilitySnapshots.findMany({
            where: eq(visibilitySnapshots.brandId, brand.id),
            orderBy: [desc(visibilitySnapshots.date)],
            limit: 2,
          });

          const latest = snapshots[0];
          const previous = snapshots[1];

          const score = latest?.aiVisibilityScore ?? null;
          const scoreDelta = latest && previous
            ? (latest.aiVisibilityScore ?? 0) - (previous.aiVisibilityScore ?? 0)
            : null;

          // Count runs in the last 7 days
          const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          const brandPrompts = await db.query.prompts.findMany({
            where: eq(prompts.brandId, brand.id),
            columns: { id: true },
          });
          const promptIds = brandPrompts.map((p: any) => p.id);

          let runsThisPeriod = 0;
          if (promptIds.length > 0) {
            const [result] = await db.select({ value: count() })
              .from(promptRuns)
              .where(and(
                inArray(promptRuns.promptId, promptIds),
                gte(promptRuns.createdAt, sevenDaysAgo)
              ));
            runsThisPeriod = result?.value ?? 0;
          }

          // Top recommendations
          const topRecs = await db.query.recommendations.findMany({
            where: and(
              eq(recommendations.brandId, brand.id),
              eq(recommendations.status, "pending")
            ),
            orderBy: (t, { asc, desc }) => [
              // high priority first — use custom ordering via raw
              desc(t.priority),
              asc(t.createdAt),
            ],
            limit: 3,
          });

          const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://clevvr.io";
          const period = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

          const html = await render(
            WeeklyReportEmail({
              brandName: brand.name,
              orgName: org.name,
              appUrl,
              orgSlug: org.slug,
              brandId: brand.id,
              period,
              score,
              scoreDelta,
              mentionRate: latest?.mentionRate ?? null,
              recommendationRate: latest?.recommendationRate ?? null,
              shareOfVoice: latest?.shareOfVoice ?? null,
              promptsRun: runsThisPeriod,
              topRecommendations: topRecs.map((r: any) => ({ title: r.title, priority: r.priority })),
            })
          );

          const from = process.env.EMAIL_FROM ?? "clevvr.io <reports@clevvr.io>";
          const resend = getResend();

          await resend.emails.send({
            from,
            to: report.recipientsJson as string[],
            subject: `AI Visibility Report — ${brand.name} — ${period}`,
            html,
          });

          // Update nextSendAt
          const nextSendAt = calculateNextSendAt(report.frequency, now);
          await db.update(reports)
            .set({ lastSentAt: now, nextSendAt })
            .where(eq(reports.id, report.id));

          sent++;
        } catch (err) {
          console.error(`Failed to send report ${report.id}:`, err);
          failed++;
        }
      });
    }

    return { processed: dueReports.length, sent, failed };
  }
);

function calculateNextSendAt(frequency: string, from: Date): Date {
  const next = new Date(from);
  switch (frequency) {
    case "daily":
      next.setDate(next.getDate() + 1);
      break;
    case "monthly":
      next.setMonth(next.getMonth() + 1);
      break;
    default: // weekly
      next.setDate(next.getDate() + 7);
  }
  next.setHours(8, 0, 0, 0);
  return next;
}
