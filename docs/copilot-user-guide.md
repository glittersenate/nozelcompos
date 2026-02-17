# Compliance Copilot User Guide

## What is Compliance Copilot?

Compliance Copilot is an AI-powered assistant that helps you understand, interpret, and fix payroll compliance violations detected in your employee data. It provides intelligent corrections and generates downloadable files for employee notifications and payroll system updates.

## Getting Started

### 1. Open the Chat Interface

Navigate to any compliance analysis result and click the **Chat** button in the bottom right corner to open the Copilot chat panel.

### 2. Send Your First Command

Compliance Copilot supports two types of commands:

- **Fix Commands** - Generate corrections for violations
- **Query Commands** - Ask questions about violations

### 3. Preview Corrections

When you ask Copilot to fix violations, it shows a preview with:

- Number of violations affected
- Employees impacted
- Total financial adjustment

### 4. Select Payroll System

Choose your payroll system from the dropdown (Gusto, ADP, Rippling, etc.) before generating files.

### 5. Generate and Download

Click **Generate CSV** or **Generate Both** to create downloadable files with corrections.

## Supported Commands

### Fix Commands

These commands analyze and correct specific violation types:

- **"Fix CA overtime violations"** - Fix California overtime violations
- **"Fix NY minimum wage violations"** - Fix New York minimum wage violations
- **"Fix meal break violations in CA"** - Fix meal break violations in a specific state
- **"Generate payroll corrections for [STATE]"** - Generate corrections for all violations in a state

### Query Commands

Ask questions about your violations:

- **"Show all violations in this report"** - List all violations
- **"What are the CA violations?"** - Filter by state
- **"How many critical violations do I have?"** - Filter by severity
- **"What type of violations are most common?"** - Get violation summary

### Fallback

Any question not related to violations will be answered by the general AI assistant:

- **"What should I know about CA labor law?"** - General information
- **"How do I update payroll in Gusto?"** - General guidance

## Using the Preview Card

The **Correction Preview** card shows:

| Field                | Description                                          |
| -------------------- | ---------------------------------------------------- |
| **Violations**       | Number of violations this correction addresses       |
| **Employees**        | Count of employees affected                          |
| **Severity**         | Highest severity level (Critical, High, Medium, Low) |
| **Total Adjustment** | Estimated financial adjustment amount                |
| **Details**          | Breakdown by violation type and severity             |

## File Generation Options

### CSV Only

Download a CSV file with payroll corrections ready to upload to your system:

- Employee names and IDs
- Current vs. required values
- Adjustment amounts
- Effective dates

### CSV + Email Notifications

Generate both CSV corrections and email templates:

- **CSV file** - Same as above
- **Email ZIP** - Individual notification emails for each affected employee
  - HTML and TXT versions
  - Pre-formatted with violation details and corrections

## Common Tasks

### Fix Violations for Your Payroll System

1. Open chat and say: **"Fix [STATE] violations"**
2. Review the correction preview
3. Select your payroll system from dropdown
4. Click **"Generate Both"** to get CSV + emails
5. Download both files

### Check Violation Summary

1. Open chat and say: **"Show all violations"**
2. Review the response (no preview card shown)
3. Ask follow-up questions like **"Fix CA violations"**

### Generate Emails for Employees

1. Follow the fix workflow above
2. Select **"Generate Both"** (not CSV Only)
3. Download the email ZIP file
4. Extract and send emails to employees

## Troubleshooting

### "No violations found for this query"

- The selected state or violation type has no violations
- Try a broader query like **"Show all violations"**
- Check the violations table on the results page

### CSV file is empty

- Ensure you selected a valid payroll system
- Verify the preview showed violations
- Try generating again with **"Generate Both"**

### Can't see Copilot chat

- Refresh the page
- Check that copilot is enabled for your account
- Clear browser cache and reload

## Tips for Best Results

1. **Be Specific** - Include state names and violation types for better results
2. **Review Preview** - Always check the correction preview before generating files
3. **Verify System** - Confirm your payroll system is selected correctly
4. **Test First** - Download CSV and test with a few employees before bulk upload
5. **Save Emails** - Keep generated employee notification emails for your records

## FAQ

### Can I undo a correction?

No, corrections are not applied until you upload the generated CSV to your payroll system. Review carefully before uploading.

### Do I need to manually send employee emails?

No, you can extract and send the generated email templates yourself, or integrate them with your email system.

### What payroll systems are supported?

Gusto, ADP, BambooHR, Rippling, Workday, and many others. Check the dropdown for your system.

### How long does file generation take?

Usually 2-5 seconds. If it takes longer than 30 seconds, try again or contact support.

### Can I fix violations for multiple states?

Generate corrections for one state at a time, or ask for **"all violations"** and Copilot will suggest fixing by state.

### What if the correction seems wrong?

Review the violation details in the table below the chat. You can edit the generated CSV before uploading if needed.

---

**Need help?** Check the developer guide for technical details, or contact support for questions about compliance rules.
