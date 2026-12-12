-- Shaxmat: hisoblar, o'yinlar, reyting va admin qoidalari.
-- Supabase > SQL Editor ga to'liq nusxalab ishga tushiring (qayta ishga tushirsa ham xavfsiz).

create extension if not exists pgcrypto;

-- ============ Jadvallar ============
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null,
  rating int not null default 1200,
  games int not null default 0,
  wins int not null default 0,
  losses int not null default 0,
  draws int not null default 0,
  is_admin boolean not null default false,
  banned boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_lower on public.profiles (lower(username));
create index if not exists profiles_rating on public.profiles (rating desc);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  white uuid references public.profiles(id) on delete set null,
  black uuid references public.profiles(id) on delete set null,
  creator uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting','active','finished','void')),
  tc int not null default 0,
  base_ms int not null default 0,
  inc_ms int not null default 0,
  rated boolean not null default true,
  moves text[] not null default '{}',
  wtime int,
  btime int,
  last_move_at timestamptz,
  draw_by uuid,
  result text check (result in ('1-0','0-1','1/2-1/2')),
  reason text,
  wr int, br int, wdelta int, bdelta int,
  reported boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists games_status on public.games (status, created_at desc);
create index if not exists games_white on public.games (white);
create index if not exists games_black on public.games (black);

-- ============ Yangi foydalanuvchi uchun profil ============
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare uname text;
begin
  uname := coalesce(new.raw_user_meta_data->>'username', '');
  if uname !~ '^[A-Za-z0-9_]{3,20}$' then
    raise exception 'Foydalanuvchi nomi 3-20 ta harf, raqam yoki _ dan iborat bo''lishi kerak';
  end if;
  insert into public.profiles (id, username, is_admin)
  values (new.id, uname, lower(uname) = 'abdulaziz' and not exists (select 1 from public.profiles where is_admin));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ Yordamchi funksiyalar ============
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.is_admin and not p.banned from public.profiles p where p.id = auth.uid()), false)
$$;

create or replace function public._tc_base(p int) returns int language sql immutable as $$
  select case p when 1 then 180000 when 2 then 300000 when 3 then 600000 when 4 then 900000 else 0 end $$;
create or replace function public._tc_inc(p int) returns int language sql immutable as $$
  select case p when 1 then 2000 when 2 then 3000 when 4 then 10000 else 0 end $$;

create or replace function public._need_user() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare u uuid := auth.uid(); b boolean;
begin
  if u is null then raise exception 'Avval tizimga kiring'; end if;
  select banned into b from public.profiles where id = u;
  if b is null then raise exception 'Profil topilmadi'; end if;
  if b then raise exception 'Hisobingiz bloklangan'; end if;
  return u;
end $$;

-- Reyting hisobi va o'yinni yakunlash (faqat ichki)
create or replace function public._finish(p_id uuid, p_result text, p_reason text) returns public.games
language plpgsql security definer set search_path = public as $$
declare g public.games; rw int; rb int; ew float8; sw float8; d int; dw int; db int;
begin
  select * into g from public.games where id = p_id for update;
  if g.status <> 'active' then return g; end if;
  update public.games set status='finished', result=p_result, reason=p_reason, draw_by=null, updated_at=now() where id=p_id;
  if g.rated and cardinality(g.moves) >= 4 and g.white is not null and g.black is not null then
    select rating into rw from public.profiles where id = g.white;
    select rating into rb from public.profiles where id = g.black;
    ew := 1.0 / (1.0 + power(10.0, (rb - rw) / 400.0));
    sw := case p_result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
    d := round(32 * (sw - ew));
    dw := greatest(100 - rw, d);
    db := greatest(100 - rb, -d);
    update public.profiles set rating = rating + dw, games = games + 1,
      wins = wins + (p_result = '1-0')::int, losses = losses + (p_result = '0-1')::int,
      draws = draws + (p_result = '1/2-1/2')::int where id = g.white;
    update public.profiles set rating = rating + db, games = games + 1,
      wins = wins + (p_result = '0-1')::int, losses = losses + (p_result = '1-0')::int,
      draws = draws + (p_result = '1/2-1/2')::int where id = g.black;
    update public.games set wr = rw, br = rb, wdelta = dw, bdelta = db where id = p_id;
  end if;
  select * into g from public.games where id = p_id;
  return g;
