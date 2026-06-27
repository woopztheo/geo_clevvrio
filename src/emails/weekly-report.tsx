import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Heading,
  Hr,
  Row,
  Column,
  Link,
} from "@react-email/components";

export interface WeeklyReportEmailProps {
  brandName: string;
  orgName: string;
  appUrl: string;
  orgSlug: string;
  brandId: string;
  period: string;
  score: number | null;
  scoreDelta: number | null;
  mentionRate: number | null;
  recommendationRate: number | null;
  shareOfVoice: number | null;
  promptsRun: number;
  topRecommendations: Array<{ title: string; priority: string }>;
}

function pct(v: number | null): string {
  if (v === null) return "—";
  return `${Math.round(v * 100)}%`;
}

function trend(delta: number | null): string {
  if (delta === null) return "";
  if (delta > 0) return ` ↑ +${delta.toFixed(1)}`;
  if (delta < 0) return ` ↓ ${delta.toFixed(1)}`;
  return " →";
}

export function WeeklyReportEmail({
  brandName,
  orgName,
  appUrl,
  orgSlug,
  brandId,
  period,
  score,
  scoreDelta,
  mentionRate,
  recommendationRate,
  shareOfVoice,
  promptsRun,
  topRecommendations,
}: WeeklyReportEmailProps) {
  const dashUrl = `${appUrl}/app/${orgSlug}/brands/${brandId}`;

  return (
    <Html>
      <Head />
      <Body style={{ backgroundColor: "#EFEBE6", fontFamily: "monospace, monospace", margin: 0, padding: 0 }}>
        <Container style={{ maxWidth: 560, margin: "40px auto", padding: "0 20px" }}>
          {/* Header */}
          <Section style={{ marginBottom: 32 }}>
            <Text style={{ fontSize: 12, color: "#6E7775", margin: 0 }}>clevvr.io</Text>
            <Heading style={{ fontSize: 22, fontWeight: 700, color: "#1E2426", margin: "8px 0 4px" }}>
              AI Visibility Report
            </Heading>
            <Text style={{ fontSize: 12, color: "#6E7775", margin: 0 }}>
              {brandName} · {period}
            </Text>
          </Section>

          {/* Score card */}
          <Section
            style={{
              backgroundColor: "#1E2426",
              borderRadius: 8,
              padding: "24px 28px",
              marginBottom: 24,
            }}
          >
            <Text style={{ fontSize: 11, color: "#9BA9A7", margin: "0 0 4px", textTransform: "uppercase", letterSpacing: 1 }}>
              AI Visibility Score
            </Text>
            <Text style={{ fontSize: 40, fontWeight: 700, color: "#FFFFFF", margin: "0 0 4px", lineHeight: 1 }}>
              {score !== null ? score : "—"}
              <span style={{ fontSize: 16, color: "#9BA9A7" }}>/100</span>
            </Text>
            {scoreDelta !== null && (
              <Text style={{ fontSize: 13, color: scoreDelta >= 0 ? "#4ADE80" : "#F87171", margin: 0 }}>
                {scoreDelta >= 0 ? "▲" : "▼"} {Math.abs(scoreDelta).toFixed(1)} pts vs previous period
              </Text>
            )}
          </Section>

          {/* Metrics row */}
          <Section
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 8,
              padding: "20px 28px",
              marginBottom: 24,
              border: "1px solid #D8D3CD",
            }}
          >
            <Row>
              <Column style={{ width: "33%", textAlign: "center" as const }}>
                <Text style={{ fontSize: 11, color: "#6E7775", margin: "0 0 4px" }}>Mention rate</Text>
                <Text style={{ fontSize: 20, fontWeight: 700, color: "#1E2426", margin: 0 }}>
                  {pct(mentionRate)}
                </Text>
              </Column>
              <Column style={{ width: "33%", textAlign: "center" as const }}>
                <Text style={{ fontSize: 11, color: "#6E7775", margin: "0 0 4px" }}>Recommended</Text>
                <Text style={{ fontSize: 20, fontWeight: 700, color: "#1E2426", margin: 0 }}>
                  {pct(recommendationRate)}
                </Text>
              </Column>
              <Column style={{ width: "33%", textAlign: "center" as const }}>
                <Text style={{ fontSize: 11, color: "#6E7775", margin: "0 0 4px" }}>Share of voice</Text>
                <Text style={{ fontSize: 20, fontWeight: 700, color: "#1E2426", margin: 0 }}>
                  {pct(shareOfVoice)}
                </Text>
              </Column>
            </Row>
          </Section>

          {/* Runs */}
          <Section style={{ marginBottom: 24 }}>
            <Text style={{ fontSize: 12, color: "#6E7775", margin: "0 0 2px" }}>
              Prompt runs this period
            </Text>
            <Text style={{ fontSize: 16, fontWeight: 600, color: "#1E2426", margin: 0 }}>
              {promptsRun.toLocaleString()}
            </Text>
          </Section>

          {/* Recommendations */}
          {topRecommendations.length > 0 && (
            <Section
              style={{
                backgroundColor: "#FFFFFF",
                borderRadius: 8,
                padding: "20px 28px",
                marginBottom: 24,
                border: "1px solid #D8D3CD",
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: 600, color: "#1E2426", margin: "0 0 12px" }}>
                Top recommendations
              </Text>
              {topRecommendations.map((r, i) => (
                <Row key={i} style={{ marginBottom: 10 }}>
                  <Column style={{ width: 20 }}>
                    <Text style={{ fontSize: 11, color: "#6E7775", margin: 0 }}>{i + 1}.</Text>
                  </Column>
                  <Column>
                    <Text style={{ fontSize: 12, color: "#1E2426", margin: "0 0 2px" }}>{r.title}</Text>
                    <Text style={{ fontSize: 11, color: r.priority === "high" ? "#C0392B" : "#6E7775", margin: 0 }}>
                      {r.priority} priority
                    </Text>
                  </Column>
                </Row>
              ))}
            </Section>
          )}

          <Hr style={{ borderColor: "#D8D3CD", margin: "0 0 24px" }} />

          {/* CTA */}
          <Section style={{ textAlign: "center" as const, marginBottom: 32 }}>
            <Link
              href={dashUrl}
              style={{
                backgroundColor: "#1E2426",
                color: "#FFFFFF",
                borderRadius: 6,
                padding: "10px 24px",
                fontSize: 12,
                fontWeight: 600,
                textDecoration: "none",
                display: "inline-block",
              }}
            >
              View full dashboard →
            </Link>
          </Section>

          {/* Footer */}
          <Section>
            <Text style={{ fontSize: 10, color: "#9BA9A7", margin: 0, textAlign: "center" as const }}>
              You're receiving this because you subscribed to AI Visibility Reports for{" "}
              <strong>{brandName}</strong> in the <strong>{orgName}</strong> workspace.
              <br />
              <Link href={`${appUrl}/app/${orgSlug}/brands/${brandId}/reports`} style={{ color: "#6E7775" }}>
                Manage report settings
              </Link>
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default WeeklyReportEmail;
