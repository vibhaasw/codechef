const DEFAULT_LOCAL_ADMINS = ["demo.organizer@vitstudent.ac.in"];

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const configured = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (configured.length > 0) {
    return configured.includes(normalized);
  }

  return DEFAULT_LOCAL_ADMINS.includes(normalized);
}
