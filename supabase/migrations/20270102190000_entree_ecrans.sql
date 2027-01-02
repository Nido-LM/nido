-- Écran d'entrée : photos partagées, mode d'affichage et agenda du jour, pour une tablette reliée par un code.
--
-- La tablette n'a pas besoin de compte. Elle fabrique un jeton secret, demande un code, et quelqu'un saisit ce code
-- dans Nido › Réglages. Ensuite l'Edge Function « entree » (service_role) lui rend ses photos et les rappels du jour,
-- rien d'autre. Ici on ne garde que l'empreinte du jeton. L'adresse secrète de l'agenda est dans Vault : aucun
-- navigateur ne peut la relire.

create table if not exists public.entree_ecrans (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  groupe_id  uuid references public.core_groupes (id) on delete set null,
  jeton_hash text not null unique check (jeton_hash ~ '^[0-9a-f]{64}$'),
  mode       text not null default 'veille' check (mode in ('fixe', 'veille', 'jour', 'diapo')),
  fixe       text check (length(fixe) < 80),
  agenda_secret uuid,
  agenda     text not null default 'aucun' check (agenda in ('aucun', 'ok', 'erreur')),
  cree_le    timestamptz not null default now(),
  vu_le      timestamptz
);
create index if not exists entree_ecrans_user on public.entree_ecrans (user_id);

create table if not exists public.entree_codes (
  code       text primary key check (code ~ '^[A-Z0-9]{6}$'),
  jeton_hash text not null unique check (jeton_hash ~ '^[0-9a-f]{64}$'),
  cree_le    timestamptz not null default now()
);

-- La personne qui a relié la tablette, et les membres du groupe avec qui elle la partage.
create or replace function public.entree_acces(p_ecran uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.entree_ecrans e where e.id = p_ecran
    and (e.user_id = (select auth.uid()) or (e.groupe_id is not null and public.core_est_membre(e.groupe_id))))
$$;

alter table public.entree_ecrans enable row level security;
alter table public.entree_codes enable row level security;
create policy "ecrans lisibles" on public.entree_ecrans for select to authenticated using (public.entree_acces(id));
create policy "ecrans reglables" on public.entree_ecrans for update to authenticated
  using (public.entree_acces(id)) with check (public.entree_acces(id));
create policy "ecrans deliables" on public.entree_ecrans for delete to authenticated using (user_id = (select auth.uid()));
create policy nido_porte on public.entree_ecrans as restrictive for all to authenticated
  using ((select public.nido_porte_passee())) with check ((select public.nido_porte_passee()));
revoke all on public.entree_ecrans, public.entree_codes from anon, authenticated;
grant select (id, user_id, groupe_id, mode, fixe, agenda, cree_le, vu_le), update (mode, fixe), delete on public.entree_ecrans to authenticated;

-- Photos : un dossier par tablette, fichiers privés.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('entree', 'entree', false, 2097152, array['image/jpeg']) on conflict (id) do nothing;

create or replace function public.entree_dossier(p_nom text, p_ajout boolean default false) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.entree_ecrans e where e.id::text = split_part(p_nom, '/', 1) and public.entree_acces(e.id))
    and (not p_ajout or (p_nom ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
      and (select count(*) from storage.objects o where o.bucket_id = 'entree' and split_part(o.name, '/', 1) = split_part(p_nom, '/', 1)) < 40))
$$;
create policy "photos entree lisibles" on storage.objects for select to authenticated
  using (bucket_id = 'entree' and public.entree_dossier(name));
create policy "photos entree deposables" on storage.objects for insert to authenticated
  with check (bucket_id = 'entree' and public.entree_dossier(name, true));
create policy "photos entree effacables" on storage.objects for delete to authenticated
  using (bucket_id = 'entree' and public.entree_dossier(name));
create policy nido_porte_entree on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'entree' or (select public.nido_porte_passee()))
  with check (bucket_id <> 'entree' or (select public.nido_porte_passee()));

-- Écran retiré : l'adresse de l'agenda part aussi. Les photos doivent être effacées avant, sinon elles resteraient sans propriétaire.
create or replace function public.entree_avant_retrait() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from storage.objects where bucket_id = 'entree' and split_part(name, '/', 1) = old.id::text) then
    raise exception 'Retire d''abord les photos de l''écran d''entrée.';
  end if;
  delete from vault.secrets where id = old.agenda_secret;
  return old;
end $$;
create trigger entree_avant_retrait before delete on public.entree_ecrans for each row execute function public.entree_avant_retrait();

