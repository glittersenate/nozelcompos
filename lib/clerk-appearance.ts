/**
 * Clerk <SignIn /> / <SignUp /> appearance — V2 design tokens.
 *
 * Wraps Clerk's hosted auth widget in our graphite/cream system so a
 * sign-in page drop-in matches the rest of the product instead of
 * looking like Clerk's stock theme. Two surfaces need it:
 *
 *   • <SignIn />        — kept for invited members. Visible from the
 *                         landing footer ("Sign in") link.
 *   • <SignUp />        — gated. See /sign-up/page.tsx for the
 *                         "by invitation" page that replaces it.
 *
 * Token values mirror `app/globals.css` (.dark block). We inline them
 * here because Clerk's appearance API expects a JS theme object, not
 * CSS variables. If the design tokens change, update both files.
 */
import type { Appearance } from "@clerk/types";

const ink = "hsl(36 22% 90%)";         // foreground
const graphite = "hsl(24 8% 10%)";    // primary
const card = "hsl(24 8% 6%)";         // surface
const border = "hsl(24 8% 14%)";      // hairline
const muted = "hsl(24 6% 40%)";       // secondary text
const input = "hsl(24 8% 9%)";        // input bg

export const clerkAppearance: Appearance = {
  variables: {
    // Color tokens
    colorPrimary: ink,                 // primary text + iconography
    colorBackground: card,             // the card behind the form
    colorInputBackground: input,
    colorInputText: ink,
    colorText: ink,
    colorTextSecondary: muted,
    colorTextOnPrimaryBackground: ink, // text on the primary CTA button
    colorNeutral: muted,
    colorDanger: "hsl(0 60% 55%)",
    colorSuccess: "hsl(140 40% 55%)",
    colorWarning: "hsl(36 60% 55%)",

    // Typography — Inter Tight body, JetBrains Mono for codes
    fontFamily: "var(--font-sans), system-ui, sans-serif",
    fontFamilyButtons: "var(--font-sans), system-ui, sans-serif",
    fontSize: "0.875rem",
    fontWeight: { normal: 400, medium: 500, semibold: 500, bold: 600 },

    // Shape
    borderRadius: "0.375rem",
    spacingUnit: "1rem",
  },

  elements: {
    // Root card — drop the rounded white stock card, use our OLED card
    rootBox: {
      backgroundColor: "transparent",
      boxShadow: "none",
    },
    card: {
      backgroundColor: card,
      border: `1px solid ${border}`,
      borderRadius: "0.5rem",
      boxShadow: "none",
    },

    // Header — kill the big Clerk logo + "Sign in to <App>" title;
    // render our own above the card via the page wrapper.
    headerTitle: { display: "none" },
    headerSubtitle: { display: "none" },
    logoBox: { display: "none" },
    logoImage: { display: "none" },

    // Social buttons (Continue with Google) — flat graphite buttons
    socialButtons: {
      backgroundColor: "transparent",
      border: `1px solid ${border}`,
      borderRadius: "0.375rem",
      color: ink,
      "&:hover": { backgroundColor: "hsl(24 8% 9%)" },
    },
    socialButtonsBlockButtonText: {
      color: ink,
      fontWeight: 500,
      fontSize: "0.875rem",
    },
    socialButtonsProviderIcon__google: {
      // Keep Google's "G" but neutralize the brand colors toward ink
      filter: "invert(1) hue-rotate(180deg) brightness(1.4) saturate(0)",
    },
    socialButtonsIconButton: {
      backgroundColor: "transparent",
      border: `1px solid ${border}`,
      color: ink,
    },

    // Divider — "or" between social and email
    dividerLine: { backgroundColor: border },
    dividerText: { color: muted, fontSize: "0.75rem" },

    // Form fields
    formFieldLabel: {
      color: muted,
      fontSize: "0.75rem",
      textTransform: "uppercase",
      letterSpacing: "0.18em",
      fontWeight: 400,
    },
    formFieldInput: {
      backgroundColor: input,
      border: `1px solid ${border}`,
      borderRadius: "0.375rem",
      color: ink,
      "&:focus": {
        borderColor: ink,
        boxShadow: "none",
      },
    },
    formFieldInputShowPasswordButton: { color: muted },
    formFieldHintText: { color: muted, fontSize: "0.75rem" },
    formFieldErrorText: { color: "hsl(0 60% 65%)", fontSize: "0.75rem" },

    // The big primary CTA — "Continue" / "Verify"
    formButtonPrimary: {
      backgroundColor: graphite,
      // Force the CTA to be ink (cream) text so it pops on graphite
      color: ink,
      border: `1px solid ${border}`,
      borderRadius: "0.375rem",
      fontWeight: 500,
      fontSize: "0.875rem",
      padding: "0.625rem 1rem",
      textTransform: "none",
      "&:hover": { backgroundColor: "hsl(24 8% 14%)" },
      "&:disabled": { opacity: 0.5 },
    },

    // Secondary "back" link in the OTP step
    formButtonReset: { color: muted },
    formButtonSecondary: {
      backgroundColor: "transparent",
      border: `1px solid ${border}`,
      color: ink,
      borderRadius: "0.375rem",
    },

    // Footer — kill "Secured by Clerk" + "Development mode" badges.
    // Our page wrapper renders the footer copy we want.
    footer: { display: "none" },
    footerAction: { display: "none" },
    footerActionText: { display: "none" },
    footerActionLink: { display: "none" },
    badge: { display: "none" },
    devModeBadge: { display: "none" },

    // OTP code input — mono font, generous tracking
    otpCodeFieldInput: {
      backgroundColor: input,
      border: `1px solid ${border}`,
      borderRadius: "0.375rem",
      color: ink,
      fontFamily: "var(--font-mono), ui-monospace, monospace",
      fontSize: "1.125rem",
      textAlign: "center",
      "&:focus": { borderColor: ink, boxShadow: "none" },
    },
    otpCodeFieldInputsContainer: { gap: "0.5rem" },

    // Identity preview (the "srijankrishana@gmail.com  Edit" pill)
    identityPreview: {
      backgroundColor: input,
      border: `1px solid ${border}`,
      borderRadius: "0.375rem",
    },
    identityPreviewEditButton: { color: muted },

    // Alert boxes (e.g., "Email not verified")
    alert: {
      backgroundColor: input,
      border: `1px solid ${border}`,
      borderRadius: "0.375rem",
      color: ink,
    },
    alertText: { color: ink },

    // Loading spinner
    spinner: { color: ink },

    // Spinner on the primary button while submitting
    formButtonPrimary__loading: { opacity: 0.7 },

    // Link color (for "Resend", "Use another method")
    link: { color: ink, fontWeight: 500, "&:hover": { color: ink } },
    linkButton: { color: muted, "&:hover": { color: ink } },
  },
};