end $$;

create or replace function public._revert(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games;
begin
  select * into g from public.games where id = p_id for update;
  if g.wdelta is null then return; end if;
  update public.profiles set rating = rating - g.wdelta, games = greatest(games - 1, 0),
    wins = greatest(wins - (g.result = '1-0')::int, 0), losses = greatest(losses - (g.result = '0-1')::int, 0),
    draws = greatest(draws - (g.result = '1/2-1/2')::int, 0) where id = g.white;
  update public.profiles set rating = rating - g.bdelta, games = greatest(games - 1, 0),
    wins = greatest(wins - (g.result = '0-1')::int, 0), losses = greatest(losses - (g.result = '1-0')::int, 0),
    draws = greatest(draws - (g.result = '1/2-1/2')::int, 0) where id = g.black;
  update public.games set wdelta = null, bdelta = null where id = p_id;
end $$;

-- ============ O'yin yaratish va qo'shilish ============
create or replace function public.create_game(p_tc int default 0, p_rated boolean default true, p_color text default 'r')
returns public.games language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); g public.games; c text := p_color;
begin
  if p_tc not between 0 and 4 then raise exception 'Noto''g''ri vaqt nazorati'; end if;
  delete from public.games where creator = u and status = 'waiting';
  if exists (select 1 from public.games where status = 'active' and (white = u or black = u)) then
    raise exception 'Sizda tugamagan o''yin bor';
  end if;
  if c not in ('w','b') then c := case when random() < 0.5 then 'w' else 'b' end; end if;
  insert into public.games (creator, white, black, tc, base_ms, inc_ms, rated)
  values (u, case when c = 'w' then u end, case when c = 'b' then u end, p_tc, public._tc_base(p_tc), public._tc_inc(p_tc), p_rated)
  returning * into g;
  return g;
end $$;

create or replace function public.join_game(p_id uuid) returns public.games
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); g public.games;
begin
  select * into g from public.games where id = p_id for update;
  if g.id is null or g.status <> 'waiting' then raise exception 'O''yin topilmadi yoki boshlangan'; end if;
  if g.creator = u then raise exception 'O''z o''yiningizga qo''shila olmaysiz'; end if;
  if exists (select 1 from public.games x where x.status = 'active' and (x.white = u or x.black = u)) then
    raise exception 'Sizda tugamagan o''yin bor';
  end if;
  update public.games set
    white = coalesce(white, u), black = coalesce(black, u), status = 'active',
    wtime = nullif(base_ms, 0), btime = nullif(base_ms, 0), last_move_at = now(), updated_at = now()
  where id = p_id returning * into g;
  return g;
end $$;

create or replace function public.quick_match(p_tc int default 0, p_rated boolean default true)
returns public.games language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); me int; g public.games; found uuid;
begin
  select rating into me from public.profiles where id = u;
  select x.id into found from public.games x join public.profiles p on p.id = x.creator
   where x.status = 'waiting' and x.tc = p_tc and x.rated = p_rated and x.creator <> u
     and abs(p.rating - me) <= 150 + 15 * extract(epoch from (now() - x.created_at))::int
   order by x.created_at limit 1 for update of x skip locked;
  if found is not null then return public.join_game(found); end if;
  return public.create_game(p_tc, p_rated, 'r');
end $$;

