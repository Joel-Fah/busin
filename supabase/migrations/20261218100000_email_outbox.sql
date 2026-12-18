-- Sending email (ADR 0030): an outbox, filled in the same transaction as the event, drained every minute by the
-- send-email Edge Function through Resend. The cost rules live here, so no caller can skip them:
--   * push first: only the emails ADR 0030 lists are queued (an installment accepted stays push only, an installment
--     reminder is emailed once, three days before);
--   * one email per event: a unique dedupe key, and the row id as Resend's idempotency key;
--   * a daily budget and a kill switch (private.email_settings), essential emails first, at most N non-essential
--     emails per person per day;
--   * addresses that bounced or complained are never written to again.
-- First batch: subscription decisions (23, 24, 25), installments (26 due, 27 refused), invitations (1, 31) and account
-- deletion (33, 34). Numbers are from the email list (docs/guides/emails.md).

-- ---------------------------------------------------------------- settings

create table private.email_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default true,
  -- Resend's free plan allows 100 a day; keep a margin for test sends.
  daily_budget int not null default 90 check (daily_budget between 0 and 100000),
  per_person_daily int not null default 3 check (per_person_daily between 0 and 50)
);
insert into private.email_settings default values;
alter table private.email_settings enable row level security;
alter table private.email_settings force row level security;
revoke all on private.email_settings from public, anon, authenticated;

-- ---------------------------------------------------------------- outbox

