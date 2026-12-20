begin;

-- Search the accepted, unblocked conversation only; return no media paths or draft data.
create or replace function public.si_search_dm_messages(
 target_conversation uuid, search_text text,
 before_time timestamptz default null, before_id uuid default null
) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare term text:=lower(btrim(coalesce(search_text,''))); output jsonb;
begin
 if auth.uid() is null or not coalesce(public.si_dm_photo_member(target_conversation),false) then
  raise exception 'Conversation unavailable';
 end if;
 if char_length(term) not between 2 and 120 then
  return jsonb_build_object('matches','[]'::jsonb,'has_more',false);
 end if;
 if (before_time is null)<>(before_id is null) then raise exception 'Invalid search cursor'; end if;
 with candidates as (
  select m.id,m.created_at,coalesce(p.display_name,'member')::text as sender_name,m.sender_id=auth.uid() as is_mine,
   case when s.message_id is not null then 'vibing. · '||s.title||' · '||s.artist
        when ph.message_id is not null then 'photo.'||case when ph.caption<>'' then ' · '||ph.caption else '' end
        when v.message_id is not null then 'voice message.'
        when t.message_id is not null then 'tap.'
        else coalesce(m.body,'') end as body
  from public.ah_messages m
  left join public.profiles p on p.id=m.sender_id
  left join public.si_dm_music s on s.message_id=m.id
  left join public.si_dm_photos ph on ph.message_id=m.id
  left join public.si_dm_voice v on v.message_id=m.id
  left join public.si_dm_taps t on t.message_id=m.id
  where m.conversation_id=target_conversation and m.deleted_at is null
   and (before_time is null or (m.created_at,m.id)<(before_time,before_id))
 ), matches as (
  select * from candidates where strpos(lower(body),term)>0 order by created_at desc,id desc limit 31
 ), page as (
  select * from matches order by created_at desc,id desc limit 30
 )
 select jsonb_build_object('matches',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id desc) from page),'[]'::jsonb),
 'has_more',(select count(*)>30 from matches)) into output;
 return output;
end;
$$;
revoke all on function public.si_search_dm_messages(uuid,text,timestamptz,uuid) from public,anon;
grant execute on function public.si_search_dm_messages(uuid,text,timestamptz,uuid) to authenticated;
commit;
