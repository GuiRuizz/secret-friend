import { exec, newId, nowIso, queryAll, queryOne } from '../db'

export interface WishlistItemRecord {
  id: string
  participantId: string
  title: string
  url: string | null
  notes: string
  createdAt: string
  updatedAt: string
}

interface WishlistItemRow {
  id: string
  participant_id: string
  title: string
  url: string | null
  notes: string
  created_at: string
  updated_at: string
}

function mapWishlistItem(row: WishlistItemRow): WishlistItemRecord {
  return {
    id: row.id,
    participantId: row.participant_id,
    title: row.title,
    url: row.url,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export async function listWishlistItems(
  participantId: string,
): Promise<Array<WishlistItemRecord>> {
  const rows = await queryAll<WishlistItemRow>(
    `SELECT * FROM wishlist_items
     WHERE participant_id = ?
     ORDER BY created_at ASC`,
    [participantId],
  )
  return rows.map(mapWishlistItem)
}

export async function getWishlistItem(
  id: string,
): Promise<WishlistItemRecord | null> {
  const row = await queryOne<WishlistItemRow>(
    'SELECT * FROM wishlist_items WHERE id = ?',
    [id],
  )
  return row ? mapWishlistItem(row) : null
}

export async function insertWishlistItem(input: {
  participantId: string
  title: string
  url: string | null
  notes: string
}): Promise<WishlistItemRecord> {
  const id = newId()
  const timestamp = nowIso()
  await exec(
    `INSERT INTO wishlist_items
      (id, participant_id, title, url, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.participantId,
      input.title,
      input.url,
      input.notes,
      timestamp,
      timestamp,
    ],
  )
  return (await getWishlistItem(id))!
}

export async function deleteWishlistItem(
  id: string,
  participantId: string,
): Promise<void> {
  await exec('DELETE FROM wishlist_items WHERE id = ? AND participant_id = ?', [
    id,
    participantId,
  ])
}

export async function countWishlistItems(
  participantId: string,
): Promise<number> {
  const row = await queryOne<{ count: number }>(
    'SELECT COUNT(*) AS count FROM wishlist_items WHERE participant_id = ?',
    [participantId],
  )
  return Number(row?.count ?? 0)
}
