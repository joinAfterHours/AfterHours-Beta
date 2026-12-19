-- After Hours: immediate text replies only.
-- Run after dating-moderation-phase1.sql. Existing pending items are unchanged.
begin;
create or replace function public.ah_dating_reply(reply_to uuid, post_body text, hide_name boolean)
returns uuid
language plpgsql
security definer
set search_path=''
as $$
declare
  uid uuid := auth.uid();
  result_id uuid;
begin
  if uid is null then
    raise exception 'Sign in required' using errcode='42501';
  end if;
  if reply_to is null then
    raise exception 'Discussion unavailable';
  end if;
  -- The existing guarded submit RPC checks the parent, content, rate limit,
  -- author preference and region. Only TEXT replies are permitted here.
  result_id := public.ah_dating_submit(
    'm', 'Nationwide', post_body, reply_to, true, '', hide_name, array[]::text[]
  );
  -- Publish only the new reply owned by the caller, atomically.
  update public.ah_dating_entries e
     set status='approved', published_at=now()
   where e.id=result_id and e.member_id=uid
     and e.parent_id=reply_to and e.status='pending'
     and cardinality(e.media)=0;
  if not found then
    raise exception 'Unable to publish reply';
  end if;
  return result_id;
end $$;
revoke all on function public.ah_dating_reply(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.ah_dating_reply(uuid,text,boolean) to authenticated;
commit;
