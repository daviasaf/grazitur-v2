import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import test from 'node:test'
import { decryptWhatsappMessage, encryptWhatsappMessage, validWhatsappWorkerToken, whatsappPhone } from '../server/utils/whatsapp-security.ts'

test('mensagens ficam cifradas e vinculadas à tarefa', () => {
  process.env.GRAZITUR_WHATSAPP_ENCRYPTION_KEY_V1 = randomBytes(32).toString('base64')
  const id = randomUUID()
  const encrypted = encryptWhatsappMessage('Olá, Maria', id)
  assert.ok(!encrypted.includes('Maria'))
  assert.equal(decryptWhatsappMessage(encrypted, id), 'Olá, Maria')
  assert.throws(() => decryptWhatsappMessage(encrypted, randomUUID()))
})

test('programa precisa do segredo exato', () => {
  const token = randomBytes(32).toString('hex')
  process.env.GRAZITUR_WHATSAPP_WORKER_TOKEN = token
  assert.equal(validWhatsappWorkerToken(`Bearer ${token}`), true)
  assert.equal(validWhatsappWorkerToken(`Bearer ${token}x`), false)
  assert.equal(validWhatsappWorkerToken(undefined), false)
})

test('telefones brasileiros válidos recebem DDI uma única vez', () => {
  assert.equal(whatsappPhone('(11) 98765-4321'), '5511987654321')
  assert.equal(whatsappPhone('+55 11 98765-4321'), '5511987654321')
  assert.equal(whatsappPhone('123'), null)
})
