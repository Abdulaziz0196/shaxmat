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

-- v2: profil bezaklari, tangalar, turnirlar
alter table public.profiles add column if not exists country text not null default 'UZ';
alter table public.profiles add column if not exists avatar text not null default 'a1';
alter table public.profiles add column if not exists board text not null default 'classic';
alter table public.profiles add column if not exists coins int not null default 100;
alter table public.profiles add column if not exists puzzles int not null default 0;
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists vip boolean not null default false;
alter table public.profiles add column if not exists last_seen timestamptz not null default now();
alter table public.games add column if not exists tid uuid;
create index if not exists games_tid on public.games (tid);

create table if not exists public.rating_history (
  id bigserial primary key,
  uid uuid not null references public.profiles(id) on delete cascade,
  rating int not null,
  game_id uuid,
  at timestamptz not null default now()
);
create index if not exists rating_history_uid on public.rating_history (uid, at);

create table if not exists public.shop_items (
  id text primary key,
  kind text not null check (kind in ('avatar','board','badge')),
  name text not null,
  price int not null default 0,
  sort int not null default 0
);
insert into public.shop_items (id, kind, name, price, sort) values
  ('a1','avatar','Ritsar',0,1),('a2','avatar','Shoh',0,2),('a3','avatar','Arslon',0,3),
  ('a4','avatar','Burgut',150,4),('a5','avatar','Bo''ri',150,5),('a6','avatar','Ajdaho',300,6),
  ('a7','avatar','Tojdor',300,7),('a8','avatar','Robot',200,8),('a9','avatar','Yulduz',200,9),
  ('a10','avatar','Olov',400,10),('a11','avatar','Olmos',600,11),('a12','avatar','Feniks',800,12),
  ('classic','board','Yashil klassik',0,20),('wood','board','Yog''och',0,21),('ocean','board','Okean',250,22),
  ('marble','board','Marmar',350,23),('night','board','Tun',350,24),('royal','board','Qirollik oltini',700,25),
  ('vip','badge','VIP nishon',1000,40)
on conflict (id) do update set name = excluded.name, price = excluded.price, kind = excluded.kind, sort = excluded.sort;

create table if not exists public.user_items (
  uid uuid not null references public.profiles(id) on delete cascade,
  item text not null references public.shop_items(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (uid, item)
);

create table if not exists public.friendships (
  requester uuid not null references public.profiles(id) on delete cascade,
  addressee uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
create index if not exists friendships_addr on public.friendships (addressee);

create table if not exists public.messages (
  id bigserial primary key,
  sender uuid not null references public.profiles(id) on delete cascade,
  recipient uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists messages_pair on public.messages (recipient, sender, created_at desc);
create index if not exists messages_sender on public.messages (sender, created_at desc);

create table if not exists public.puzzle_solves (
  uid uuid not null references public.profiles(id) on delete cascade,
  pid text not null,
  at timestamptz not null default now(),
  primary key (uid, pid)
);

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tc int not null default 1,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  prize text not null default '',
  coins int not null default 0,
  paid boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.tournament_players (
  tid uuid not null references public.tournaments(id) on delete cascade,
  uid uuid not null references public.profiles(id) on delete cascade,
  score int not null default 0,
  games int not null default 0,
  wins int not null default 0,
  joined_at timestamptz not null default now(),
  primary key (tid, uid)
);

create table if not exists public.app_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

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
    insert into public.rating_history (uid, rating, game_id) values (g.white, rw + dw, p_id), (g.black, rb + db, p_id);
    begin perform public._scan(p_id); exception when others then null; end;
    begin perform public._ref_check(g.white); perform public._ref_check(g.black); exception when others then null; end;
    -- tangalar: g'alaba 10, durang 3, mag'lubiyat 1
    update public.profiles set coins = coins + case p_result when '1-0' then 10 when '1/2-1/2' then 3 else 1 end where id = g.white;
    update public.profiles set coins = coins + case p_result when '0-1' then 10 when '1/2-1/2' then 3 else 1 end where id = g.black;
    if g.tid is not null then
      update public.tournament_players set games = games + 1,
        score = score + case p_result when '1-0' then 2 when '1/2-1/2' then 1 else 0 end,
        wins = wins + (p_result = '1-0')::int where tid = g.tid and uid = g.white;
      update public.tournament_players set games = games + 1,
        score = score + case p_result when '0-1' then 2 when '1/2-1/2' then 1 else 0 end,
        wins = wins + (p_result = '0-1')::int where tid = g.tid and uid = g.black;
    end if;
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
  if g.tid is not null then
    update public.tournament_players set games = greatest(games - 1, 0),
      score = greatest(score - case g.result when '1-0' then 2 when '1/2-1/2' then 1 else 0 end, 0),
      wins = greatest(wins - (g.result = '1-0')::int, 0) where tid = g.tid and uid = g.white;
    update public.tournament_players set games = greatest(games - 1, 0),
      score = greatest(score - case g.result when '0-1' then 2 when '1/2-1/2' then 1 else 0 end, 0),
      wins = greatest(wins - (g.result = '0-1')::int, 0) where tid = g.tid and uid = g.black;
  end if;
  delete from public.rating_history where game_id = p_id;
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
   where x.status = 'waiting' and x.tid is null and x.tc = p_tc and x.rated = p_rated and x.creator <> u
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

-- ============ v2: profil, do'kon, do'stlar, chat, masalalar, turnirlar ============

create or replace function public.heartbeat() returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user();
begin
  update public.profiles set last_seen = now() where id = u;
  return json_build_object(
    'unread', (select count(*) from public.messages where recipient = u and not read),
    'requests', (select count(*) from public.friendships where addressee = u and status = 'pending'),
    'coins', (select coins from public.profiles where id = u));
end $$;

create or replace function public.online_count() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.profiles where last_seen > now() - interval '5 minutes' and not banned $$;

create or replace function public._owns(u uuid, p_item text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shop_items i where i.id = p_item and i.price = 0)
      or exists (select 1 from public.user_items x where x.uid = u and x.item = p_item) $$;

create or replace function public.update_profile(p_avatar text default null, p_board text default null, p_country text default null, p_bio text default null)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); p public.profiles;
begin
  if p_avatar is not null and not exists (select 1 from public.shop_items where id = p_avatar and kind = 'avatar') then raise exception 'Bunday avatar yo''q'; end if;
  if p_avatar is not null and not public._owns(u, p_avatar) then raise exception 'Avval do''kondan sotib oling'; end if;
  if p_board is not null and not exists (select 1 from public.shop_items where id = p_board and kind = 'board') then raise exception 'Bunday doska yo''q'; end if;
  if p_board is not null and not public._owns(u, p_board) then raise exception 'Avval do''kondan sotib oling'; end if;
  if p_country is not null and p_country !~ '^[A-Z]{2}$' then raise exception 'Noto''g''ri davlat'; end if;
  if p_bio is not null and char_length(p_bio) > 160 then raise exception 'Bio 160 belgidan oshmasin'; end if;
  update public.profiles set avatar = coalesce(p_avatar, avatar), board = coalesce(p_board, board),
    country = coalesce(p_country, country), bio = coalesce(p_bio, bio) where id = u returning * into p;
  return p;
end $$;

create or replace function public.buy_item(p_item text) returns int
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); it public.shop_items; c int;
begin
  select * into it from public.shop_items where id = p_item;
  if it.id is null then raise exception 'Mahsulot topilmadi'; end if;
  if public._owns(u, p_item) then raise exception 'Bu sizda bor'; end if;
  select coins into c from public.profiles where id = u for update;
  if c < it.price then raise exception 'Tanga yetarli emas'; end if;
  update public.profiles set coins = coins - it.price, vip = vip or it.id = 'vip' where id = u returning coins into c;
  insert into public.user_items (uid, item) values (u, p_item);
  return c;
end $$;

-- Do'stlar
create or replace function public.friend_request(p_username text) returns text
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); t uuid;
begin
  select id into t from public.profiles where lower(username) = lower(p_username);
  if t is null then raise exception 'Foydalanuvchi topilmadi'; end if;
  if t = u then raise exception 'O''zingizni qo''sha olmaysiz'; end if;
  if exists (select 1 from public.friendships where requester = t and addressee = u) then
    update public.friendships set status = 'accepted' where requester = t and addressee = u;
    return 'accepted';
  end if;
  if exists (select 1 from public.friendships where requester = u and addressee = t) then return 'exists'; end if;
  if (select count(*) from public.friendships where requester = u and status = 'pending') >= 50 then raise exception 'Juda ko''p so''rov'; end if;
  insert into public.friendships (requester, addressee) values (u, t);
  return 'sent';
