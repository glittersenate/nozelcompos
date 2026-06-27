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

interface SyncSummaryEmailProps {
  userName: string;
  totalEmployees: number;
  violationsFound: number;
  complianceScore: number;
  checkUrl: string;
  provider: string;
  error?: string | null;
}

export default function SyncSummaryEmail({
  userName,
  totalEmployees,
  violationsFound,
  complianceScore,
  checkUrl,
  provider,
  error = null,
}: SyncSummaryEmailProps) {
  const statCardStyle = {
    backgroundColor: "#f9fafb",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    padding: "20px",
    textAlign: "center" as const,
    width: "48%",
    display: "inline-block",
  };

  const statValueStyle = {
    fontSize: "24px",
    fontWeight: "bold",
    color: "#a855f7",
    margin: "8px 0",
  };

  const errorAlertStyle = {
    backgroundColor: "#fef2f2",
    borderLeft: "4px solid #dc2626",
    padding: "16px",
    borderRadius: "4px",
    marginBottom: "20px",
  };

  return (
    <Html>
      <Head />
      <Body style={{ backgroundColor: "#ffffff", fontFamily: "sans-serif" }}>
        <Container style={{ margin: "0 auto", padding: "20px 0 48px", maxWidth: "580px" }}>
          <Heading style={{ fontSize: "24px", fontWeight: "medium", color: "#111827", margin: "30px 0 20px" }}>
            Payroll Sync Summary
          </Heading>
          <Text style={{ fontSize: "16px", color: "#4b5563" }}>
            Hello {userName || "there"},
          </Text>
          <Text style={{ fontSize: "16px", color: "#4b5563" }}>
            Here is the compliance report for your automated payroll synchronization from <span style={{ fontWeight: "bold", textTransform: "uppercase" }}>{provider}</span>.
          </Text>

          <Hr style={{ borderColor: "#e5e7eb", margin: "20px 0" }} />

          {error ? (
            <Section style={errorAlertStyle}>
              <Text style={{ fontSize: "15px", color: "#991b1b", margin: 0, fontWeight: "bold" }}>
                Sync Warning/Error
              </Text>
              <Text style={{ fontSize: "14px", color: "#7f1d1d", margin: "4px 0 0" }}>
                {error}
              </Text>
            </Section>
          ) : (
            <Section style={{ margin: "20px 0", width: "100%" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div style={statCardStyle}>
                  <p style={{ fontSize: "14px", color: "#6b7280", margin: "0" }}>Employees Synced</p>
                  <div style={statValueStyle}>{totalEmployees}</div>
                </div>
                <div style={{ ...statCardStyle, marginLeft: "4%" }}>
                  <p style={{ fontSize: "14px", color: "#6b7280", margin: "0" }}>Compliance Score</p>
                  <div style={{ ...statValueStyle, color: complianceScore === 100 ? "#10b981" : "#f59e0b" }}>
                    {complianceScore}%
                  </div>
                </div>
              </div>
            </Section>
          )}

          {!error && (
            <Text style={{ fontSize: "16px", color: "#4b5563", margin: "20px 0" }}>
              We detected <span style={{ fontWeight: "bold", color: violationsFound > 0 ? "#dc2626" : "#10b981" }}>{violationsFound} violations</span> in this payroll run.
            </Text>
          )}

          <Section style={{ margin: "30px 0" }}>
            <Button
              href={checkUrl}
              style={{
                backgroundColor: "#111827",
                borderRadius: "6px",
                color: "#fff",
                fontSize: "14px",
                fontWeight: "bold",
                textDecoration: "none",
                textAlign: "center" as const,
                display: "block",
                padding: "12px 24px",
              }}
            >
              View Compliance Details
            </Button>
          </Section>

          <Hr style={{ borderColor: "#e5e7eb", margin: "20px 0" }} />
          <Text style={{ fontSize: "12px", color: "#9ca3af" }}>
            Nozel Compliance Engine • Automated Sync Notification
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
