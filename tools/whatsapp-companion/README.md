# Programa local do WhatsApp

O painel publicado cria uma tarefa individual por contato. Este programa consulta a fila por HTTPS e usa a sessão do WhatsApp Web deste computador. Não abre porta de entrada.

## Preparação

1. Na Vercel, configure `GRAZITUR_WHATSAPP_ENCRYPTION_KEY_V1` com 32 bytes aleatórios em Base64 e `GRAZITUR_WHATSAPP_WORKER_TOKEN` com um segredo aleatório de pelo menos 32 caracteres. Preserve os valores; perder a chave impede ler mensagens pendentes.
2. Aplique a migration `turismo_whatsapp_outbox` ao projeto Supabase `form-app` antes de publicar as rotas. A migration não modifica tabelas do Portal Águia.
3. Nesta pasta, rode `npm ci`, copie `.env.example` para `.env` e coloque nele o **mesmo token** da Vercel. O arquivo `.env` e a sessão do WhatsApp são ignorados pelo Git.
4. Rode `npm start`, leia o QR no terminal e mantenha o programa aberto enquanto houver tarefas. Use a aba **Mensagens** do painel para selecionar contatos, revisar e confirmar.

O programa envia uma tarefa por vez. Se uma tentativa ficar como **Envio iniciado**, confira a conversa no WhatsApp antes de criar outra tarefa; a fila não repete automaticamente uma tentativa incerta. Não use a mesma sessão em dois programas simultâneos. O envio depende de uma versão funcional do WhatsApp Web e do seu consentimento para contatar cada destinatário.

No Ubuntu com Brave instalado via Snap, o programa usa esse navegador para manter o sandbox do Chromium ativo. A sessão fica em `~/snap/brave/common/grazitur-whatsapp/session`. Sem Brave Snap, ele usa o navegador do Puppeteer e guarda a sessão em `~/.config/grazitur-whatsapp/session`. Se o Chromium apresentar o erro **No usable sandbox**, instale um navegador com perfil AppArmor apropriado ou configure o perfil conforme a [documentação do Chromium](https://chromium.googlesource.com/chromium/src/+/main/docs/security/apparmor-userns-restrictions.md). Não desative o sandbox do navegador.
