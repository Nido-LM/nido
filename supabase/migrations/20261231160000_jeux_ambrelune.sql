-- Nido Jeux : Ambrelune, jeu de rôle tactique. Jusqu'à trois personnages par personne.
--   * le navigateur joue et range ici l'état ; le serveur n'accepte qu'une SUITE DIRECTE de ce qu'il a (p_bases),
--     deux appareils ne peuvent donc pas s'écraser ;
--   * le mode admin (caractéristiques modifiées à la main) est refusé à qui n'est pas admin de Nido,
--     et un personnage passé par là reste marqué. Porte refermée, il peut continuer à jouer sans rien changer ;
--   * l'API ne fait que lire : l'écriture passe par une fonction security definer.
-- Le contenu d'un personnage vient du navigateur : il ne donne ni droit ni trophée.
create table public.jeux_heros (
  user_id uuid not null references auth.users (id) on delete cascade,
  place smallint not null check (place between 0 and 2),
  etat jsonb not null check (jsonb_typeof(etat) = 'object' and pg_column_size(etat) < 200000),
  version uuid not null,
  admin boolean not null default false,
  veille jsonb,
  veille_le timestamptz,
  cree_le timestamptz not null default now(),
  maj_le timestamptz not null default now(),
  primary key (user_id, place)
);
alter table public.jeux_heros enable row level security;
revoke all on public.jeux_heros from anon, authenticated;
grant select on public.jeux_heros to authenticated;
create policy "mes personnages" on public.jeux_heros for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.ambre_lire() returns jsonb
  language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('place', place, 'etat', etat, 'version', version, 'admin', admin) order by place), '[]'::jsonb)
  from public.jeux_heros where user_id = (select auth.uid())
$$;

-- p_bases = les versions dont cet état est la suite. Rend false si le serveur a autre chose.
create or replace function public.ambre_garder(p_place int, p_etat jsonb, p_bases uuid[], p_version uuid) returns boolean
  language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); h public.jeux_heros; triche boolean;
begin
  if moi is null then raise exception 'connexion requise'; end if;
  if p_version is null or p_place is null or p_place not between 0 and 2 or jsonb_typeof(p_etat) is distinct from 'object'
     or jsonb_typeof(p_etat -> 'niveau') is distinct from 'number' or jsonb_typeof(p_etat -> 'nom') is distinct from 'string'
     or char_length(p_etat ->> 'nom') not between 1 and 16 or (p_etat ->> 'niveau')::numeric not between 1 and 15 then
    raise exception 'personnage illisible';
  end if;
  triche := coalesce(jsonb_typeof(p_etat -> 'admin'), 'null') <> 'null';
  -- Une écriture à la fois par personne, y compris pour la toute première.
  perform pg_advisory_xact_lock(hashtextextended('ambre:' || moi::text, 0));
  select * into h from public.jeux_heros where user_id = moi and place = p_place;
  -- Modifier demande la porte admin ouverte ; continuer à jouer un personnage déjà modifié, non.
  if triche and (h.etat -> 'admin') is distinct from (p_etat -> 'admin') and not public.portail_is_admin() then raise exception 'réservé aux admins'; end if;
  if h.user_id is null then
    if coalesce(cardinality(p_bases), 0) > 0 then return false; end if; -- effacé depuis un autre appareil
    insert into public.jeux_heros (user_id, place, etat, version, admin) values (moi, p_place, p_etat, p_version, triche);
    return true;
  end if;
  if h.version = p_version then return true; end if;
  if not (h.version = any (coalesce(p_bases, '{}'))) then return false; end if;
  update public.jeux_heros set etat = p_etat, version = p_version, admin = h.admin or triche, maj_le = now(),
    veille = case when h.veille_le is null or h.veille_le < now() - interval '1 day' then h.etat else h.veille end,
    veille_le = case when h.veille_le is null or h.veille_le < now() - interval '1 day' then now() else h.veille_le end
   where user_id = moi and place = p_place;
  return true;
end $$;

create or replace function public.ambre_effacer(p_place int) returns void
  language sql security definer set search_path = '' as $$
  delete from public.jeux_heros where user_id = (select auth.uid()) and place = p_place
$$;

do $$ declare f text; begin
  foreach f in array array['ambre_lire()', 'ambre_garder(int, jsonb, uuid[], uuid)', 'ambre_effacer(int)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
