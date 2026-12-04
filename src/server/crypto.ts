import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual as nodeTimingSafeEqual,
} from 'node:crypto'
import { getSessionSecret } from './env'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12
const KEY_CONTEXT = 'secret-friend-draw-key-v1'

let cachedKey: Buffer | null = null

function decodeKey(value: string): Buffer {
  const trimmed = value.trim()
  const buffer = /^[0-9a-f]{64}$/i.test(trimmed)
    ? Buffer.from(trimmed, 'hex')
    : Buffer.from(trimmed, 'base64')

  if (buffer.length !== 32) {
    throw new Error(
      'DRAW_ENCRYPTION_KEY inválida. Use uma chave de 32 bytes em base64 ou 64 caracteres hexadecimais.',
    )
  }

  return buffer
}

function getDrawKey(): Buffer {
  if (cachedKey) return cachedKey

  const explicit = process.env.DRAW_ENCRYPTION_KEY?.trim()
  if (explicit) {
    cachedKey = decodeKey(explicit)
    return cachedKey
  }

  cachedKey = scryptSync(getSessionSecret(), KEY_CONTEXT, 32)
  return cachedKey
}

export interface EncryptedSecret {
  ciphertext: string
  iv: string
  tag: string
}

export function encryptSecret(value: string): EncryptedSecret {
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, getDrawKey(), iv)
  const ciphertext = Buffer.concat([
    cipher.update(value, 'utf8'),
    cipher.final(),
  ])
  const tag = cipher.getAuthTag()

  return {
    ciphertext: ciphertext.toString('base64url'),
    iv: iv.toString('base64url'),
    tag: tag.toString('base64url'),
  }
}

export function decryptSecret(secret: EncryptedSecret): string {
  const decipher = createDecipheriv(
    ALGORITHM,
    getDrawKey(),
    Buffer.from(secret.iv, 'base64url'),
  )
  decipher.setAuthTag(Buffer.from(secret.tag, 'base64url'))

  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(secret.ciphertext, 'base64url')),
    decipher.final(),
  ])

  return plaintext.toString('utf8')
}

export function hashSecret(value: string): string {
  return createHmac('sha256', getDrawKey()).update(value).digest('base64url')
}

export function timingSafeEqualText(left: string, right: string): boolean {
  const leftHash = createHash('sha256').update(left).digest()
  const rightHash = createHash('sha256').update(right).digest()
  return nodeTimingSafeEqual(leftHash, rightHash)
}

export function signValue(value: string): string {
  return createHmac('sha256', getSessionSecret())
    .update(value)
    .digest('base64url')
}

export function safeCompare(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  if (leftBuffer.length !== rightBuffer.length) return false
  return nodeTimingSafeEqual(leftBuffer, rightBuffer)
}
