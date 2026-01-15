// Rebuilt 2026-01-15 - no apostrophes
import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Heading,
  Hr,
  Button,
} from "@react-email/components";

interface WeeklySummaryEmailProps {
  userName: string;
  totalChecks: number;
  totalViolations: number;
  avgComplianceScore: number;
  criticalViolations: number;
  dashboardUrl: string;
}

export default function WeeklySummaryEmail({
  userName,
  totalChecks,
  totalViolations,
  avgComplianceScore,
  criticalViolations,
  dashboardUrl,
}: WeeklySummaryEmailProps) {
  const statCardStyle = {
    backgroundColor: "#f3f4f6",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    padding: "20px",
    textAlign: "center" as const,
  };

  const statValueStyle = {
    fontSize: "28px",
    fontWeight: "bold",
    color: "#a855f7",
    margin: "8px 0",
  };

  const statLabelStyle = {
    fontSize: "14px",
    color: "#6b7280",
    margin: "0",
  };

  const criticalAlertStyle = {
    backgroundColor: "#fef2f2",
    borderLeft: "4px solid #dc2626",
    padding: "16px",
    borderRadius: "4px",
    marginBottom: "20px",
  };

  return (
    <Html>
      <Head>
        <title>Your Weekly Compliance Summary</title>
      </Head>
      <Body
        style={{
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        }}
      >
        <Container
          style={{ maxWidth: "600px", margin: "0 auto", padding: "20px" }}
        >
          {/* Header */}
          <Section style={{ marginBottom: "30px" }}>
            <Text
              style={{
                fontSize: "28px",
                fontWeight: "bold",
                color: "#a855f7",
                margin: "0",
              }}
            >
              Nozel
            </Text>
            <Text
              style={{
                fontSize: "14px",
                color: "#6b7280",
                margin: "4px 0 0 0",
              }}
            >
              Your Weekly Compliance Report
            </Text>
          </Section>

          <Hr style={{ borderColor: "#e5e7eb", margin: "20px 0" }} />

          {/* Greeting */}
          <Section style={{ marginBottom: "30px" }}>
            <Text style={{ fontSize: "16px", color: "#1f2937", margin: "0" }}>
              Hi {userName},
            </Text>
            <Text
              style={{
                fontSize: "14px",
                color: "#6b7280",
                lineHeight: "1.6",
                margin: "12px 0 0 0",
              }}
            >
              {/* eslint-disable-next-line react/no-unescaped-entities */}
              Here is a summary of your compliance checks and violations from
              this week.
            </Text>
          </Section>

          {/* Critical Violations Alert */}
          {criticalViolations > 0 && (
            <Section style={criticalAlertStyle}>
              <Text
                style={{
                  fontSize: "16px",
                  fontWeight: "bold",
                  color: "#dc2626",
                  margin: "0 0 8px 0",
                }}
              >
                ⚠️ {criticalViolations} Critical Violation
                {criticalViolations > 1 ? "s" : ""}
              </Text>
              <Text style={{ fontSize: "14px", color: "#7f1d1d", margin: "0" }}>
                Please review your dashboard immediately to address critical
                compliance issues.
              </Text>
            </Section>
          )}

          {/* Stats Grid */}
          <Section style={{ marginBottom: "30px" }}>
            <div
              style={{
                display: "flex",
                gap: "12px",
                flexWrap: "wrap" as const,
              }}
            >
              <div style={{ flex: "1", minWidth: "140px" }}>
                <div style={statCardStyle}>
                  <Text style={statLabelStyle}>Checks Run</Text>
                  <Text style={statValueStyle}>{totalChecks}</Text>
                </div>
              </div>
              <div style={{ flex: "1", minWidth: "140px" }}>
                <div style={statCardStyle}>
                  <Text style={statLabelStyle}>Violations Found</Text>
                  <Text style={statValueStyle}>{totalViolations}</Text>
                </div>
              </div>
              <div style={{ flex: "1", minWidth: "140px" }}>
                <div style={statCardStyle}>
                  <Text style={statLabelStyle}>Compliance Score</Text>
                  <Text style={statValueStyle}>
                    {avgComplianceScore.toFixed(1)}%
                  </Text>
                </div>
              </div>
            </div>
          </Section>

          <Hr style={{ borderColor: "#e5e7eb", margin: "20px 0" }} />

          {/* CTA Button */}
          <Section style={{ textAlign: "center" as const, margin: "30px 0" }}>
            <Button
              href={dashboardUrl}
              style={{
                backgroundColor: "#a855f7",
                color: "white",
                padding: "12px 24px",
                borderRadius: "6px",
                textDecoration: "none",
                fontWeight: "bold",
                fontSize: "14px",
                display: "inline-block",
              }}
            >
              View Latest Report →
            </Button>
          </Section>

          <Hr style={{ borderColor: "#e5e7eb", margin: "20px 0" }} />

          {/* Footer */}
          <Section style={{ marginTop: "30px" }}>
            <Text
              style={{
                fontSize: "12px",
                color: "#9ca3af",
                margin: "0 0 8px 0",
              }}
            >
              {/* eslint-disable-next-line react/no-unescaped-entities */}
              You are receiving this email because you have email notifications
              enabled.
            </Text>
            <Text style={{ fontSize: "12px", color: "#9ca3af", margin: "0" }}>
              To manage your notification preferences, visit your{" "}
              <a
                href={`${dashboardUrl.replace(
                  "/dashboard",
                  ""
                )}/dashboard/settings`}
                style={{ color: "#a855f7" }}
              >
                settings page
              </a>
              .
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
