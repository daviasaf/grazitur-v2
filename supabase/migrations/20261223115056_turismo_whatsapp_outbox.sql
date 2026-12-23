create table public.turismo_whatsapp_outbox (
  id uuid primary key,
  user_id integer references public.turismo_users(id) on delete set null,
  message_ciphertext text not null,
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  claim_id uuid,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  completed_at timestamptz,
  error_code text check (error_code in ('invalid_phone', 'contact_unavailable', 'user_removed'))
);

create index turismo_whatsapp_outbox_pending_idx
  on public.turismo_whatsapp_outbox (created_at, id) where status = 'pending';
create index turismo_whatsapp_outbox_created_at_idx
  on public.turismo_whatsapp_outbox (created_at desc);

alter table public.turismo_whatsapp_outbox enable row level security;
revoke all on public.turismo_whatsapp_outbox from anon, authenticated;