create table private.email_outbox (
  id bigint generated always as identity primary key,
  kind text not null check (kind in (
    'invite', 'subscription_approved', 'subscription_rejected', 'subscription_stopped', 'subscription_restored',
    'installment_due', 'installment_rejected', 'deletion_requested', 'account_deleted')),
  -- essential: access, money decisions, legal; useful: reminders; digest: summaries (later).
  priority text not null check (priority in ('essential', 'useful', 'digest')),
  school_id uuid references public.schools (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  -- Only when there is no profile to read it from at sending time (an invite) or it will be erased (a deletion).
  -- Cleared once sent.
  to_email text check (to_email is null or (char_length(to_email) <= 254 and to_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  locale text not null default 'en' check (locale in ('en', 'fr')),
  ref_id uuid,
  -- What the email needs that may be gone when it is sent (an erased account). Cleared once sent.
  payload jsonb,
  dedupe_key text not null unique check (char_length(dedupe_key) <= 200),
  status text not null default 'queued' check (status in ('queued', 'sent', 'skipped', 'failed')),
  attempts int not null default 0,
  claimed_at timestamptz,
  last_error text check (char_length(last_error) <= 300),
  provider_id text check (char_length(provider_id) <= 100),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  -- Someone to send to while it waits; the address is cleared once it is done.
  constraint email_outbox_recipient check (status <> 'queued' or user_id is not null or to_email is not null)
);
alter table private.email_outbox enable row level security;
alter table private.email_outbox force row level security;
revoke all on private.email_outbox from public, anon, authenticated;
create index email_outbox_queued_idx on private.email_outbox (id) where status = 'queued';
create index email_outbox_sent_idx on private.email_outbox (sent_at) where status = 'sent';
create index email_outbox_user_idx on private.email_outbox (user_id, sent_at) where user_id is not null;
create index email_outbox_provider_idx on private.email_outbox (provider_id) where provider_id is not null;

create table private.email_suppressions (
  email text primary key check (email = lower(email) and char_length(email) <= 254),
  reason text not null check (reason in ('bounced', 'complained')),
  created_at timestamptz not null default now()
);
alter table private.email_suppressions enable row level security;
alter table private.email_suppressions force row level security;
revoke all on private.email_suppressions from public, anon, authenticated;

-- The person's language: the one of their most recent device, else English. Profiles have no language yet.
create function private.email_locale(p_user uuid) returns text
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    (select case when t.locale ilike 'fr%' then 'fr' else 'en' end
     from public.device_tokens t where t.user_id = p_user order by t.last_seen_at desc nulls last limit 1),
    (select o.locale from private.email_outbox o where o.user_id = p_user order by o.id desc limit 1),
    'en');
$$;
revoke execute on function private.email_locale(uuid) from public;

-- ---------------------------------------------------------------- what queues an email

-- Push events that also deserve an email. Runs on the push outbox, so every place that already tells a student by push
-- (decisions, revocations, reminders) queues the email in the same transaction, without repeating that logic.
create function private.queue_email_from_push() returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_priority text := 'essential';
  v_part uuid;
  v_today date;
begin
  v_kind := case new.kind
    when 'subscription_approved' then 'subscription_approved'
    when 'subscription_rejected' then 'subscription_rejected'
    when 'subscription_revoked' then 'subscription_stopped'
    when 'subscription_restored' then 'subscription_restored'
    when 'installment_due' then 'installment_due'
    when 'installment_rejected' then 'installment_rejected'
    else null end; -- installment_paid and the bus alerts stay push only
  if v_kind is null or new.ref_id is null then
    return new;
  end if;

  if v_kind = 'installment_due' then
    -- Only the reminder three days before; the one on the day stays push only.
    select (now() at time zone sc.timezone)::date into v_today from public.schools sc where sc.id = new.school_id;
    select i.id into v_part from public.subscription_installments i
    where i.subscription_id = new.ref_id and i.reminded_on = v_today and i.due_date - v_today = 3
    order by i.seq limit 1;
    if v_part is null then
      return new;
    end if;
    v_priority := 'useful';
  elsif v_kind = 'installment_rejected' then
    select i.id into v_part from public.subscription_installments i
    where i.subscription_id = new.ref_id and i.status = 'rejected'
    order by i.reviewed_at desc nulls last limit 1;
    if v_part is null then
      return new;
    end if;
  end if;

  insert into private.email_outbox (kind, priority, school_id, user_id, locale, ref_id, payload, dedupe_key)
  values (v_kind, v_priority, new.school_id, new.user_id, private.email_locale(new.user_id), new.ref_id,
          case when v_part is null then null else jsonb_build_object('installmentId', v_part) end,
          'push:' || new.id)
  on conflict (dedupe_key) do nothing;
  return new;
end;
$$;
revoke execute on function private.queue_email_from_push() from public;

create trigger notification_outbox_email
  after insert on private.notification_outbox
  for each row execute function private.queue_email_from_push();

-- An invitation, new or sent again (each sending renews created_at).
create function private.queue_invite_email() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.created_at = old.created_at then
    return new;
  end if;
  insert into private.email_outbox (kind, priority, school_id, to_email, locale, payload, dedupe_key)
  values ('invite', 'essential', new.school_id, new.email,
          case when new.invited_by is null then 'en' else private.email_locale(new.invited_by) end,
          jsonb_build_object('role', new.role, 'invitedBy', new.invited_by, 'expiresAt', new.expires_at),
          'invite:' || new.email || ':' || extract(epoch from new.created_at)::bigint)
  on conflict (dedupe_key) do nothing;
  return new;
end;
$$;
revoke execute on function private.queue_invite_email() from public;

create trigger staff_invites_email
  after insert or update of created_at on public.staff_invites
  for each row execute function private.queue_invite_email();

-- Deletion asked (by the person or scheduled by BusIn), and the account erased. The erasure clears the address and the
-- devices, so what the last email needs is kept on its row (and cleared once sent).
create function private.queue_deletion_email() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if old.deletion_due_at is null and new.deletion_due_at is not null and new.deleted_at is null then
    insert into private.email_outbox (kind, priority, school_id, user_id, locale, payload, dedupe_key)
    values ('deletion_requested', 'essential', new.school_id, new.id, private.email_locale(new.id),
            jsonb_build_object('requestedAt', new.deletion_requested_at, 'dueAt', new.deletion_due_at,
                               'askedBy', coalesce(new.deletion_by, 'self')),
            'deletion_requested:' || new.id || ':' || extract(epoch from new.deletion_requested_at)::bigint)
    on conflict (dedupe_key) do nothing;
  elsif old.deleted_at is null and new.deleted_at is not null and old.email !~ '@deleted\.invalid$' then
    insert into private.email_outbox (kind, priority, school_id, user_id, to_email, locale, payload, dedupe_key)
    values ('account_deleted', 'essential', old.school_id, old.id, old.email,
            coalesce((select o.locale from private.email_outbox o where o.user_id = old.id order by o.id desc limit 1), 'en'),
            jsonb_build_object('role', old.role, 'requestedAt', coalesce(old.deletion_requested_at, new.deleted_at),
                               'askedBy', coalesce(old.deletion_by, 'self'), 'erasedAt', new.deleted_at),
            'account_deleted:' || old.id)
    on conflict (dedupe_key) do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function private.queue_deletion_email() from public;

create trigger profiles_deletion_email
  after update of deletion_due_at, deleted_at on public.profiles
  for each row execute function private.queue_deletion_email();

-- ---------------------------------------------------------------- what the sender reads

-- Everything an email shows, read when it is sent (so it is current), as the templates name it.
create function private.email_data(p_row private.email_outbox) returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_school public.schools;
  v_data jsonb;
  v_sub record;
  v_part public.subscription_installments;
  v_role text;
begin
  select * into v_school from public.schools where id = p_row.school_id;
  v_data := jsonb_build_object('school', v_school.name, 'timeZone', coalesce(v_school.timezone, 'UTC'),
                               'currency', coalesce(v_school.currency, 'XAF'));

  if p_row.kind like 'subscription_%' or p_row.kind like 'installment_%' then
    select s.*, se.name::text as semester_name, se.year as semester_year, se.start_date, se.end_date, st.name as stop_name
    into v_sub
    from public.subscriptions s
    join public.semesters se on se.id = s.semester_id
    join public.stops st on st.id = s.stop_id
    where s.id = p_row.ref_id;
    if not found then
      return null;
    end if;
    v_data := v_data || jsonb_build_object(
      'semester', jsonb_build_object('name', v_sub.semester_name, 'year', v_sub.semester_year),
      'billing', coalesce(v_sub.billing_period, 'semester'),
      'startsOn', coalesce(v_sub.period_start, v_sub.start_date),
      'endsOn', coalesce(v_sub.period_end, v_sub.end_date),
      'stop', v_sub.stop_name,
      'paymentMode', coalesce(v_sub.payment_mode, 'full'),
      'amount', v_sub.amount_xaf,
      'sentAt', v_sub.created_at,
      'decidedAt', coalesce(v_sub.reviewed_at, v_sub.updated_at),
      'reason', v_sub.review_note,
      'changedAt', coalesce(
        (select e.created_at from public.subscription_events e where e.subscription_id = v_sub.id
           and e.action = case p_row.kind when 'subscription_stopped' then 'revoked' else 'reinstated' end
         order by e.created_at desc limit 1),
        v_sub.updated_at),
      'stoppedAt', (select e.created_at from public.subscription_events e
                    where e.subscription_id = v_sub.id and e.action = 'revoked' order by e.created_at desc limit 1));
  end if;

  if p_row.kind like 'installment_%' then
    select * into v_part from public.subscription_installments where id = (p_row.payload ->> 'installmentId')::uuid;
    if not found then
      return null;
    end if;
    v_data := v_data || jsonb_build_object(
      'part', v_part.seq, 'percent', v_part.percent, 'amountXaf', v_part.amount_xaf, 'dueDate', v_part.due_date,
      'daysLeft', v_part.due_date - (now() at time zone coalesce(v_school.timezone, 'UTC'))::date,
      'note', v_part.review_note,
      'sentAt', (select max(r.sent_at) from public.installment_receipts r where r.installment_id = v_part.id and r.proof_path is not null),
      'decidedAt', v_part.reviewed_at,
      'plan', (select jsonb_agg(jsonb_build_object('seq', i.seq, 'amountXaf', i.amount_xaf, 'dueDate', i.due_date, 'status', i.status) order by i.seq)
               from public.subscription_installments i where i.subscription_id = v_part.subscription_id));
  end if;

  if p_row.kind = 'invite' then
    v_data := v_data || jsonb_build_object(
      'role', p_row.payload ->> 'role',
      'email', p_row.to_email,
      'expiresAt', p_row.payload -> 'expiresAt',
      'invitedBy', (select p.full_name from public.profiles p where p.id = (p_row.payload ->> 'invitedBy')::uuid and p.deleted_at is null));
  end if;

  if p_row.kind in ('deletion_requested', 'account_deleted') then
    select p.role::text into v_role from public.profiles p where p.id = p_row.user_id;
    v_data := v_data || p_row.payload || jsonb_build_object(
      'role', coalesce(p_row.payload ->> 'role', v_role),
      'askedBy', case when p_row.payload ->> 'askedBy' = 'platform' then 'busin' else 'self' end);
  end if;

  return v_data;
end;
$$;
revoke execute on function private.email_data(private.email_outbox) from public;

-- The sender's claim: applies the switch, the budget, the per-person limit and the suppressions, then hands out the
-- emails to send now, essential first. A claimed row is not handed out again for 10 minutes (the send's own retry
-- window); a row tried 5 times is given up.
create function public.claim_emails(p_limit int default 20)
returns table (id bigint, kind text, to_email text, locale text, data jsonb)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_settings private.email_settings;
  v_left int;
begin
  select * into v_settings from private.email_settings;
  if not coalesce(v_settings.enabled, false) then
    return;
  end if;

  -- Rows that must not go: a bounced or complained address, an erased account (except its last email), a deletion
  -- cancelled before its email went, a source that no longer exists.
  update private.email_outbox o
  set status = 'skipped', last_error = 'suppressed', to_email = null, payload = null
  where o.status = 'queued'
    and lower(coalesce(o.to_email, (select p.email from public.profiles p where p.id = o.user_id)))
        in (select s.email from private.email_suppressions s);
  update private.email_outbox o
  set status = 'skipped', last_error = 'account erased', to_email = null, payload = null
  where o.status = 'queued' and o.kind <> 'account_deleted'
    and exists (select 1 from public.profiles p where p.id = o.user_id and p.deleted_at is not null);
  update private.email_outbox o
  set status = 'skipped', last_error = 'deletion cancelled', payload = null
  where o.status = 'queued' and o.kind = 'deletion_requested'
    and not exists (select 1 from public.profiles p where p.id = o.user_id and p.deletion_due_at is not null);
  update private.email_outbox o
  set status = 'failed', to_email = null, payload = null
  where o.status = 'queued' and o.attempts >= 5;

  v_left := v_settings.daily_budget - (select count(*) from private.email_outbox o
                                       where o.status = 'sent' and o.sent_at >= date_trunc('day', now()));
  if v_left <= 0 then
    return;
  end if;

  return query
  with candidates as (
    select o.id
    from private.email_outbox o
    where o.status = 'queued'
      and (o.claimed_at is null or o.claimed_at < now() - interval '10 minutes')
      and (o.priority = 'essential' or o.user_id is null
           or (select count(*) from private.email_outbox x
               where x.user_id = o.user_id and x.priority <> 'essential' and x.status = 'sent'
                 and x.sent_at >= date_trunc('day', now())) < v_settings.per_person_daily)
    order by case o.priority when 'essential' then 0 when 'useful' then 1 else 2 end, o.id
    limit least(greatest(coalesce(p_limit, 20), 1), 100, v_left)
    for update skip locked
  ), bumped as (
    update private.email_outbox o
    set attempts = o.attempts + 1, claimed_at = now()
    from candidates c
    where o.id = c.id
    returning o.*
  )
  select b.id, b.kind,
         coalesce(b.to_email, (select p.email from public.profiles p where p.id = b.user_id)),
         b.locale,
         private.email_data(b)
  from bumped b
  order by b.id;
end;
$$;

-- The result of one send: sent (with Resend's id), failed for good, or failed for now (tried again later).
create function public.complete_email(p_id bigint, p_provider_id text default null, p_error text default null, p_final boolean default false)
returns void
language sql security definer
set search_path = ''
as $$
  update private.email_outbox
  set status = case when p_error is null then 'sent' when p_final then 'failed' else 'queued' end,
      sent_at = case when p_error is null then now() else null end,
      provider_id = coalesce(left(p_provider_id, 100), provider_id),
      last_error = left(p_error, 300),
      claimed_at = case when p_error is null or p_final then claimed_at else null end,
      to_email = case when p_error is null or p_final then null else to_email end,
      payload = case when p_error is null or p_final then null else payload end
  where id = p_id and status = 'queued';
$$;

-- Resend's webhook: an address bounced or complained. Never write to it again.
create function public.suppress_email(p_email text, p_reason text, p_provider_id text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_email is null or char_length(p_email) > 254 or p_reason not in ('bounced', 'complained') then
    raise exception 'invalid suppression' using errcode = '22023';
  end if;
  insert into private.email_suppressions (email, reason) values (lower(trim(p_email)), p_reason)
  on conflict (email) do nothing;
  if p_provider_id is not null then
    update private.email_outbox set last_error = p_reason where provider_id = p_provider_id;
  end if;
end;
$$;

revoke execute on function public.claim_emails(int) from public, anon, authenticated;
revoke execute on function public.complete_email(bigint, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.suppress_email(text, text, text) from public, anon, authenticated;
grant execute on function public.claim_emails(int) to service_role;
grant execute on function public.complete_email(bigint, text, text, boolean) to service_role;
grant execute on function public.suppress_email(text, text, text) to service_role;

-- ---------------------------------------------------------------- the schedule

-- Every minute, when something is queued and sending is on, call send-email (Vault email_url and email_secret, as push
-- does). A project without them (local development) does nothing.
create function private.dispatch_email()
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'email_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'email_secret';
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then
    return;
  end if;
  if not (select enabled from private.email_settings)
     or not exists (select 1 from private.email_outbox where status = 'queued') then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-email-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
end;
$$;
revoke execute on function private.dispatch_email() from public;

select cron.schedule('busin-send-email', '* * * * *', $$select private.dispatch_email()$$);

-- Old rows go: sent or skipped after 90 days, failed after 180. Suppressions stay.
select cron.schedule('busin-prune-email', '35 3 * * *', $$
  delete from private.email_outbox where status in ('sent', 'skipped') and created_at < now() - interval '90 days';
  delete from private.email_outbox where status = 'failed' and created_at < now() - interval '180 days';
$$);

-- ---------------------------------------------------------------- the platform console

-- Email in system health: what went today and this month against the budget, what waits, what failed, how many
-- addresses are suppressed. Counts only, no addresses.
create function public.platform_email_health()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Platform admin access required' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object(
      'enabled', s.enabled,
      'daily_budget', s.daily_budget,
      'sent_today', (select count(*) from private.email_outbox o where o.status = 'sent' and o.sent_at >= date_trunc('day', now())),
      'sent_month', (select count(*) from private.email_outbox o where o.status = 'sent' and o.sent_at >= date_trunc('month', now())),
      'waiting', (select count(*) from private.email_outbox o where o.status = 'queued'),
      'failed_7d', (select count(*) from private.email_outbox o where o.status = 'failed' and o.created_at > now() - interval '7 days'),
      'suppressed', (select count(*) from private.email_suppressions))
    from private.email_settings s);
end;
$$;
revoke execute on function public.platform_email_health() from public, anon;
grant execute on function public.platform_email_health() to authenticated;
