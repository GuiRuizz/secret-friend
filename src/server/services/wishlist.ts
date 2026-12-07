import type { WishlistItemDto } from '#/lib/types'
import { toWishlistItemDto } from '../dto'
import { getMessageByPublicToken } from '../repositories/messages'
import {
  countWishlistItems,
  deleteWishlistItem as deleteWishlistItemRecord,
  getWishlistItem,
  insertWishlistItem,
  listWishlistItems,
} from '../repositories/wishlist'

export const MAX_WISHLIST_ITEMS = 50

async function resolveGiverId(token: string): Promise<string> {
  const context = await getMessageByPublicToken(token)
  if (!context) {
    throw new Error('Link inválido ou expirado. Abra o link que você recebeu no WhatsApp.')
  }
  return context.giverId
}

function normalizeUrl(value: string | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new Error('Link inválido. Use um endereço começando com http:// ou https://.')
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Link inválido. Use um endereço começando com http:// ou https://.')
  }

  return parsed.toString()
}

export async function addWishlistItemForToken(input: {
  token: string
  title: string
  url?: string
  notes?: string
}): Promise<WishlistItemDto> {
  const giverId = await resolveGiverId(input.token)
  const count = await countWishlistItems(giverId)
  if (count >= MAX_WISHLIST_ITEMS) {
    throw new Error(
      `Limite de ${MAX_WISHLIST_ITEMS} desejos por participante atingido.`,
    )
  }

  const title = input.title.trim()
  if (!title) {
    throw new Error('Dê um nome ao presente que você gostaria de ganhar.')
  }

  const record = await insertWishlistItem({
    participantId: giverId,
    title: title.slice(0, 120),
    url: normalizeUrl(input.url),
    notes: (input.notes?.trim() ?? '').slice(0, 300),
  })

  return toWishlistItemDto(record)
}

export async function deleteWishlistItemForToken(
  token: string,
  itemId: string,
): Promise<{ ok: true }> {
  const giverId = await resolveGiverId(token)
  const item = await getWishlistItem(itemId)
  if (!item || item.participantId !== giverId) {
    throw new Error('Desejo não encontrado.')
  }

  await deleteWishlistItemRecord(itemId, giverId)
  return { ok: true }
}

export async function listWishlistForParticipant(
  participantId: string,
): Promise<Array<WishlistItemDto>> {
  return (await listWishlistItems(participantId)).map(toWishlistItemDto)
}