create or replace function public.cancel_game(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user();
begin
  delete from public.games where id = p_id and creator = u and status = 'waiting';
end $$;

create or replace function public.now_ms() returns bigint language sql stable as $$
  select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;

-- ============ Yurish ============
create or replace function public.make_move(p_id uuid, p_san text, p_result text default null, p_reason text default null)
returns public.games language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); g public.games; n int; white_to_move boolean; el int := 0; rem int; ntime int; exp_res text;
begin
  select * into g from public.games where id = p_id for update;
  if g.id is null or g.status <> 'active' then raise exception 'O''yin faol emas'; end if;
  if u not in (g.white, g.black) then raise exception 'Bu sizning o''yiningiz emas'; end if;
  n := cardinality(g.moves);
  white_to_move := (n % 2 = 0);
  if (white_to_move and u <> g.white) or (not white_to_move and u <> g.black) then raise exception 'Hozir sizning navbatingiz emas'; end if;
  if p_san is null or p_san !~ '^[A-Za-z0-9=+#\-]{2,10}$' then raise exception 'Noto''g''ri yurish'; end if;
  if g.base_ms > 0 and n >= 2 then
    el := greatest(0, round(extract(epoch from (now() - g.last_move_at)) * 1000)::int);
    rem := (case when white_to_move then g.wtime else g.btime end) - el;
    if rem <= 0 then
      return public._finish(p_id, case when white_to_move then '0-1' else '1-0' end, 'timeout');
    end if;
    ntime := rem + g.inc_ms;
  else
    ntime := case when white_to_move then g.wtime else g.btime end;
  end if;
  update public.games set moves = moves || p_san,
    wtime = case when white_to_move then ntime else wtime end,
    btime = case when white_to_move then btime else ntime end,
    last_move_at = now(), draw_by = null, updated_at = now()
  where id = p_id returning * into g;
  if p_result is not null then
    if p_result not in ('1-0','0-1','1/2-1/2') or p_reason not in ('checkmate','stalemate','repetition','insufficient','fifty') then
      raise exception 'Noto''g''ri natija';
    end if;
    exp_res := case when white_to_move then '1-0' else '0-1' end;
    if p_reason = 'checkmate' and p_result <> exp_res then raise exception 'Noto''g''ri natija'; end if;
    if p_reason <> 'checkmate' and p_result <> '1/2-1/2' then raise exception 'Noto''g''ri natija'; end if;
    return public._finish(p_id, p_result, p_reason);
  end if;
  return g;
end $$;

create or replace function public.resign(p_id uuid) returns public.games
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); g public.games;
begin
  select * into g from public.games where id = p_id for update;
  if g.status <> 'active' or u not in (g.white, g.black) then raise exception 'O''yin faol emas'; end if;
  return public._finish(p_id, case when u = g.white then '0-1' else '1-0' end, 'resign');
end $$;

create or replace function public.claim_timeout(p_id uuid) returns public.games
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); g public.games; n int; wm boolean; rem int;
begin
  select * into g from public.games where id = p_id for update;
  if g.status <> 'active' or u not in (g.white, g.black) then return g; end if;
  n := cardinality(g.moves); wm := (n % 2 = 0);
  if g.base_ms > 0 and n >= 2 then
    rem := (case when wm then g.wtime else g.btime end) - round(extract(epoch from (now() - g.last_move_at)) * 1000)::int;
    if rem <= 0 then return public._finish(p_id, case when wm then '0-1' else '1-0' end, 'timeout'); end if;
  end if;
  return g;
end $$;

create or replace function public.abort_game(p_id uuid) returns public.games
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); g public.games;
begin
  select * into g from public.games where id = p_id for update;
  if g.status <> 'active' or u not in (g.white, g.black) or cardinality(g.moves) >= 2 then raise exception 'Bekor qilib bo''lmaydi'; end if;
  update public.games set status = 'void', reason = 'abort', updated_at = now() where id = p_id returning * into g;
  return g;
end $$;

create or replace function public.offer_draw(p_id uuid) returns public.games
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); g public.games;
begin
  update public.games set draw_by = u, updated_at = now()
   where id = p_id and status = 'active' and u in (white, black) and cardinality(moves) >= 2 returning * into g;
  return g;
