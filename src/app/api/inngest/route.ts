import { serve } from "inngest/next";
import { inngest } from "@/lib/jobs/inngest";
import { runPrompt, scheduledPromptRunner } from "@/lib/jobs/prompt-run";
import { sendEmailReports } from "@/lib/jobs/email-report";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [runPrompt, scheduledPromptRunner, sendEmailReports],
});
