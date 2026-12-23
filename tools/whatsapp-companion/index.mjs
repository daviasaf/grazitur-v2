import whatsapp from 'whatsapp-web.js'
import qrcode from 'qrcode-terminal'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const { Client, LocalAuth } = whatsapp

const apiUrl = (process.env.GRAZITUR_WHATSAPP_API_URL || 'https://grazitur.vercel.app').replace(/\/$/, '')
const token = process.env.GRAZITUR_WHATSAPP_WORKER_TOKEN || ''
if (!apiUrl.startsWith('https://') || token.length < 32 || token.startsWith('COLE_')) {
  throw new Error('Configure URL HTTPS e token no arquivo .env antes de iniciar.')
}

// O Brave instalado via Snap já tem permissão AppArmor para o sandbox do Chromium.
// Seu perfil precisa ficar numa pasta acessível ao Snap.
const braveSnap = '/snap/bin/brave'
const useBraveSnap = existsSync(braveSnap)
const sessionPath = useBraveSnap
  ? join(homedir(), 'snap', 'brave', 'common', 'grazitur-whatsapp')
  : join(homedir(), '.config', 'grazitur-whatsapp', 'session')
const client = new Client({
  authStrategy: new LocalAuth({ dataPath: sessionPath }),
  ...(useBraveSnap ? { puppeteer: { executablePath: braveSnap, args: ['--disable-extensions'] } } : {})
})
let ready = false

client.on('qr', code => {
  console.log('Leia o QR abaixo com o WhatsApp do administrador:')
  qrcode.generate(code, { small: true })
})
client.on('ready', () => { ready = true; console.log('WhatsApp conectado. Aguardando mensagens aprovadas no painel.') })
client.on('disconnected', () => { ready = false; console.error('WhatsApp desconectado. Reinicie o programa se necessário.') })
client.on('auth_failure', () => { ready = false; console.error('Falha de autenticação do WhatsApp.') })

async function request(path, body = {}) {
  const response = await fetch(`${apiUrl}/api/whatsapp/worker/${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body)
  })
  if (!response.ok) throw new Error(`API retornou HTTP ${response.status} em ${path}.`)
  return response.json()
}

async function poll() {
  if (!ready) return
  const job = await request('claim')
  if (!job) return
  try {
    const contact = await client.getNumberId(job.phone)
    if (!contact) {
      await request('complete', { id: job.id, claimId: job.claimId, status: 'failed', errorCode: 'contact_unavailable' })
      console.log('Contato não encontrado no WhatsApp; tarefa marcada como falha.')
      return
    }
    const sent = await client.sendMessage(contact._serialized, job.message, { waitUntilMsgSent: true })
    if (!sent?.id) throw new Error('O WhatsApp não confirmou o envio.')
    await request('complete', { id: job.id, claimId: job.claimId, status: 'sent' })
    console.log('Mensagem enviada e registrada no painel.')
  } catch {
    // shortcut: uma falha após a tentativa de envio pode ter entregue a mensagem; conferir manualmente antes de reenviar.
    ready = false
    console.error('Tarefa com estado incerto. Confira a conversa e o painel antes de qualquer novo envio.')
    console.error('O processamento foi pausado. Reinicie o programa somente após conferir essa conversa.')
  }
}

async function loop() {
  while (true) {
    try { await poll() } catch (error) { console.error(`Consulta à fila falhou: ${error.message}`) }
    await new Promise(resolve => setTimeout(resolve, 5000))
  }
}

void loop()
void client.initialize()
