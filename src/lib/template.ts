import Handlebars from "handlebars";

/**
 * Compile a Handlebars template string and render it with the given variables.
 */
export function renderTemplate(
  templateString: string,
  variables: Record<string, string | undefined>
): string {
  const compiled = Handlebars.compile(templateString, { noEscape: false });
  return compiled(variables);
}

/**
 * Extract all {{variable}} placeholders from a template string.
 */
export function extractVariables(templateString: string): string[] {
  const regex = /\{\{([^#/^>!][^}]*)\}\}/g;
  const vars = new Set<string>();
  let match;
  while ((match = regex.exec(templateString)) !== null) {
    vars.add(match[1].trim());
  }
  // Remove built-in helpers
  ["unsubscribeUrl", "trackingPixel"].forEach((v) => vars.add(v));
  return Array.from(vars);
}

/**
 * Build the per-contact variable map, merging contact fields + metadata.
 */
export function buildContactVars(
  contact: {
    id: string;
    email: string;
    firstName?: string | null;
    lastName?: string | null;
    metadata?: Record<string, string> | null;
  },
  campaignId: string
): Record<string, string> {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return {
    email: contact.email,
    firstName: contact.firstName ?? "",
    lastName: contact.lastName ?? "",
    fullName: [contact.firstName, contact.lastName].filter(Boolean).join(" "),
    unsubscribeUrl: `${base}/unsubscribe?cid=${contact.id}&campaign=${campaignId}`,
    trackingPixel: `<img src="${base}/api/track/open?cid=${contact.id}&campaign=${campaignId}" width="1" height="1" style="display:none" />`,
    ...(contact.metadata ?? {}),
  };
}