end $$;

create or replace function public.answer_draw(p_id uuid, p_accept boolean) returns public.games
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); g public.games;
begin
  select * into g from public.games where id = p_id for update;
  if g.status <> 'active' or u not in (g.white, g.black) or g.draw_by is null or g.draw_by = u then return g; end if;
  if p_accept then return public._finish(p_id, '1/2-1/2', 'agreement'); end if;
  update public.games set draw_by = null, updated_at = now() where id = p_id returning * into g;
  return g;
end $$;

create or replace function public.report_game(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user();
begin
  update public.games set reported = true where id = p_id and u in (white, black) and status = 'finished';
end $$;

-- ============ Admin ============
create or replace function public._need_admin() returns void language plpgsql stable security definer set search_path = public as $$
begin if not public.is_admin() then raise exception 'Faqat admin'; end if; end $$;

create or replace function public.admin_set_banned(p_uid uuid, p_banned boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._need_admin();
  if p_uid = auth.uid() then raise exception 'O''zingizni bloklab bo''lmaydi'; end if;
  update public.profiles set banned = p_banned where id = p_uid;
  if p_banned then
    delete from public.games where creator = p_uid and status = 'waiting';
    update public.games set status = 'void', reason = 'banned', updated_at = now() where status = 'active' and p_uid in (white, black);
  end if;
end $$;

create or replace function public.admin_set_rating(p_uid uuid, p_rating int) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._need_admin();
  if p_rating not between 100 and 4000 then raise exception 'Reyting 100 dan 4000 gacha'; end if;
  update public.profiles set rating = p_rating where id = p_uid;
end $$;

create or replace function public.admin_set_admin(p_uid uuid, p_admin boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._need_admin();
  if p_uid = auth.uid() and not p_admin then raise exception 'O''zingizdan adminlikni olib bo''lmaydi'; end if;
  update public.profiles set is_admin = p_admin where id = p_uid;
end $$;

create or replace function public.admin_void_game(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._need_admin();
  perform public._revert(p_id);
  update public.games set status = 'void', reported = false, updated_at = now() where id = p_id;
end $$;

create or replace function public.admin_dismiss_report(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin perform public._need_admin(); update public.games set reported = false where id = p_id; end $$;

create or replace function public.admin_stats() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._need_admin();
  return json_build_object(
    'users', (select count(*) from public.profiles),
    'new_users_24h', (select count(*) from public.profiles where created_at > now() - interval '24 hours'),
    'games', (select count(*) from public.games where status in ('active','finished')),
    'active', (select count(*) from public.games where status = 'active'),
    'waiting', (select count(*) from public.games where status = 'waiting'),
    'reported', (select count(*) from public.games where reported));
end $$;

-- ============ Xavfsizlik (RLS) va ruxsatlar ============
alter table public.profiles enable row level security;
alter table public.games enable row level security;
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select using (true);
drop policy if exists games_read on public.games;
create policy games_read on public.games for select using (true);

revoke all on public.profiles, public.games from anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant select on public.games to anon, authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.create_game(int, boolean, text), public.join_game(uuid), public.quick_match(int, boolean),
  public.cancel_game(uuid), public.make_move(uuid, text, text, text), public.resign(uuid), public.claim_timeout(uuid),
  public.abort_game(uuid), public.offer_draw(uuid), public.answer_draw(uuid, boolean), public.report_game(uuid),
  public.is_admin(), public.admin_set_banned(uuid, boolean), public.admin_set_rating(uuid, int), public.admin_set_admin(uuid, boolean),
  public.admin_void_game(uuid), public.admin_dismiss_report(uuid), public.admin_stats() to authenticated;
grant execute on function public.is_admin(), public.now_ms() to anon;
grant execute on function public.now_ms() to authenticated;

-- Onlayn yangilanishlar (Realtime)
do $$ begin
  begin alter publication supabase_realtime add table public.games; exception when others then null; end;
end $$;
