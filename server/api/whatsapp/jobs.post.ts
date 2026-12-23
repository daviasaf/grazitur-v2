import { randomUUID } from 'node:crypto'
import * as z from 'zod'
import { prisma } from '../../utils/prisma'
import { getPlainPersonalData } from '../../utils/pii-security'
import { encryptWhatsappMessage, whatsappPhone } from '../../utils/whatsapp-security'

const inputSchema = z.object({
  userIds: z.array(z.number().int().positive()).min(1).max(20).refine(ids => new Set(ids).size === ids.length),
  message: z.string().trim().min(1).max(1000)
})

export default defineEventHandler(async (event) => {
  const origin = getHeader(event, 'origin')
  let originHost = ''
  try { originHost = origin ? new URL(origin).host : '' } catch { /* rejeitar abaixo */ }
  if ((origin && originHost !== getRequestURL(event).host) || getHeader(event, 'sec-fetch-site') === 'cross-site') {
    throw createError({ statusCode: 403, statusMessage: 'Origem não autorizada.' })
  }
  const parsed = inputSchema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Selecione até 20 contatos e escreva uma mensagem de até 1000 caracteres.' })
  const { userIds, message } = parsed.data
  const users = await prisma.user.findMany({ where: { id: { in: userIds } } })
  if (users.length !== userIds.length || users.some(user => !whatsappPhone(getPlainPersonalData(user).celular))) {
    throw createError({ statusCode: 400, statusMessage: 'Um dos contatos não existe ou não possui celular válido.' })
  }
  const data = userIds.map((userId) => {
    const id = randomUUID()
    return { id, userId, messageCiphertext: encryptWhatsappMessage(message, id) }
  })
  await prisma.turismoWhatsappOutbox.createMany({ data })
  return { queued: data.length }
})