end $$;

create or replace function public.friend_respond(p_uid uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user();
begin
  if p_accept then update public.friendships set status = 'accepted' where requester = p_uid and addressee = u;
  else delete from public.friendships where requester = p_uid and addressee = u and status = 'pending'; end if;
end $$;

create or replace function public.friend_remove(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user();
begin
  delete from public.friendships where (requester = u and addressee = p_uid) or (requester = p_uid and addressee = u);
end $$;

-- Xabarlar (faqat do'stlar o'rtasida; admin hammaga yozishi mumkin)
create or replace function public.send_message(p_to uuid, p_body text) returns public.messages
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); m public.messages; b text := btrim(coalesce(p_body, ''));
begin
  if b = '' or char_length(b) > 500 then raise exception 'Xabar 1-500 belgi bo''lsin'; end if;
  if not public.is_admin()
     and not exists (select 1 from public.friendships where status = 'accepted' and ((requester = u and addressee = p_to) or (requester = p_to and addressee = u)))
     and not exists (select 1 from public.profiles where id = p_to and is_admin) then
    raise exception 'Faqat do''stlarga yozish mumkin';
  end if;
  if (select count(*) from public.messages where sender = u and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Juda tez yozyapsiz, biroz kuting';
  end if;
  insert into public.messages (sender, recipient, body) values (u, p_to, b) returning * into m;
  return m;
end $$;

create or replace function public.mark_read(p_from uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user();
begin update public.messages set read = true where recipient = u and sender = p_from and not read; end $$;

-- Masalalar
create or replace function public.puzzle_solved(p_pid text, p_level int) returns int
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); gain int; today int;
begin
  if p_pid !~ '^[a-z0-9_-]{1,40}$' then raise exception 'Noto''g''ri masala'; end if;
  if exists (select 1 from public.puzzle_solves where uid = u and pid = p_pid) then return 0; end if;
  insert into public.puzzle_solves (uid, pid) values (u, p_pid);
  select count(*) into today from public.puzzle_solves where uid = u and at > now() - interval '1 day';
  gain := case when today > 30 then 0 when p_level >= 3 then 15 when p_level = 2 then 10 else 5 end;
  if p_pid like 'daily-%' then gain := gain + 20; end if;
  update public.profiles set puzzles = puzzles + 1, coins = coins + gain where id = u;
  return gain;
end $$;

-- Turnirlar (arena: g'alaba 2, durang 1)
create or replace function public.tour_match(p_tid uuid) returns public.games
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); t public.tournaments; found uuid; g public.games;
begin
  select * into t from public.tournaments where id = p_tid;
  if t.id is null then raise exception 'Turnir topilmadi'; end if;
  if t.stage = 'final' then perform public.tour_seed(p_tid); end if;
  if now() < t.starts_at then raise exception 'Turnir hali boshlanmagan'; end if;
  if now() > t.ends_at then raise exception 'Turnir tugagan'; end if;
  if not exists (select 1 from public.tournament_players where tid = p_tid and uid = u) then raise exception 'Avval turnirga qo''shiling'; end if;
  select * into g from public.games where status = 'active' and (white = u or black = u) limit 1;
  if g.id is not null then return g; end if;
  select x.id into found from public.games x where x.status = 'waiting' and x.tid = p_tid and x.creator <> u
    order by x.created_at limit 1 for update skip locked;
  if found is not null then return public.join_game(found); end if;
  select * into g from public.games where status = 'waiting' and tid = p_tid and creator = u limit 1;
  if g.id is not null then return g; end if;
  delete from public.games where creator = u and status = 'waiting';
  insert into public.games (creator, white, black, tc, base_ms, inc_ms, rated, tid)
  values (u, case when random() < .5 then u end, null, t.tc, public._tc_base(t.tc), public._tc_inc(t.tc), not coalesce(t.practice, false), p_tid)
  returning * into g;
  if g.white is null then update public.games set black = u where id = g.id returning * into g; end if;
  return g;
end $$;

-- ============ Admin v2 ============
create or replace function public.admin_stats() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._need_admin();
  return json_build_object(
    'users', (select count(*) from public.profiles),
    'new_users_24h', (select count(*) from public.profiles where created_at > now() - interval '24 hours'),
    'online', (select count(*) from public.profiles where last_seen > now() - interval '5 minutes'),
    'banned', (select count(*) from public.profiles where banned),
    'games', (select count(*) from public.games where status in ('active','finished')),
    'games_24h', (select count(*) from public.games where status = 'finished' and updated_at > now() - interval '24 hours'),
    'active', (select count(*) from public.games where status = 'active'),
    'waiting', (select count(*) from public.games where status = 'waiting'),
    'reported', (select count(*) from public.games where reported),
    'coins', (select coalesce(sum(coins), 0) from public.profiles),
    'puzzles', (select count(*) from public.puzzle_solves),
    'messages', (select count(*) from public.messages),
    'tournaments', (select count(*) from public.tournaments where ends_at > now()));
end $$;

create or replace function public.admin_series(p_days int default 14) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._need_admin();
  return (select json_agg(json_build_object('d', to_char(d, 'MM-DD'),
      'users', (select count(*) from public.profiles where created_at::date = d::date),
      'games', (select count(*) from public.games where status = 'finished' and updated_at::date = d::date),
      'active', (select count(distinct x.u) from (select white u, updated_at from public.games union all select black, updated_at from public.games) x where x.updated_at::date = d::date and x.u is not null)
    ) order by d)
    from generate_series(current_date - (least(greatest(p_days, 1), 60) - 1), current_date, interval '1 day') d);
end $$;

create or replace function public.admin_grant_coins(p_uid uuid, p_amount int) returns int
language plpgsql security definer set search_path = public as $$
declare c int;
begin
  perform public._need_admin();
  if abs(p_amount) > 1000000 then raise exception 'Juda katta miqdor'; end if;
  update public.profiles set coins = greatest(0, coins + p_amount) where id = p_uid returning coins into c;
  return c;
end $$;

create or replace function public.admin_set_vip(p_uid uuid, p_vip boolean) returns void
language plpgsql security definer set search_path = public as $$
begin perform public._need_admin(); update public.profiles set vip = p_vip where id = p_uid; end $$;

create or replace function public.admin_set_setting(p_key text, p_value text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._need_admin();
  if p_key !~ '^[a-z_]{1,30}$' then raise exception 'Noto''g''ri kalit'; end if;
  insert into public.app_settings (key, value, updated_at) values (p_key, coalesce(p_value, ''), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;

create or replace function public.admin_create_tournament(p_name text, p_tc int, p_starts timestamptz, p_minutes int, p_prize text default '', p_coins int default 0)
returns public.tournaments language plpgsql security definer set search_path = public as $$
declare t public.tournaments;
begin
  perform public._need_admin();
  if btrim(coalesce(p_name, '')) = '' then raise exception 'Nom kiriting'; end if;
  if p_tc not between 0 and 4 then raise exception 'Noto''g''ri vaqt nazorati'; end if;
  if p_minutes not between 10 and 1440 then raise exception 'Davomiylik 10-1440 daqiqa'; end if;
  insert into public.tournaments (name, tc, starts_at, ends_at, prize, coins, created_by)
  values (btrim(p_name), p_tc, p_starts, p_starts + make_interval(mins => p_minutes), coalesce(p_prize, ''), greatest(0, coalesce(p_coins, 0)), auth.uid())
  returning * into t;
  return t;
end $$;

create or replace function public.admin_delete_tournament(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._need_admin();
  delete from public.games where tid = p_id and status = 'waiting';
  update public.games set tid = null where tid = p_id;
  delete from public.tournaments where id = p_id;
end $$;

-- Sovrin tangalarini 1-3 o'rinlarga bo'lish (50/30/20)
create or replace function public.admin_pay_tournament(p_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare t public.tournaments; r record; i int := 0; share int[] := array[50,30,20]; out json[] := '{}';
begin
  perform public._need_admin();
  select * into t from public.tournaments where id = p_id for update;
  if t.id is null then raise exception 'Turnir topilmadi'; end if;
  if t.paid then raise exception 'Sovrinlar allaqachon berilgan'; end if;
  if t.ends_at > now() then raise exception 'Turnir hali tugamagan'; end if;
  for r in select uid, score from public.tournament_players where tid = p_id and games > 0 order by score desc, wins desc, joined_at limit 3 loop
    i := i + 1;
    update public.profiles set coins = coins + t.coins * share[i] / 100 where id = r.uid;
    out := out || json_build_object('uid', r.uid, 'coins', t.coins * share[i] / 100);
  end loop;
  update public.tournaments set paid = true where id = p_id;
  return to_json(out);
end $$;

create or replace function public.admin_delete_message(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin perform public._need_admin(); delete from public.messages where id = p_id; end $$;

-- ============ Saralash + Final ============
alter table public.tournaments add column if not exists stage text not null default 'arena';
alter table public.tournaments add column if not exists team boolean not null default false;
alter table public.tournaments add column if not exists parent uuid references public.tournaments(id) on delete cascade;
alter table public.tournaments add column if not exists final_size int not null default 8;
alter table public.tournaments add column if not exists seeded boolean not null default false;
alter table public.tournaments add column if not exists practice boolean not null default false;

-- Saralash tugagach eng yaxshi N tasini finalga qo'shadi (bir marta)
create or replace function public.tour_seed(p_tid uuid) returns int
language plpgsql security definer set search_path = public as $$
declare f public.tournaments; q public.tournaments; n int := 0;
begin
  select * into f from public.tournaments where id = p_tid for update;
  if f.id is null or f.stage <> 'final' or f.seeded then return 0; end if;
  select * into q from public.tournaments where id = f.parent;
  if q.id is null or q.ends_at > now() then return 0; end if;
  insert into public.tournament_players (tid, uid)
    select p_tid, uid from public.tournament_players
    where tid = q.id and games > 0
    order by score desc, wins desc, joined_at
    limit f.final_size
  on conflict do nothing;
  get diagnostics n = row_count;
  update public.tournaments set seeded = true where id = p_tid;
  return n;
end $$;

create or replace function public.tour_join(p_tid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); t public.tournaments;
begin
  select * into t from public.tournaments where id = p_tid;
  if t.id is null or t.ends_at < now() then raise exception 'Turnir tugagan'; end if;
  if t.stage = 'final' then raise exception 'Finalga faqat saralashdan o''tganlar kiradi'; end if;
  if coalesce(t.team, false) and not exists (select 1 from public.club_members where uid = u) then
    raise exception 'Jamoaviy turnirga faqat klub a''zolari qatnasha oladi. Avval klubga qo''shiling.';
  end if;
  insert into public.tournament_players (tid, uid) values (p_tid, u) on conflict do nothing;
end $$;

create or replace function public.tour_leave(p_tid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user();
begin
  if exists (select 1 from public.tournaments where id = p_tid and stage = 'final') then
    raise exception 'Finaldan chiqib bo''lmaydi';
  end if;
  delete from public.games where creator = u and tid = p_tid and status = 'waiting';
  delete from public.tournament_players where tid = p_tid and uid = u and games = 0;
end $$;

create or replace function public.admin_create_cup(p_name text, p_tc int, p_q_starts timestamptz, p_q_minutes int,
  p_f_starts timestamptz, p_f_minutes int, p_size int, p_prize text default '', p_coins int default 0)
returns public.tournaments language plpgsql security definer set search_path = public as $$
declare q public.tournaments; f public.tournaments;
begin
  perform public._need_admin();
  if btrim(coalesce(p_name, '')) = '' then raise exception 'Nom kiriting'; end if;
  if p_tc not between 0 and 4 then raise exception 'Noto''g''ri vaqt nazorati'; end if;
  if p_q_minutes not between 10 and 10080 then raise exception 'Saralash davomiyligi 10 daqiqadan 7 kungacha'; end if;
  if p_f_minutes not between 10 and 1440 then raise exception 'Final davomiyligi 10-1440 daqiqa'; end if;
  if p_size not in (2, 4, 8, 16, 32) then raise exception 'Finalchilar soni 2, 4, 8, 16 yoki 32'; end if;
  if p_f_starts < p_q_starts + make_interval(mins => p_q_minutes) then raise exception 'Final saralash tugagandan keyin boshlanishi kerak'; end if;
  insert into public.tournaments (name, tc, starts_at, ends_at, prize, coins, created_by, stage, final_size)
  values (btrim(p_name) || ' · Saralash', p_tc, p_q_starts, p_q_starts + make_interval(mins => p_q_minutes),
    'Eng yaxshi ' || p_size || ' kishi finalga chiqadi', 0, auth.uid(), 'qual', p_size)
  returning * into q;
  insert into public.tournaments (name, tc, starts_at, ends_at, prize, coins, created_by, stage, parent, final_size)
  values (btrim(p_name) || ' · Final', p_tc, p_f_starts, p_f_starts + make_interval(mins => p_f_minutes),
    coalesce(p_prize, ''), greatest(0, coalesce(p_coins, 0)), auth.uid(), 'final', q.id, p_size)
  returning * into f;
  return f;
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


-- v2 jadvallar uchun qoidalar
alter table public.rating_history enable row level security;
alter table public.shop_items enable row level security;
alter table public.user_items enable row level security;
alter table public.friendships enable row level security;
alter table public.messages enable row level security;
alter table public.puzzle_solves enable row level security;
alter table public.tournaments enable row level security;
alter table public.tournament_players enable row level security;
alter table public.app_settings enable row level security;
drop policy if exists rh_read on public.rating_history; create policy rh_read on public.rating_history for select using (true);
drop policy if exists si_read on public.shop_items; create policy si_read on public.shop_items for select using (true);
drop policy if exists ui_read on public.user_items; create policy ui_read on public.user_items for select using (true);
drop policy if exists fr_read on public.friendships; create policy fr_read on public.friendships for select using (auth.uid() in (requester, addressee));
drop policy if exists msg_read on public.messages; create policy msg_read on public.messages for select using (auth.uid() in (sender, recipient));
drop policy if exists ps_read on public.puzzle_solves; create policy ps_read on public.puzzle_solves for select using (auth.uid() = uid);
drop policy if exists t_read on public.tournaments; create policy t_read on public.tournaments for select using (true);
drop policy if exists tp_read on public.tournament_players; create policy tp_read on public.tournament_players for select using (true);
drop policy if exists as_read on public.app_settings; create policy as_read on public.app_settings for select using (true);
revoke all on public.rating_history, public.shop_items, public.user_items, public.friendships, public.messages,
  public.puzzle_solves, public.tournaments, public.tournament_players, public.app_settings from anon, authenticated;
grant select on public.rating_history, public.shop_items, public.user_items, public.tournaments, public.tournament_players, public.app_settings to anon, authenticated;
grant select on public.friendships, public.messages, public.puzzle_solves to authenticated;

grant execute on function public.heartbeat(), public.update_profile(text, text, text, text), public.buy_item(text),
  public.friend_request(text), public.friend_respond(uuid, boolean), public.friend_remove(uuid),
  public.send_message(uuid, text), public.mark_read(uuid), public.puzzle_solved(text, int),
  public.tour_join(uuid), public.tour_leave(uuid), public.tour_match(uuid),
  public.admin_series(int), public.admin_grant_coins(uuid, int), public.admin_set_vip(uuid, boolean),
  public.admin_set_setting(text, text), public.admin_create_tournament(text, int, timestamptz, int, text, int),
  public.admin_delete_tournament(uuid), public.admin_pay_tournament(uuid), public.admin_delete_message(bigint) to authenticated;
grant execute on function public.online_count() to anon, authenticated;
grant execute on function public.tour_seed(uuid), public.admin_create_cup(text, int, timestamptz, int, timestamptz, int, int, text, int) to authenticated;
grant execute on function public.tour_seed(uuid) to anon;

-- ============ O'yin chati va tomoshabinlar ovozi ============
-- 'p' = o'yinchilar chati (hamma o'qiydi, faqat o'yinchilar yozadi)
-- 'w' = tomoshabinlar chati (o'yin davomida o'yinchilarga ko'rinmaydi, aldov bo'lmasligi uchun)
create table if not exists public.game_chat (
  id bigserial primary key,
  gid uuid not null references public.games(id) on delete cascade,
  uid uuid not null references public.profiles(id) on delete cascade,
  ch text not null check (ch in ('p','w')),
  body text not null check (char_length(body) between 1 and 200),
  at timestamptz not null default now()
);
create index if not exists game_chat_gid on public.game_chat (gid, id);
create table if not exists public.game_votes (
  gid uuid not null references public.games(id) on delete cascade,
  uid uuid not null references public.profiles(id) on delete cascade,
  side text not null check (side in ('w','b')),
  at timestamptz not null default now(),
  primary key (gid, uid)
);

create or replace function public._is_player(p_gid uuid, p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.games where id = p_gid and p_uid is not null and (white = p_uid or black = p_uid)) $$;

create or replace function public.game_say(p_gid uuid, p_ch text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); g public.games; b text := btrim(coalesce(p_body, ''));
begin
  select * into g from public.games where id = p_gid;
  if g.id is null then raise exception 'O''yin topilmadi'; end if;
  if b = '' then return; end if;
  if char_length(b) > 200 then b := left(b, 200); end if;
  if p_ch = 'p' and not public._is_player(p_gid, u) then raise exception 'Bu chatga faqat o''yinchilar yozadi'; end if;
  if p_ch not in ('p','w') then raise exception 'Noto''g''ri chat'; end if;
  if exists (select 1 from public.game_chat where uid = u and at > now() - interval '1 second') then raise exception 'Sekinroq yozing'; end if;
  insert into public.game_chat (gid, uid, ch, body) values (p_gid, u, p_ch, b);
end $$;

create or replace function public.game_vote(p_gid uuid, p_side text) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); g public.games;
begin
  select * into g from public.games where id = p_gid;
  if g.id is null then raise exception 'O''yin topilmadi'; end if;
  if g.status <> 'active' then raise exception 'Ovoz faqat jonli o''yinda beriladi'; end if;
  if public._is_player(p_gid, u) then raise exception 'O''yinchilar ovoz bermaydi'; end if;
  if p_side not in ('w','b') then raise exception 'Noto''g''ri tanlov'; end if;
  insert into public.game_votes (gid, uid, side) values (p_gid, u, p_side)
  on conflict (gid, uid) do update set side = excluded.side, at = now();
  return public.game_vote_count(p_gid);
end $$;

create or replace function public.game_vote_count(p_gid uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('w', count(*) filter (where side = 'w'), 'b', count(*) filter (where side = 'b'),
    'mine', (select side from public.game_votes where gid = p_gid and uid = auth.uid()))
  from public.game_votes where gid = p_gid $$;

alter table public.game_chat enable row level security;
alter table public.game_votes enable row level security;
drop policy if exists gc_read on public.game_chat;
-- 'p' (o'yinchilar chati) faqat ikki o'yinchiga ko'rinadi; 'w' (tomoshabinlar chati) hammaga
create policy gc_read on public.game_chat for select using (
  ch = 'w' or (auth.uid() is not null and exists (select 1 from public.games g where g.id = gid and (g.white = auth.uid() or g.black = auth.uid()))));
revoke all on public.game_chat, public.game_votes from anon, authenticated;
grant select on public.game_chat to anon, authenticated;
grant execute on function public.game_say(uuid, text, text), public.game_vote(uuid, text) to authenticated;
grant execute on function public.game_vote_count(uuid) to anon, authenticated;

-- Onlayn yangilanishlar (Realtime)
do $$ begin
  begin alter publication supabase_realtime add table public.games; exception when others then null; end;
  begin alter publication supabase_realtime add table public.messages; exception when others then null; end;
end $$;

-- Ovozli chat (WebRTC) signallari: faqat o'yindagi ikki o'yinchi o'rtasida
create table if not exists public.game_rtc (
  id bigserial primary key,
  gid uuid not null references public.games(id) on delete cascade,
  from_uid uuid not null references public.profiles(id) on delete cascade,
  to_uid uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('offer','answer','ice','bye')),
  data text not null default '' check (char_length(data) <= 20000),
  at timestamptz not null default now()
);
create index if not exists game_rtc_to on public.game_rtc (to_uid, gid, id);
alter table public.game_rtc enable row level security;
drop policy if exists rtc_read on public.game_rtc;
create policy rtc_read on public.game_rtc for select using (to_uid = auth.uid());
revoke all on public.game_rtc from anon, authenticated;
grant select on public.game_rtc to authenticated;
create or replace function public.rtc_send(p_gid uuid, p_kind text, p_data text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); g public.games; other uuid;
begin
  select * into g from public.games where id = p_gid;
  if g.id is null or g.status <> 'active' then raise exception 'Ovozli chat faqat jonli o''yinda'; end if;
  if u = g.white then other := g.black; elsif u = g.black then other := g.white; else raise exception 'Ovozli chat faqat o''yinchilar uchun'; end if;
  if other is null then raise exception 'Raqib yo''q'; end if;
  if (select count(*) from public.game_rtc where from_uid = u and at > now() - interval '10 seconds') > 60 then raise exception 'Juda ko''p so''rov'; end if;
  delete from public.game_rtc where at < now() - interval '10 minutes';
  insert into public.game_rtc (gid, from_uid, to_uid, kind, data) values (p_gid, u, other, p_kind, coalesce(p_data, ''));
end $$;
revoke execute on function public.rtc_send(uuid, text, text) from public, anon;
grant execute on function public.rtc_send(uuid, text, text) to authenticated;

-- Mashq turniri: reytingsiz, sovrinsiz; ishtirokchilarga oldindan aytiladi
create or replace function public.admin_set_tour_practice(p_tid uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare t public.tournaments;
begin
  perform public._need_admin();
  select * into t from public.tournaments where id = p_tid;
  if t.id is null then raise exception 'Turnir topilmadi'; end if;
  if p_on and (btrim(t.prize) <> '' or t.coins > 0 or t.stage <> 'arena') then raise exception 'Mashq turniri sovrinsiz va bitta bosqichli bo''ladi'; end if;
  update public.tournaments set practice = p_on where id = p_tid;
end $$;
-- Yordamchi (strelka) ruxsati: faqat admin, faqat o'zi o'ynayotgan faol reytingsiz o'yinda,
-- turnir bo'lsa faqat sovrinsiz mashq turnirida
create or replace function public.assist_allowed(p_gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() and exists (
    select 1 from public.games g left join public.tournaments t on t.id = g.tid
    where g.id = p_gid and g.status = 'active' and not g.rated and auth.uid() in (g.white, g.black)
      and (g.tid is null or (t.practice and btrim(t.prize) = '' and t.coins = 0)))
$$;
revoke execute on function public.admin_set_tour_practice(uuid, boolean), public.assist_allowed(uuid) from public, anon;
grant execute on function public.admin_set_tour_practice(uuid, boolean), public.assist_allowed(uuid) to authenticated;

-- ============ Antichit: reyting o'stirish va shubhali o'yinlar ============
create table if not exists public.login_ips (
  uid uuid not null references public.profiles(id) on delete cascade,
  ip text not null,
  ua text not null default '',
  at timestamptz not null default now(),
  primary key (uid, ip)
);
create table if not exists public.flags (
  id bigserial primary key,
  uid uuid not null references public.profiles(id) on delete cascade,
  other uuid references public.profiles(id) on delete set null,
  kind text not null,
  detail text not null default '',
  games uuid[] not null default '{}',
  hits int not null default 1,
  status text not null default 'new' check (status in ('new','warned','dismissed','banned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists flags_open on public.flags (status, updated_at desc);
create table if not exists public.warnings (
  id bigserial primary key,
  uid uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.login_ips enable row level security;
alter table public.flags enable row level security;
alter table public.warnings enable row level security;
revoke all on public.login_ips, public.flags, public.warnings from anon, authenticated;

-- bitta ochiq (new) belgi har bir (uid, kind, other) uchun; takrorlansa sanog'i oshadi
create or replace function public._flag(p_uid uuid, p_other uuid, p_kind text, p_detail text, p_gid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare f bigint;
begin
  select id into f from public.flags where uid = p_uid and kind = p_kind and other is not distinct from p_other and status = 'new' limit 1;
  if f is null then
    insert into public.flags (uid, other, kind, detail, games) values (p_uid, p_other, p_kind, p_detail, array[p_gid]);
  else
    update public.flags set detail = p_detail, hits = hits + 1, updated_at = now(),
      games = case when p_gid = any(games) then games else (games || p_gid)[greatest(1, cardinality(games) - 18):] end where id = f;
  end if;
end $$;

-- reytingli o'yin tugagach tekshiruv
create or replace function public._scan(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.games; win uuid; los uuid; n int; nw int; nl int; fast int; gain int; mv int; ag interval;
begin
  select * into g from public.games where id = p_id;
  if g.id is null or not g.rated or g.white is null or g.black is null or g.result is null then return; end if;
  if g.result = '1-0' then win := g.white; los := g.black; elsif g.result = '0-1' then win := g.black; los := g.white; end if;
  -- 1) bir xil juftlik: 7 kunda 3+ reytingli o'yin, bir tomon 80%+ yutgan
  select count(*), count(*) filter (where (result = '1-0' and white = g.white) or (result = '0-1' and black = g.white)),
         count(*) filter (where (result = '1-0' and white = g.black) or (result = '0-1' and black = g.black))
    into n, nw, nl from public.games
   where status = 'finished' and rated and updated_at > now() - interval '7 days'
     and ((white = g.white and black = g.black) or (white = g.black and black = g.white));
  if n >= 3 and greatest(nw, nl) >= ceil(n * 0.8) then
    perform public._flag(case when nw >= nl then g.white else g.black end, case when nw >= nl then g.black else g.white end, 'farm',
      format('7 kunda shu raqib bilan %s ta reytingli o''yin, %s tasini yutgan', n, greatest(nw, nl)), p_id);
    update public.flags set games = (select array_agg(id order by updated_at) from public.games
        where status = 'finished' and rated and updated_at > now() - interval '7 days'
          and ((white = g.white and black = g.black) or (white = g.black and black = g.white)))
     where kind = 'farm' and status = 'new' and uid in (g.white, g.black) and other in (g.white, g.black);
  end if;
  if win is null then return; end if;
  -- 2) tez taslim: yutqazgan 8 ta yurishdan kam qilib taslim bo'ldi / vaqtini tugatdi / tashlab ketdi
  mv := cardinality(g.moves);
  if mv <= 16 and coalesce(g.reason, '') in ('resign', 'timeout', 'abandon', 'abandoned', 'time') then
    select count(*) into fast from public.games
     where status = 'finished' and rated and updated_at > now() - interval '7 days' and cardinality(moves) <= 16
       and coalesce(reason, '') in ('resign', 'timeout', 'abandon', 'abandoned', 'time')
       and ((result = '1-0' and black = los) or (result = '0-1' and white = los));
    if fast >= 2 then
      perform public._flag(los, win, 'sandbag', format('7 kunda %s marta juda tez taslim bo''lgan (oxirgisi %s yurishda)', fast, (mv + 1) / 2), p_id);
    end if;
  end if;
  -- 3) bir xil IP manzil (ikki telefon bitta tarmoqda bo'lishi mumkin)
  if exists (select 1 from public.login_ips a join public.login_ips b on a.ip = b.ip
             where a.uid = win and b.uid = los and a.at > now() - interval '30 days' and b.at > now() - interval '30 days') then
    perform public._flag(win, los, 'sameip', 'Yutgan va yutqazgan bir xil internet manzildan (IP) kirgan', p_id);
  end if;
  -- 4) yangi akkauntdan yutish: yutqazgan 2 kundan yosh va 5 tadan kam o'yin
  select now() - created_at into ag from public.profiles where id = los;
  if ag < interval '2 days' and (select games from public.profiles where id = los) <= 5 then
    perform public._flag(win, los, 'newacc', 'Endigina ochilgan akkauntni yutgan', p_id);
  end if;
  -- 5) keskin o'sish: 24 soatda +200 dan ko'p
  select coalesce(sum(case when white = win then wdelta else bdelta end), 0) into gain from public.games
   where status = 'finished' and rated and updated_at > now() - interval '24 hours' and (white = win or black = win);
  if gain >= 200 then
    perform public._flag(win, null, 'spike', format('24 soatda reyting +%s ko''tarilgan', gain), p_id);
  end if;
end $$;

create or replace function public.admin_flags(p_status text default 'new') returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public._need_admin();
  return coalesce((select json_agg(x order by x.updated_at desc) from (
    select f.*, p.username, p.rating, p.games as pgames, p.created_at as joined, o.username as other_name,
      (select count(*) from public.warnings w where w.uid = f.uid) as warns
    from public.flags f join public.profiles p on p.id = f.uid left join public.profiles o on o.id = f.other
    where f.status = p_status order by f.updated_at desc limit 100) x), '[]'::json);
end $$;
create or replace function public.admin_flag_count() returns int
language plpgsql security definer set search_path = public as $$
begin perform public._need_admin(); return (select count(*) from public.flags where status = 'new'); end $$;
create or replace function public.admin_flag_set(p_id bigint, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._need_admin();
  if p_status not in ('new','warned','dismissed','banned') then raise exception 'Noto''g''ri holat'; end if;
  update public.flags set status = p_status, updated_at = now() where id = p_id;
end $$;
create or replace function public.admin_warn(p_uid uuid, p_body text, p_flag bigint default null) returns void
language plpgsql security definer set search_path = public as $$
declare b text := btrim(coalesce(p_body, ''));
begin
  perform public._need_admin();
  if b = '' then raise exception 'Matn yozing'; end if;
  insert into public.warnings (uid, body) values (p_uid, left(b, 500));
  if p_flag is not null then update public.flags set status = 'warned', updated_at = now() where id = p_flag; end if;
end $$;
-- reytingni qaytarish: belgidagi o'yinlarni bekor qiladi
create or replace function public.admin_void_flag(p_id bigint) returns int
language plpgsql security definer set search_path = public as $$
declare f public.flags; gid uuid; n int := 0;
begin
  perform public._need_admin();
  select * into f from public.flags where id = p_id;
  if f.id is null then raise exception 'Topilmadi'; end if;
  foreach gid in array f.games loop
    if exists (select 1 from public.games where id = gid and status = 'finished') then
      perform public._revert(gid); update public.games set status = 'void', updated_at = now() where id = gid; n := n + 1;
    end if;
  end loop;
  return n;
end $$;
create or replace function public.my_warnings() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(w order by w.id), '[]'::json) from (select id, body, created_at from public.warnings where uid = auth.uid() and not seen) w $$;
create or replace function public.warning_seen(p_id bigint) returns void
language sql security definer set search_path = public as $$
  update public.warnings set seen = true where id = p_id and uid = auth.uid() $$;
revoke execute on function public._flag(uuid, uuid, text, text, uuid), public._scan(uuid) from public, anon, authenticated;
revoke execute on function public.admin_flags(text), public.admin_flag_count(), public.admin_flag_set(bigint, text), public.admin_warn(uuid, text, bigint),
  public.admin_void_flag(bigint), public.my_warnings(), public.warning_seen(bigint) from public, anon;
grant execute on function public.admin_flags(text), public.admin_flag_count(), public.admin_flag_set(bigint, text), public.admin_warn(uuid, text, bigint),
  public.admin_void_flag(bigint), public.my_warnings(), public.warning_seen(bigint) to authenticated;

-- ============ Kunlik vazifalar, seriya va do'st taklifi ============
alter table public.profiles add column if not exists streak int not null default 0;
alter table public.profiles add column if not exists best_streak int not null default 0;
alter table public.profiles add column if not exists last_day date;
alter table public.profiles add column if not exists ref uuid references public.profiles(id) on delete set null;
alter table public.profiles add column if not exists ref_paid boolean not null default false;
create table if not exists public.daily_claims (
  uid uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  task text not null,
  primary key (uid, day, task)
);
alter table public.daily_claims enable row level security;
revoke all on public.daily_claims from anon, authenticated;

create or replace function public._today() returns date language sql stable as $$ select (now() at time zone 'Asia/Tashkent')::date $$;
create or replace function public._day_start() returns timestamptz language sql stable as $$ select (public._today()::timestamp at time zone 'Asia/Tashkent') $$;

-- vazifa: [kalit, nom, maqsad, tanga]
create or replace function public._daily_tasks(d date) returns text[][] language sql immutable as $$
  select (array[
    array['play3','3 ta onlayn o''yin o''ynang','3','15'],
    array['win1','1 ta onlayn o''yinda yuting','1','20'],
    array['puz3','3 ta masala yeching','3','15'],
    array['win2','2 ta onlayn o''yinda yuting','2','30'],
    array['puz5','5 ta masala yeching','5','25'],
    array['play5','5 ta onlayn o''yin o''ynang','5','25'],
    array['tour1','Turnirda 1 ta o''yin o''ynang','1','20']])[1:7] $$;

create or replace function public._daily_pick(d date) returns int[] language plpgsql immutable as $$
declare n int := (d - date '2026-01-01'); a int; b int; c int;
begin
  a := (n % 2) + 1;                 -- play3 yoki win1
  b := ((n / 2) % 2) * 2 + 3;       -- puz3 yoki puz5
  c := case n % 3 when 0 then 4 when 1 then 6 else 7 end;  -- win2 / play5 / tour1
  return array[a, b, c];
end $$;

create or replace function public._daily_count(u uuid, k text) returns int
language sql stable security definer set search_path = public as $$
  select case
    when k in ('play3','play5') then (select count(*)::int from public.games where status = 'finished' and cardinality(moves) >= 4 and updated_at >= public._day_start() and (white = u or black = u))
    when k in ('win1','win2') then (select count(*)::int from public.games where status = 'finished' and cardinality(moves) >= 4 and updated_at >= public._day_start() and ((white = u and result = '1-0') or (black = u and result = '0-1')))
    when k in ('puz3','puz5') then (select count(*)::int from public.puzzle_solves where uid = u and at >= public._day_start())
    when k = 'tour1' then (select count(*)::int from public.games where status = 'finished' and tid is not null and updated_at >= public._day_start() and (white = u or black = u))
    else 0 end $$;

create or replace function public.daily_status() returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); d date := public._today(); t text[][] := public._daily_tasks(d); i int; out json[] := '{}'; p record;
begin
  foreach i in array public._daily_pick(d) loop
    out := out || json_build_object('key', t[i][1], 'name', t[i][2], 'goal', t[i][3]::int, 'coins', t[i][4]::int,
      'done', least(public._daily_count(u, t[i][1]), t[i][3]::int),
      'claimed', exists (select 1 from public.daily_claims where uid = u and day = d and task = t[i][1]));
  end loop;
  select streak, best_streak, last_day into p from public.profiles where id = u;
  return json_build_object('tasks', array_to_json(out), 'streak', p.streak, 'best', p.best_streak, 'checked', p.last_day = d);
end $$;

create or replace function public.daily_claim(p_task text) returns int
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); d date := public._today(); t text[][] := public._daily_tasks(d); i int;
begin
  foreach i in array public._daily_pick(d) loop
    if t[i][1] = p_task then
      if public._daily_count(u, p_task) < t[i][3]::int then raise exception 'Vazifa hali bajarilmagan'; end if;
      insert into public.daily_claims (uid, day, task) values (u, d, p_task) on conflict do nothing;
      if not found then raise exception 'Mukofot olingan'; end if;
      update public.profiles set coins = coins + t[i][4]::int where id = u;
      return t[i][4]::int;
    end if;
  end loop;
  raise exception 'Bugun bunday vazifa yo''q';
end $$;

-- har kuni kirish seriyasi: 1-kun 5 tanga ... 7+ kun 35 tanga
create or replace function public.daily_checkin() returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); d date := public._today(); p public.profiles; s int; gain int;
begin
  select * into p from public.profiles where id = u for update;
  if p.last_day = d then return json_build_object('streak', p.streak, 'gain', 0); end if;
  s := case when p.last_day = d - 1 then p.streak + 1 else 1 end;
  gain := least(s, 7) * 5;
  update public.profiles set streak = s, best_streak = greatest(best_streak, s), last_day = d, coins = coins + gain where id = u;
  return json_build_object('streak', s, 'gain', gain);
end $$;

-- do'st taklifi: yangi o'yinchi 3 ta reytingli o'yin o'ynagach ikkalasiga 50 tanga
create or replace function public.set_referrer(p_name text) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); me public.profiles; r uuid;
begin
  select * into me from public.profiles where id = u;
  if me.ref is not null or me.created_at < now() - interval '2 days' or me.games > 0 then return false; end if;
  select id into r from public.profiles where lower(username) = lower(btrim(p_name));
  if r is null or r = u then return false; end if;
  update public.profiles set ref = r where id = u;
  return true;
end $$;
create or replace function public._ref_check(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = p_uid;
  if p.ref is null or p.ref_paid or p.games < 3 then return; end if;
  update public.profiles set ref_paid = true, coins = coins + 50 where id = p_uid;
  update public.profiles set coins = coins + 50 where id = p.ref;
  insert into public.messages (sender, recipient, body) values (p_uid, p.ref, '🎁 Men sizning taklifingiz bilan qo''shildim va 3 ta o''yin o''ynadim. Ikkalamizga +50 tanga!');
end $$;
create or replace function public.my_referrals() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('total', count(*), 'paid', count(*) filter (where ref_paid)) from public.profiles where ref = auth.uid() $$;
revoke execute on function public._daily_count(uuid, text), public._ref_check(uuid) from public, anon, authenticated;
revoke execute on function public.daily_status(), public.daily_claim(text), public.daily_checkin(), public.set_referrer(text), public.my_referrals() from public, anon;
grant execute on function public.daily_status(), public.daily_claim(text), public.daily_checkin(), public.set_referrer(text), public.my_referrals() to authenticated;

-- ============ Masala yugurish (3 daqiqa) ============
create table if not exists public.rush_scores (
  id bigserial primary key,
  uid uuid not null references public.profiles(id) on delete cascade,
  score int not null check (score between 0 and 200),
  at timestamptz not null default now()
);
create index if not exists rush_best on public.rush_scores (score desc, at);
alter table public.rush_scores enable row level security;
revoke all on public.rush_scores from anon, authenticated;
create or replace function public.rush_submit(p_score int) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); best int; prev int; gain int := 0;
begin
  if p_score < 0 or p_score > 70 then raise exception 'Noto''g''ri natija'; end if;
  if exists (select 1 from public.rush_scores where uid = u and at > now() - interval '150 seconds') then raise exception 'Juda tez'; end if;
  select coalesce(max(score), 0) into prev from public.rush_scores where uid = u;
  insert into public.rush_scores (uid, score) values (u, p_score);
  if p_score > prev then gain := least(p_score - prev, 20) * 2; update public.profiles set coins = coins + gain where id = u; end if;
  best := greatest(prev, p_score);
  return json_build_object('best', best, 'record', p_score > prev, 'gain', gain,
    'rank', (select count(*) + 1 from (select uid, max(score) m from public.rush_scores group by uid) x where x.m > best));
end $$;
create or replace function public.rush_top() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x), '[]'::json) from (
    select p.username, p.avatar, p.vip, p.country, max(r.score) as score
    from public.rush_scores r join public.profiles p on p.id = r.uid where not p.banned
    group by p.id order by max(r.score) desc, min(r.at) limit 20) x $$;
create or replace function public.rush_best() returns int
language sql stable security definer set search_path = public as $$ select coalesce(max(score), 0) from public.rush_scores where uid = auth.uid() $$;
revoke execute on function public.rush_submit(int), public.rush_best() from public, anon;
grant execute on function public.rush_submit(int), public.rush_best() to authenticated;
grant execute on function public.rush_top() to anon, authenticated;

-- ============ Shon-sharaf zali ============
create or replace function public.hall_of_fame() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'tours', coalesce((select json_agg(t order by t.ends_at desc) from (
        select x.id, x.name, x.ends_at, x.prize, x.stage, x.practice, (
          select json_agg(w) from (select p.username, p.avatar, p.vip, p.country, tp.score
            from public.tournament_players tp join public.profiles p on p.id = tp.uid
            where tp.tid = x.id and tp.games > 0 order by tp.score desc, tp.wins desc, tp.joined_at limit 3) w) as top
        from public.tournaments x where x.ends_at < now() and x.stage <> 'qual' order by x.ends_at desc limit 30) t where t.top is not null), '[]'::json),
    'rating', coalesce((select json_agg(r) from (select username, avatar, vip, country, rating as v from public.profiles where not banned and games > 0 order by rating desc limit 3) r), '[]'::json),
    'streak', coalesce((select json_agg(r) from (select username, avatar, vip, country, best_streak as v from public.profiles where not banned and best_streak > 0 order by best_streak desc limit 3) r), '[]'::json),
    'puzzles', coalesce((select json_agg(r) from (select username, avatar, vip, country, puzzles as v from public.profiles where not banned and puzzles > 0 order by puzzles desc limit 3) r), '[]'::json),
    'rush', coalesce((select json_agg(r) from (select p.username, p.avatar, p.vip, p.country, max(s.score) as v from public.rush_scores s join public.profiles p on p.id = s.uid where not p.banned group by p.id order by max(s.score) desc limit 3) r), '[]'::json)) $$;
grant execute on function public.hall_of_fame() to anon, authenticated;

-- ============ Darslar ============
create table if not exists public.lesson_done (
  uid uuid not null references public.profiles(id) on delete cascade,
  lid text not null,
  at timestamptz not null default now(),
  primary key (uid, lid));
alter table public.lesson_done enable row level security;
drop policy if exists ld_read on public.lesson_done;
create policy ld_read on public.lesson_done for select to authenticated using (uid = auth.uid());
grant select on public.lesson_done to authenticated;
create or replace function public.lesson_done(p_lid text) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'Kirish kerak'; end if;
  if p_lid not in ('l1','l2','l3','l4','l5','l6') then raise exception 'Noma''lum dars'; end if;
  insert into public.lesson_done (uid, lid) values (auth.uid(), p_lid) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return 0; end if;
  update public.profiles set coins = coins + 15 where id = auth.uid();
  return 15;
end $$;
grant execute on function public.lesson_done(text) to authenticated;

-- ============ Klublar ============
create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  tag text not null unique,
  emblem text not null default 'a1',
  descr text not null default '',
  owner uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now());
create table if not exists public.club_members (
  uid uuid primary key references public.profiles(id) on delete cascade,
  cid uuid not null references public.clubs(id) on delete cascade,
  role text not null default 'member',
  joined_at timestamptz not null default now());
create index if not exists club_members_cid on public.club_members(cid);
create table if not exists public.club_msgs (
  id bigserial primary key,
  cid uuid not null references public.clubs(id) on delete cascade,
  uid uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(body) between 1 and 500),
  at timestamptz not null default now());
create index if not exists club_msgs_cid on public.club_msgs(cid, id desc);
alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.club_msgs enable row level security;
drop policy if exists clubs_read on public.clubs;
create policy clubs_read on public.clubs for select using (true);
drop policy if exists cm_read on public.club_members;
create policy cm_read on public.club_members for select using (true);
drop policy if exists cmsg_read on public.club_msgs;
create policy cmsg_read on public.club_msgs for select to authenticated using (exists (select 1 from public.club_members m where m.uid = auth.uid() and m.cid = club_msgs.cid) or public.is_admin());
grant select on public.clubs, public.club_members to anon, authenticated;
grant select on public.club_msgs to authenticated;

create or replace function public.club_create(p_name text, p_tag text, p_emblem text, p_descr text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); c uuid; n text := btrim(coalesce(p_name,'')); tg text := upper(btrim(coalesce(p_tag,'')));
begin
  if exists (select 1 from public.club_members where uid = u) then raise exception 'Siz allaqachon klubdasiz'; end if;
  if length(n) < 3 or length(n) > 30 then raise exception 'Klub nomi 3-30 belgi bo''lsin'; end if;
  if tg !~ '^[A-Z0-9]{2,5}$' then raise exception 'Teg 2-5 ta lotin harf yoki raqam bo''lsin'; end if;
  if exists (select 1 from public.clubs where lower(name) = lower(n) or tag = tg) then raise exception 'Bu nom yoki teg band'; end if;
  if (select coins from public.profiles where id = u) < 100 then raise exception 'Klub ochish uchun 100 tanga kerak'; end if;
  update public.profiles set coins = coins - 100 where id = u;
  insert into public.clubs (name, tag, emblem, descr, owner) values (n, tg, coalesce(nullif(p_emblem,''),'a1'), left(coalesce(p_descr,''),300), u) returning id into c;
  insert into public.club_members (uid, cid, role) values (u, c, 'owner');
  return c;
end $$;

create or replace function public.club_join(p_cid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user();
begin
  if exists (select 1 from public.club_members where uid = u) then raise exception 'Avval hozirgi klubingizdan chiqing'; end if;
  if not exists (select 1 from public.clubs where id = p_cid) then raise exception 'Klub topilmadi'; end if;
  if (select count(*) from public.club_members where cid = p_cid) >= 50 then raise exception 'Klub to''la (50 kishi)'; end if;
  insert into public.club_members (uid, cid) values (u, p_cid);
end $$;

create or replace function public.club_leave() returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); m public.club_members; nx uuid;
begin
  select * into m from public.club_members where uid = u;
  if m.uid is null then return; end if;
  delete from public.club_members where uid = u;
  if m.role = 'owner' then
    select uid into nx from public.club_members where cid = m.cid order by joined_at limit 1;
    if nx is null then delete from public.clubs where id = m.cid;
    else update public.club_members set role = 'owner' where uid = nx; update public.clubs set owner = nx where id = m.cid; end if;
  end if;
end $$;

create or replace function public.club_kick(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); c uuid;
begin
  select cid into c from public.club_members where uid = u and role = 'owner';
  if c is null and not public.is_admin() then raise exception 'Faqat klub egasi'; end if;
  if p_uid = u then raise exception 'O''zingizni chiqara olmaysiz'; end if;
  delete from public.club_members where uid = p_uid and (cid = c or public.is_admin()) and role <> 'owner';
end $$;

create or replace function public.club_edit(p_descr text, p_emblem text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); c uuid;
begin
  select cid into c from public.club_members where uid = u and role = 'owner';
  if c is null then raise exception 'Faqat klub egasi'; end if;
  update public.clubs set descr = left(coalesce(p_descr,''),300), emblem = coalesce(nullif(p_emblem,''), emblem) where id = c;
end $$;

create or replace function public.admin_club_delete(p_cid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Faqat admin'; end if;
  delete from public.clubs where id = p_cid;
end $$;

create or replace function public.club_say(p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); c uuid; b text := btrim(coalesce(p_body,''));
begin
  select cid into c from public.club_members where uid = u;
  if c is null then raise exception 'Siz klubda emassiz'; end if;
  if b = '' then return; end if;
  if exists (select 1 from public.club_msgs where uid = u and at > now() - interval '2 seconds') then raise exception 'Biroz sekinroq'; end if;
  insert into public.club_msgs (cid, uid, body) values (c, u, left(b, 500));
end $$;

create or replace function public.club_list() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.power desc, x.members desc), '[]'::json) from (
    select c.id, c.name, c.tag, c.emblem, c.descr, count(m.uid)::int as members,
      coalesce((select round(avg(r))::int from (select p.rating as r from public.club_members m2 join public.profiles p on p.id = m2.uid where m2.cid = c.id order by p.rating desc limit 5) t), 0) as power,
      coalesce((select sum(tp.score)::int from public.tournament_players tp join public.tournaments tt on tt.id = tp.tid join public.club_members m3 on m3.uid = tp.uid where tt.team and m3.cid = c.id), 0) as pts
    from public.clubs c left join public.club_members m on m.cid = c.id group by c.id) x $$;

create or replace function public.club_tour_table(p_tid uuid) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.score desc, x.players desc), '[]'::json) from (
    select c.id, c.name, c.tag, c.emblem, count(*)::int as players,
      (select coalesce(sum(s),0)::int from (select tp2.score as s from public.tournament_players tp2 join public.club_members m2 on m2.uid = tp2.uid where tp2.tid = p_tid and m2.cid = c.id order by tp2.score desc limit 5) t) as score
    from public.tournament_players tp join public.club_members m on m.uid = tp.uid join public.clubs c on c.id = m.cid
    where tp.tid = p_tid group by c.id) x $$;

