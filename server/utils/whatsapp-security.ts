import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto'

const prefix = 'grazitur-wa.v1'

function key() {
  const value = Buffer.from(process.env.GRAZITUR_WHATSAPP_ENCRYPTION_KEY_V1 || '', 'base64')
  if (value.length !== 32) throw Object.assign(new Error('Chave do WhatsApp não configurada.'), { statusCode: 503 })
  return value
}

export function encryptWhatsappMessage(message: string, id: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  cipher.setAAD(Buffer.from(`grazitur|whatsapp|${id}`))
  const data = Buffer.concat([cipher.update(message, 'utf8'), cipher.final()])
  return `${prefix}.${iv.toString('base64url')}.${data.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}`
}

export function decryptWhatsappMessage(envelope: string, id: string) {
  const parts = envelope.split('.')
  if (parts.length !== 5 || `${parts[0]}.${parts[1]}` !== prefix) throw new Error('Mensagem protegida inválida.')
  const iv = Buffer.from(parts[2]!, 'base64url')
  const tag = Buffer.from(parts[4]!, 'base64url')
  if (iv.length !== 12 || tag.length !== 16) throw new Error('Mensagem protegida inválida.')
  const decipher = createDecipheriv('aes-256-gcm', key(), iv)
  decipher.setAAD(Buffer.from(`grazitur|whatsapp|${id}`))
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(Buffer.from(parts[3]!, 'base64url')), decipher.final()]).toString('utf8')
}

export function validWhatsappWorkerToken(header: string | undefined) {
  const expected = process.env.GRAZITUR_WHATSAPP_WORKER_TOKEN || ''
  if (expected.length < 32 || !header?.startsWith('Bearer ')) return false
  const actual = header.slice(7)
  return timingSafeEqual(createHash('sha256').update(actual).digest(), createHash('sha256').update(expected).digest())
}

export function whatsappPhone(value: unknown) {
  const digits = String(value || '').replace(/\D/g, '')
  const national = digits.startsWith('55') && (digits.length === 12 || digits.length === 13) ? digits.slice(2) : digits
  return (national.length === 10 || national.length === 11) && !/^0/.test(national) ? `55${national}` : null
}
