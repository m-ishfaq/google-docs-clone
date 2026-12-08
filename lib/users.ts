import { query } from "./db";

export type UserRow = {
  id: string;
  email: string;
  name: string;
  password_hash: string;
};

export async function findUserRowByEmail(email: string): Promise<UserRow | null> {
  const rows = await query<UserRow>(
    "SELECT id, email, name, password_hash FROM users WHERE lower(email) = lower(?) LIMIT 1",
    [email.trim()],
  );
  return rows[0] ?? null;
}

export async function findUserRowById(id: string): Promise<UserRow | null> {
  const rows = await query<UserRow>(
    "SELECT id, email, name, password_hash FROM users WHERE id = ? LIMIT 1",
    [id],
  );
  return rows[0] ?? null;
}

export async function listDemoAccounts(): Promise<{ id: string; email: string; name: string }[]> {
  return query<{ id: string; email: string; name: string }>(
    "SELECT id, email, name FROM users ORDER BY name",
  );
}
