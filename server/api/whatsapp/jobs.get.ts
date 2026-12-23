import { prisma } from '../../utils/prisma'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  return await prisma.turismoWhatsappOutbox.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { id: true, userId: true, status: true, createdAt: true, claimedAt: true, completedAt: true, errorCode: true }
  })
})