-- Depuis le téléphone ------------------------------------------------------------------------------
create or replace function public.entree_relier(p_code text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare v_hash text; v_id uuid; v_groupe uuid; moi uuid := (select auth.uid());
begin
  if moi is null then raise exception 'Connecte-toi d''abord.'; end if;
  if (select count(*) from public.entree_ecrans where user_id = moi) >= 3 then raise exception 'Trois écrans au maximum.'; end if;
  delete from public.entree_codes where code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g')) and cree_le > now() - interval '10 minutes'
    returning jeton_hash into v_hash;
  if v_hash is null then raise exception 'Ce code n''est pas bon, ou il a plus de 10 minutes.'; end if;
  -- Partagé d'office avec le groupe « couple » quand il n'y en a qu'un.
  select case when count(*) = 1 then min(g.id::text)::uuid end into v_groupe
    from public.core_groupes g join public.core_membres m on m.groupe_id = g.id where m.user_id = moi and g.type = 'couple';
  insert into public.entree_ecrans (user_id, groupe_id, jeton_hash) values (moi, v_groupe, v_hash) returning id into v_id;
  return v_id;
end $$;

create or replace function public.entree_partager(p_ecran uuid, p_groupe uuid) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  if p_groupe is not null and not public.core_est_membre(p_groupe) then raise exception 'Groupe inconnu.'; end if;
  update public.entree_ecrans set groupe_id = p_groupe where id = p_ecran and user_id = (select auth.uid());
  if not found then raise exception 'Seule la personne qui a relié la tablette peut changer le partage.'; end if;
end $$;

-- Adresse vide = retirer l'agenda.
create or replace function public.entree_agenda(p_ecran uuid, p_url text) returns void
  language plpgsql security definer set search_path = '' as $$
declare sid uuid; u text := nullif(btrim(p_url), '');
begin
  if not public.entree_acces(p_ecran) then raise exception 'Écran inconnu.'; end if;
  if u is not null and u !~ '^https://calendar\.google\.com/calendar/ical/[A-Za-z0-9%._+@-]{3,200}/(private-[0-9a-f]{8,80}|public)/basic\.ics$' then
    raise exception 'Ce n''est pas l''adresse secrète au format iCal d''un agenda Google.';
  end if;
  select agenda_secret into sid from public.entree_ecrans where id = p_ecran for update;
  if u is null then
    update public.entree_ecrans set agenda_secret = null, agenda = 'aucun' where id = p_ecran;
    delete from vault.secrets where id = sid;
  elsif sid is null then
    update public.entree_ecrans set agenda = 'ok', agenda_secret = vault.create_secret(u, 'entree:' || p_ecran, 'Agenda de l''écran d''entrée') where id = p_ecran;
  else
    perform vault.update_secret(sid, u, 'entree:' || p_ecran, 'Agenda de l''écran d''entrée');
    update public.entree_ecrans set agenda = 'ok' where id = p_ecran;
  end if;
end $$;

-- Pour l'Edge Function seulement -------------------------------------------------------------------
create or replace function public.entree_code(p_hash text, p_code text) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  delete from public.entree_codes where cree_le < now() - interval '10 minutes' or jeton_hash = p_hash;
  if (select count(*) from public.entree_codes) >= 50 then raise exception 'Trop de codes en attente.'; end if;
  insert into public.entree_codes (code, jeton_hash) values (p_code, p_hash);
end $$;

create or replace function public.entree_etat(p_hash text) returns table (id uuid, mode text, fixe text, agenda text, url text)
  language plpgsql security definer set search_path = '' as $$
begin
  update public.entree_ecrans e set vu_le = now() where e.jeton_hash = p_hash;
  return query select e.id, e.mode, e.fixe, e.agenda, d.decrypted_secret
    from public.entree_ecrans e left join vault.decrypted_secrets d on d.id = e.agenda_secret where e.jeton_hash = p_hash;
end $$;

create or replace function public.entree_agenda_noter(p_ecran uuid, p_etat text) returns void
  language sql security definer set search_path = '' as $$
  update public.entree_ecrans set agenda = p_etat where id = p_ecran and agenda_secret is not null
$$;

revoke all on function public.entree_acces(uuid), public.entree_dossier(text, boolean), public.entree_avant_retrait(), public.entree_relier(text),
  public.entree_partager(uuid, uuid), public.entree_agenda(uuid, text), public.entree_code(text, text), public.entree_etat(text),
  public.entree_agenda_noter(uuid, text) from public, anon, authenticated;
grant execute on function public.entree_acces(uuid), public.entree_dossier(text, boolean), public.entree_relier(text),
  public.entree_partager(uuid, uuid), public.entree_agenda(uuid, text) to authenticated;
grant execute on function public.entree_code(text, text), public.entree_etat(text), public.entree_agenda_noter(uuid, text) to service_role;
