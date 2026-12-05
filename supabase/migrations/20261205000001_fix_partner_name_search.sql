-- Prevent text name searches from matching every phone number after
-- non-numeric characters are stripped from the query.
create or replace function public.search_partner_players(p_query text)
returns table (player_id uuid, name text, phone text, level numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select p.player_id, p.name, p.phone, p.level
  from public.players p
  where (select auth.uid()) is not null
    and length(trim(coalesce(p_query, ''))) >= 2
    and p.auth_user_id is not null
    and p.player_id <> coalesce(
      (select p2.player_id from public.players p2 where p2.auth_user_id = (select auth.uid()) limit 1),
      '00000000-0000-0000-0000-000000000000'::uuid
    )
    and (
      lower(coalesce(p.name, '')) like '%' || lower(trim(p_query)) || '%'
      or (
        trim(p_query) ~ '^[+0-9() .-]+$'
        and length(regexp_replace(trim(p_query), '[^0-9]', '', 'g')) >= 3
        and regexp_replace(coalesce(p.phone, ''), '[^0-9+]', '', 'g')
            like '%' || regexp_replace(trim(p_query), '[^0-9+]', '', 'g') || '%'
      )
    )
  order by p.name
  limit 8;
$$;

revoke all on function public.search_partner_players(text) from public, anon;
grant execute on function public.search_partner_players(text) to authenticated, service_role;
notify pgrst, 'reload schema';
