/**
 * Seeded demo accounts. Auth is intentionally lightweight for this exercise —
 * real password hashing (scrypt) and signed sessions, but no sign-up flow.
 */
export const DEMO_PASSWORD = "demo1234";

export const DEMO_ACCOUNTS = [
  {
    email: "moosa@example.com",
    name: "Moosa Ishfaq",
    blurb: "Owns the sample documents and the weekly sync notes",
  },
  {
    email: "ahmed@example.com",
    name: "Ahmed Khan",
    blurb: "Has editor access to documents shared by Moosa",
  },
  {
    email: "sarah@example.com",
    name: "Sarah Ali",
    blurb: "Has view-only access to shared documents",
  },
] as const;
