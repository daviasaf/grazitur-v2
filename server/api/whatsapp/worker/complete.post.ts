import * as z from 'zod'
import { prisma } from '../../../utils/prisma'
import { requireWhatsappWorker } from '../../../utils/whatsapp-worker'

const inputSchema = z.object({
  id: z.string().uuid(),
  claimId: z.string().uuid(),
  status: z.enum(['sent', 'failed']),
  errorCode: z.literal('contact_unavailable').optional()
})

export default defineEventHandler(async (event) => {
  requireWhatsappWorker(event)
  const parsed = inputSchema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Resultado inválido.' })
  const { id, claimId, status, errorCode } = parsed.data
  if (status === 'failed' && errorCode !== 'contact_unavailable') throw createError({ statusCode: 400, statusMessage: 'Motivo da falha obrigatório.' })
  const result = await prisma.turismoWhatsappOutbox.updateMany({
    where: { id, claimId, status: 'sending' },
    data: { status, errorCode: status === 'failed' ? errorCode : null, completedAt: new Date() }
  })
  if (result.count !== 1) throw createError({ statusCode: 409, statusMessage: 'Tarefa não encontrada ou já concluída.' })
  return { success: true }
})
