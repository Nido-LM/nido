-- Nido Connect : partager ses appareils avec un groupe Nido (le foyer).
--
-- Un seul partage par groupe, pour tous ses appareils, y compris les marques reliées plus tard : ressource
-- « connect_maison » dont l'identifiant est celui de la personne. Les membres voient et commandent ; un « lecteur » de
-- groupe voit seulement. Les accès (codes, mots de passe) restent dans Vault et ne sont partagés avec personne.

-- Même fonction qu'avant (20261221110000), avec une branche de plus : on ne partage que ses propres appareils.
create or replace function public.core_proprietaire_ressource(p_type text, p_id text) returns uuid
  language plpgsql stable security definer set search_path = '' as $$
begin
  case p_type
    when 'diay_projet' then
      return (select user_id from diay.projects where id = p_id and user_id = (select auth.uid()) and not deleted);
    when 'document' then
      if p_id !~ '^[0-9a-f-]{36}$' then return null; end if;
      return (select proprietaire from public.core_documents where id = p_id::uuid and supprime_le is null);
    when 'homy_foyer' then
      if p_id !~ '^[0-9a-f-]{36}$' then return null; end if;
      return (select user_id from public.homy_foyers where id = p_id::uuid);
    when 'loisirs_itineraire' then
      if p_id !~ '^[0-9a-f-]{36}$' then return null; end if;
      return (select user_id from public.loisirs_itineraires where id = p_id::uuid and supprime_le is null);
    when 'connect_maison' then
      return (select auth.uid() where auth.uid()::text = p_id);
    else return null;
  end case;
end $$;
revoke all on function public.core_proprietaire_ressource(text, text) from public, anon, authenticated;

drop policy if exists "liaisons lisibles" on public.connect_liaisons;
create policy "liaisons lisibles" on public.connect_liaisons for select to authenticated
  using (user_id = (select auth.uid()) or (select public.core_peut('connect_maison', user_id::text, user_id, 'lecture')));

-- Pour l'Edge Function (qui n'a pas de session) : que peut faire p_user sur les appareils de p_proprietaire ?
create or replace function public.connect_droit(p_user uuid, p_proprietaire uuid) returns text
  language sql stable security definer set search_path = '' as $$
  select case when p_user = p_proprietaire then 'ecriture' else (
    select case when bool_or(s.droit = 'ecriture' and coalesce(m.role, 'membre') <> 'lecteur') then 'ecriture'
                when count(*) > 0 then 'lecture' end
    from public.core_partages s
    left join public.core_membres m on m.groupe_id = s.groupe_id and m.user_id = p_user
    where s.ressource_type = 'connect_maison' and s.ressource_id = p_proprietaire::text and s.proprietaire = p_proprietaire
      and (s.expire_le is null or s.expire_le > now()) and (s.user_id = p_user or m.user_id is not null)
  ) end
$$;
revoke all on function public.connect_droit(uuid, uuid) from public, anon, authenticated;
grant execute on function public.connect_droit(uuid, uuid) to service_role;
