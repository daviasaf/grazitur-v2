<script setup lang="ts">
type Contact = { id: number; nome: string; celular?: string | null }
type Job = { id: string; userId: number | null; status: string; createdAt: string; completedAt: string | null; errorCode: string | null }

const { usuarios } = defineProps<{ usuarios: Contact[] }>()
const selectedIds = shallowRef<number[]>([])
const message = shallowRef('')
const search = shallowRef('')
const confirming = shallowRef(false)
const busy = shallowRef(false)
const error = shallowRef('')
const historyError = shallowRef('')
const notice = shallowRef('')
const jobs = shallowRef<Job[]>([])

const contacts = computed(() => usuarios.filter(user => /^\d{10,13}$/.test(String(user.celular || '').replace(/\D/g, '')) && user.nome.toLocaleLowerCase('pt-BR').includes(search.value.toLocaleLowerCase('pt-BR').trim())))
const selected = computed(() => usuarios.filter(user => selectedIds.value.includes(user.id)))
const canReview = computed(() => selected.value.length > 0 && selected.value.length <= 20 && message.value.trim().length > 0 && message.value.trim().length <= 1000)
const names = computed(() => new Map(usuarios.map(user => [user.id, user.nome])))
const statusLabel = (job: Job) => ({ pending: 'Pendente', sending: 'Envio iniciado — confira no WhatsApp', sent: 'Enviado pelo WhatsApp; entrega não confirmada', failed: 'Falhou' }[job.status] || job.status)
const failureLabel = (code: string | null) => ({ invalid_phone: 'Celular inválido', contact_unavailable: 'Contato sem WhatsApp', user_removed: 'Passageiro removido' }[code || ''] || 'Verifique no painel')
const toggle = (id: number) => {
  selectedIds.value = selectedIds.value.includes(id) ? selectedIds.value.filter(value => value !== id) : [...selectedIds.value, id]
  confirming.value = false
}
const loadJobs = async () => {
  try { jobs.value = await $fetch<Job[]>('/api/whatsapp/jobs'); historyError.value = '' } catch { historyError.value = 'Não foi possível carregar o histórico de mensagens.' }
}
const queue = async () => {
  busy.value = true
  error.value = ''
  try {
    const result = await $fetch<{ queued: number }>('/api/whatsapp/jobs', { method: 'POST', body: { userIds: selectedIds.value, message: message.value.trim() } })
    notice.value = `${result.queued} mensagem(ns) adicionada(s) à fila. O programa local precisa estar aberto para enviar.`
    selectedIds.value = []
    message.value = ''
    confirming.value = false
    await loadJobs()
  } catch (cause: any) {
    error.value = cause?.data?.statusMessage || 'Não foi possível criar as mensagens.'
  } finally { busy.value = false }
}

let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { void loadJobs(); timer = setInterval(() => { void loadJobs() }, 10000) })
onUnmounted(() => { if (timer) clearInterval(timer) })
</script>

<template>
  <div class="whatsapp-layout">
    <section class="gt-card p-3 p-md-4">
      <h3 class="h6 fw-bold">1. Escolha os contatos</h3>
      <p class="text-muted small">Selecione até 20 passageiros com celular. Envie apenas para quem espera receber sua mensagem.</p>
      <input v-model="search" class="form-control mb-3" type="search" placeholder="Buscar pelo nome" aria-label="Buscar contatos">
      <div class="whatsapp-contacts">
        <label v-for="user in contacts" :key="user.id" class="whatsapp-contact">
          <input type="checkbox" :checked="selectedIds.includes(user.id)" :disabled="selectedIds.length >= 20 && !selectedIds.includes(user.id)" @change="toggle(user.id)">
          <span><strong>{{ user.nome }}</strong><small>{{ user.celular }}</small></span>
        </label>
        <p v-if="contacts.length === 0" class="text-muted small mb-0">Nenhum contato com celular encontrado.</p>
      </div>
      <p class="small mt-3 mb-0">{{ selected.length }} contato(s) selecionado(s)</p>
    </section>

    <section class="gt-card p-3 p-md-4">
      <h3 class="h6 fw-bold">2. Escreva a mensagem</h3>
      <label class="form-label small" for="whatsapp-message">O mesmo texto será enviado individualmente a cada contato.</label>
      <textarea id="whatsapp-message" v-model="message" class="form-control" rows="7" maxlength="1000" @input="confirming = false"></textarea>
      <p class="text-muted small mt-2">{{ message.length }}/1000 caracteres</p>
      <button v-if="!confirming" class="gt-btn gt-btn-primary" type="button" :disabled="!canReview" @click="confirming = true">Revisar envio</button>
      <div v-else class="whatsapp-review gt-subtle-card p-3">
        <strong>Confirme antes de colocar na fila</strong>
        <p class="small mt-2 mb-1">Destinatários: {{ selected.map(user => user.nome).join(', ') }}</p>
        <p class="whatsapp-preview">{{ message.trim() }}</p>
        <div class="d-flex gap-2 flex-wrap">
          <button class="gt-btn gt-btn-outline" type="button" @click="confirming = false">Editar</button>
          <button class="gt-btn gt-btn-primary" type="button" :disabled="busy || !canReview" @click="queue">{{ busy ? 'Adicionando...' : 'Confirmar e adicionar à fila' }}</button>
        </div>
      </div>
      <p v-if="notice" class="text-success-gt small mt-3" role="status">{{ notice }}</p>
      <p v-if="error" class="text-danger small mt-3" role="alert">{{ error }}</p>
    </section>

    <section class="gt-card p-3 p-md-4 whatsapp-history">
      <div class="d-flex justify-content-between align-items-center gap-2"><h3 class="h6 fw-bold mb-0">Últimas mensagens</h3><button class="gt-btn gt-btn-outline gt-btn-xs" type="button" @click="loadJobs">Atualizar</button></div>
      <p class="text-muted small mt-2">Se o envio ficar iniciado por muito tempo, confira a conversa antes de criar outra mensagem.</p>
      <p v-if="historyError" class="text-danger small" role="alert">{{ historyError }}</p>
      <div v-for="job in jobs" :key="job.id" class="whatsapp-job">
        <span><strong>{{ names.get(job.userId || -1) || 'Passageiro removido' }}</strong><small>{{ new Date(job.createdAt).toLocaleString('pt-BR') }}</small></span>
        <span class="small">{{ statusLabel(job) }}<template v-if="job.status === 'failed'">: {{ failureLabel(job.errorCode) }}</template></span>
      </div>
      <p v-if="jobs.length === 0" class="text-muted small mb-0">Nenhuma mensagem registrada.</p>
    </section>
  </div>
</template>

<style scoped>
.whatsapp-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; }
.whatsapp-history { grid-column: 1 / -1; }
.whatsapp-contacts { max-height: 360px; overflow-y: auto; }
.whatsapp-contact, .whatsapp-job { display: flex; align-items: center; gap: .75rem; padding: .7rem 0; border-bottom: 1px solid var(--bs-border-color, #dee2e6); }
.whatsapp-contact { cursor: pointer; }
.whatsapp-contact span, .whatsapp-job span:first-child { display: flex; flex-direction: column; min-width: 0; }
.whatsapp-contact small, .whatsapp-job small { color: var(--bs-secondary-color, #6c757d); }
.whatsapp-job { justify-content: space-between; }
.whatsapp-preview { white-space: pre-wrap; overflow-wrap: anywhere; }
@media (max-width: 767px) { .whatsapp-layout { grid-template-columns: 1fr; } .whatsapp-history { grid-column: auto; } }
</style>
