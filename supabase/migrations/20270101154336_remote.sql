-- Nido Remote : la télécommande (box TV et télé) sort de Nido Connect et devient une appli à part, avec sa vignette.
-- Aucune donnée ne bouge : les box restent dans connect_liaisons, avec leur secret, leurs boutons de source et leur partage.
-- À appliquer une fois /remote/ en ligne.
insert into public.portail_apps (id, nom, atelier, description, adresse, icone, couleur, couleur_claire, miniature, categorie, ordre, actif) values
 ('remote', 'Nido Remote', 'Maison', 'La télécommande de la box TV et de la télé, dans ton téléphone.',
  '/remote/', '📺', '#4338ca', '#e8e7fb', '/miniatures/remote.svg', 'maison', 63, true)
on conflict (id) do nothing;