create or replace function public.admin_set_tour_team(p_tid uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Faqat admin'; end if;
  update public.tournaments set team = p_on where id = p_tid and stage = 'arena';
end $$;
grant execute on function public.club_create(text,text,text,text), public.club_join(uuid), public.club_leave(), public.club_kick(uuid), public.club_edit(text,text), public.admin_club_delete(uuid), public.club_say(text), public.admin_set_tour_team(uuid,boolean) to authenticated;
grant execute on function public.club_list(), public.club_tour_table(uuid) to anon, authenticated;

-- ============ Telegram bildirishnomalari ============
create table if not exists public.tg_links (
  uid uuid primary key references public.profiles(id) on delete cascade,
  chat_id bigint not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now());
create table if not exists public.tg_codes (
  code text primary key,
  uid uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now());
create table if not exists public.tg_outbox (
  id bigserial primary key,
  uid uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz);
create index if not exists tg_outbox_unsent on public.tg_outbox(id) where sent_at is null;
alter table public.tournaments add column if not exists tg_reminded boolean not null default false;
alter table public.tg_links enable row level security;
alter table public.tg_codes enable row level security;
alter table public.tg_outbox enable row level security;
revoke all on public.tg_links, public.tg_codes, public.tg_outbox from anon, authenticated;

create or replace function public._tg(p_uid uuid, p_body text, p_offline_only boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_uid is null then return; end if;
  if not exists (select 1 from public.tg_links where uid = p_uid and enabled)
     and not (to_regclass('auth.push_subs') is not null and exists (select 1 from auth.push_subs where user_id = p_uid)) then return; end if;
  if p_offline_only and exists (select 1 from public.profiles where id = p_uid and last_seen > now() - interval '2 minutes') then return; end if;
  insert into public.tg_outbox (uid, body) values (p_uid, left(p_body, 1000));
end $$;

create or replace function public._uname(p uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce((select username from public.profiles where id = p), '?') $$;

create or replace function public._tg_msg() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public._tg(new.recipient, '💬 ' || public._uname(new.sender) || ': ' || left(new.body, 300), true);
  return new;
exception when others then return new;
end $$;
drop trigger if exists tg_msg on public.messages;
create trigger tg_msg after insert on public.messages for each row execute function public._tg_msg();

create or replace function public._tg_friend() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending' then perform public._tg(new.addressee, '🤝 ' || public._uname(new.requester) || ' sizni do''st qilib qo''shmoqchi.'); end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists tg_friend on public.friendships;
create trigger tg_friend after insert on public.friendships for each row execute function public._tg_friend();

create or replace function public._tg_game() returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if old.status = 'waiting' and new.status = 'active' then
    o := case when new.white = new.creator then new.black else new.white end;
    perform public._tg(new.creator, '♟ ' || public._uname(o) || ' o''yiningizga qo''shildi! Tezroq kiring, soat yurmoqda.', true);
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists tg_game on public.games;
create trigger tg_game after update of status on public.games for each row execute function public._tg_game();

create or replace function public._tg_flag() returns trigger language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  for a in select id from public.profiles where is_admin and not banned loop
    perform public._tg(a, '🚩 Shubhali o''yinchi: ' || public._uname(new.uid) || ' (' || new.kind || '). ' || left(coalesce(new.detail,''), 200));
  end loop;
  return new;
exception when others then return new;
end $$;
drop trigger if exists tg_flag on public.flags;
create trigger tg_flag after insert on public.flags for each row execute function public._tg_flag();

create or replace function public._tg_warn() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public._tg(new.uid, '⚠️ Admin ogohlantirishi: ' || left(new.body, 500));
  return new;
exception when others then return new;
end $$;
drop trigger if exists tg_warn on public.warnings;
create trigger tg_warn after insert on public.warnings for each row execute function public._tg_warn();

create or replace function public._tg_tour() returns trigger language plpgsql security definer set search_path = public as $$
declare l record;
begin
  if new.stage = 'final' then return new; end if;
  for l in select uid from public.tg_links where enabled loop
    perform public._tg(l.uid, '🏆 Yangi turnir: ' || new.name || coalesce(' (' || nullif(new.prize,'') || ')', '') || E'\nBoshlanishi: ' || to_char(new.starts_at at time zone 'Asia/Tashkent', 'DD.MM HH24:MI') || ' (Toshkent vaqti)');
  end loop;
  return new;
exception when others then return new;
end $$;
drop trigger if exists tg_tour on public.tournaments;
create trigger tg_tour after insert on public.tournaments for each row execute function public._tg_tour();

-- serverdan har daqiqada chaqiriladi: 10 daqiqadan keyin boshlanadigan turnir ishtirokchilariga eslatma
create or replace function public.tg_tour_remind() returns int
language plpgsql security definer set search_path = public as $$
declare t record; p record; n int := 0;
begin
  for t in select * from public.tournaments where not tg_reminded and starts_at between now() and now() + interval '10 minutes' loop
    update public.tournaments set tg_reminded = true where id = t.id;
    for p in select uid from public.tournament_players where tid = t.id loop
      perform public._tg(p.uid, '⏰ "' || t.name || '" turniri ' || greatest(1, ceil(extract(epoch from t.starts_at - now()) / 60))::int || ' daqiqadan keyin boshlanadi!'); n := n + 1;
    end loop;
  end loop;
  return n;
end $$;
revoke execute on function public.tg_tour_remind() from public, anon, authenticated;

create or replace function public.tg_status() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'bot', (select value from public.app_settings where key = 'tg_bot'),
    'linked', exists (select 1 from public.tg_links where uid = auth.uid()),
    'enabled', coalesce((select enabled from public.tg_links where uid = auth.uid()), false)) $$;

create or replace function public.tg_link_code() returns text
language plpgsql security definer set search_path = public as $$
declare u uuid := public._need_user(); c text := substr(md5(random()::text || clock_timestamp()::text), 1, 18);
begin
  delete from public.tg_codes where uid = u or created_at < now() - interval '1 hour';
  insert into public.tg_codes (code, uid) values (c, u);
  return c;
end $$;

create or replace function public.tg_set(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin update public.tg_links set enabled = p_on where uid = public._need_user(); end $$;

create or replace function public.tg_unlink() returns void
language plpgsql security definer set search_path = public as $$
begin delete from public.tg_links where uid = public._need_user(); end $$;
grant execute on function public.tg_status(), public.tg_link_code(), public.tg_set(boolean), public.tg_unlink() to authenticated;

-- ============ Onlayn shashka ============
alter table public.profiles add column if not exists ck_rating int not null default 1200;
alter table public.profiles add column if not exists ck_games int not null default 0;
alter table public.profiles add column if not exists ck_wins int not null default 0;
create table if not exists public.ck_games (
  id uuid primary key default gen_random_uuid(),
  white uuid references public.profiles(id) on delete set null,
  black uuid references public.profiles(id) on delete set null,
  creator uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting','active','finished','void')),
  tc int not null default 1,
  base_ms int not null,
  inc_ms int not null,
  rated boolean not null default true,
  board jsonb not null,
  turn smallint not null default 1,
  moves text[] not null default '{}',
  wtime int not null,
  btime int not null,
  last_move_at timestamptz,
  quiet int not null default 0,
  draw_by uuid,
  result text check (result in ('1-0','0-1','1/2-1/2')),
  reason text,
  wdelta int, bdelta int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
create index if not exists ck_games_status on public.ck_games(status, created_at desc);
alter table public.ck_games enable row level security;
drop policy if exists ck_read on public.ck_games;
create policy ck_read on public.ck_games for select using (true);
grant select on public.ck_games to anon, authenticated;
create or replace function public.ck_stats() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'active', (select count(*) from public.ck_games where status = 'active' and updated_at > now() - interval '2 hours'),
    'waiting', (select count(*) from public.ck_games where status = 'waiting' and created_at > now() - interval '30 minutes'),
    'players', (select count(*) from public.profiles where ck_games > 0)) $$;
grant execute on function public.ck_stats() to anon, authenticated;

-- PostgREST yangi funksiyalarni ko'rishi uchun
notify pgrst, 'reload schema';
