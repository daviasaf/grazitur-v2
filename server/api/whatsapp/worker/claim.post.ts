import { randomUUID } from 'node:crypto'
import { prisma } from '../../../utils/prisma'
import { getPlainPersonalData } from '../../../utils/pii-security'
import { decryptWhatsappMessage, whatsappPhone } from '../../../utils/whatsapp-security'
import { requireWhatsappWorker } from '../../../utils/whatsapp-worker'

type Claimed = { id: string; user_id: number | null; message_ciphertext: string; claim_id: string }

export default defineEventHandler(async (event) => {
  requireWhatsappWorker(event)
  setResponseHeader(event, 'cache-control', 'no-store')
  const claimId = randomUUID()
  const claimed = await prisma.$queryRaw<Claimed[]>`
    update public.turismo_whatsapp_outbox
       set status = 'sending', claim_id = ${claimId}::uuid, claimed_at = now()
     where id = (
       select id from public.turismo_whatsapp_outbox
        where status = 'pending'
        order by created_at, id
        for update skip locked
        limit 1
     )
     returning id, user_id, message_ciphertext, claim_id
  `
  const job = claimed[0]
  if (!job) return null
  const user = job.user_id ? await prisma.user.findUnique({ where: { id: job.user_id } }) : null
  if (!user) {
    await prisma.turismoWhatsappOutbox.update({ where: { id: job.id }, data: { status: 'failed', errorCode: 'user_removed', completedAt: new Date() } })
    return null
  }
  const phone = whatsappPhone(getPlainPersonalData(user).celular)
  if (!phone) {
    await prisma.turismoWhatsappOutbox.update({ where: { id: job.id }, data: { status: 'failed', errorCode: 'invalid_phone', completedAt: new Date() } })
    return null
  }
  return { id: job.id, claimId: job.claim_id, phone, message: decryptWhatsappMessage(job.message_ciphertext, job.id) }
})
