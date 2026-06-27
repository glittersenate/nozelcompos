import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Text,
  Hr,
  Button,
  Heading,
} from "@react-email/components";

interface MonthlySummaryEmailProps {
  userName: string;
  totalChecks: number;
  totalViolations: number;
  avgComplianceScore: number;
  criticalViolations: number;
  dashboardUrl: string;
}

export default function MonthlySummaryEmail({
  userName,
  totalChecks,
  totalViolations,
  avgComplianceScore,
  criticalViolations,
  dashboardUrl,
}: MonthlySummaryEmailProps) {
  const containerStyle = {
    maxWidth: "560px",
    margin: "0 auto",
    padding: "40px 20px",
    backgroundColor: "#ffffff",
  };

  const bodyStyle = {
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    backgroundColor: "#fafafa",
    color: "#111111",
    margin: "0",
    padding: "0",
  };

  const headingStyle = {
    fontSize: "22px",
    fontWeight: "600",
    letterSpacing: "-0.02em",
    color: "#111111",
    margin: "0 0 10px 0",
  };

  const subtitleStyle = {
    fontSize: "12px",
    textTransform: "uppercase" as const,
    letterSpacing: "0.15em",
    color: "#666666",
    margin: "0 0 24px 0",
    fontWeight: "500",
  };

  const textStyle = {
    fontSize: "14px",
    lineHeight: "1.6",
    color: "#444444",
    margin: "0 0 20px 0",
  };

  const tableStyle = {
    width: "100%",
    borderCollapse: "collapse" as const,
    margin: "24px 0",
  };

  const tableHeaderStyle = {
    textAlign: "left" as const,
    fontSize: "11px",
    textTransform: "uppercase" as const,
    letterSpacing: "0.1em",
    color: "#666666",
    paddingBottom: "8px",
    borderBottom: "1px solid #eeeeee",
    fontWeight: "600",
  };

  const tableCellLabelStyle = {
    fontSize: "14px",
    color: "#111111",
    padding: "16px 0",
    borderBottom: "1px solid #eeeeee",
    fontWeight: "500",
  };

  const tableCellValueStyle = {
    fontSize: "14px",
    textAlign: "right" as const,
    color: "#111111",
    padding: "16px 0",
    borderBottom: "1px solid #eeeeee",
    fontFamily: "Courier, monospace",
    fontWeight: "600",
  };

  const alertContainerStyle = {
    backgroundColor: "#faf5f5",
    border: "1px solid #f5e6e6",
    borderRadius: "4px",
    padding: "16px",
    margin: "24px 0",
  };

  const alertHeaderStyle = {
    fontSize: "14px",
    fontWeight: "600",
    color: "#991b1b",
    margin: "0 0 4px 0",
  };

  const buttonStyle = {
    backgroundColor: "#111111",
    borderRadius: "4px",
    color: "#ffffff",
    fontSize: "13px",
    fontWeight: "500",
    textDecoration: "none",
    textAlign: "center" as const,
    display: "inline-block",
    padding: "12px 24px",
    margin: "20px 0 0 0",
  };

  const footerStyle = {
    fontSize: "11px",
    color: "#888888",
    marginTop: "40px",
    lineHeight: "1.5",
  };

  return (
    <Html>
      <Head>
        <title>Monthly Compliance Executive Report</title>
      </Head>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          {/* Brand Mark */}
          <Section>
            <Text style={{ fontSize: "16px", fontWeight: "700", color: "#111111", margin: "0 0 4px 0", letterSpacing: "-0.01em" }}>
              NOZEL
            </Text>
            <Text style={subtitleStyle}>
              Monthly Compliance Executive Summary
            </Text>
          </Section>

          <Hr style={{ borderColor: "#eeeeee", margin: "0 0 30px 0" }} />

          {/* Intro */}
          <Section>
            <Heading style={headingStyle}>
              Monthly Audit Statement
            </Heading>
            <Text style={textStyle}>
              Hello {userName},
            </Text>
            <Text style={textStyle}>
              Here is your workspace compliance summary statement for the last 30 days. This audit report compiles all California Labor Code, wage & hour checks, and patterns verified during the current period.
            </Text>
          </Section>

          {/* Critical Warnings if any */}
          {criticalViolations > 0 && (
            <Section style={alertContainerStyle}>
              <Text style={alertHeaderStyle}>
                Attention Required: {criticalViolations} Critical Violation{criticalViolations > 1 ? "s" : ""} Detected
              </Text>
              <Text style={{ fontSize: "13px", color: "#7f1d1d", margin: "0", lineHeight: "1.5" }}>
                Our compliance engine has identified high-risk violations. Please review your active workspace dashboard to generate corrections and export corrected employee records.
              </Text>
            </Section>
          )}

          {/* Stats Table */}
          <Section>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th style={tableHeaderStyle}>Audit Metric</th>
                  <th style={{ ...tableHeaderStyle, textAlign: "right" as const }}>Result</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={tableCellLabelStyle}>Compliance Audits Completed</td>
                  <td style={tableCellValueStyle}>{totalChecks}</td>
                </tr>
                <tr>
                  <td style={tableCellLabelStyle}>Total Violations Identified</td>
                  <td style={tableCellValueStyle}>{totalViolations}</td>
                </tr>
                <tr>
                  <td style={tableCellLabelStyle}>Average Workspace Compliance</td>
                  <td style={{ ...tableCellValueStyle, color: avgComplianceScore < 80 ? "#dc2626" : "#111111" }}>
                    {avgComplianceScore.toFixed(1)}%
                  </td>
                </tr>
              </tbody>
            </table>
          </Section>

          {/* Call to Action */}
          <Section style={{ textAlign: "center" as const }}>
            <Button href={dashboardUrl} style={buttonStyle}>
              Access Compliance Dashboard
            </Button>
          </Section>

          <Hr style={{ borderColor: "#eeeeee", margin: "40px 0 20px 0" }} />

          {/* Footer */}
          <Section>
            <Text style={footerStyle}>
              This is an automated executive compliance report prepared for your registered Nozel workspace. 
              To change your delivery frequency, modify your chosen day of the month, or disable email notifications, please navigate to your workspace Settings.
            </Text>
            <Text style={{ ...footerStyle, marginTop: "12px", color: "#bbbbbb" }}>
              NOZEL COMPLIANCE ENGINE • SAN FRANCISCO, CA
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
