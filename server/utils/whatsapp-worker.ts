import type { H3Event } from 'h3'
import { validWhatsappWorkerToken } from './whatsapp-security'

export function requireWhatsappWorker(event: H3Event) {
  if (!validWhatsappWorkerToken(getHeader(event, 'authorization'))) {
    throw createError({ statusCode: 401, statusMessage: 'Programa não autorizado.' })
  }
}
