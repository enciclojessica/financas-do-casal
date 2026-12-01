-- Aplicada em 2026-12-01 no projeto Supabase "Financas do Casal".
-- Impede que um membro troque household_id/user_id da própria linha (entrar em outra casa sem convite)
revoke update on public.members from authenticated, anon;
grant update (display_name, avatar_path, va_monthly, vr_monthly, notify, remind, weekly) on public.members to authenticated;

-- Otimização apontada pelo Supabase: auth.uid() avaliado uma vez por consulta
drop policy if exists push_own on public.push_subs;
create policy push_own on public.push_subs for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_member(household_id));
