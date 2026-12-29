-- Nido Connect : la box TV (appli Nido Box, apps/connect/box) devient une « marque » de plus.
-- Son secret est rangé dans Vault comme les autres accès ; le partage avec le groupe s'applique aussi à elle.
alter table public.connect_liaisons drop constraint if exists connect_liaisons_marque_check;
alter table public.connect_liaisons add constraint connect_liaisons_marque_check check (marque in ('lifx', 'daikin', 'hon', 'box'));
