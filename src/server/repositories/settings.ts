import { exec, nowIso, queryOne } from '../db'

export async function getSetting(key: string): Promise<string | null> {
  const row = await queryOne<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?',
    [key],
  )
  return row?.value ?? null
}

export async function setSetting(key: string, value: string): Promise<void> {
  await exec(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, nowIso()],
  )
}
