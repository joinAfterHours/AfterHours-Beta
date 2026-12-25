create function public.si_validate_profile_code_pair(incoming jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  html text := coalesce(incoming->>'customHtml','');
  css text := coalesce(incoming->>'customCss','');
  rule_match text[];
  declaration text;
  colon integer;
begin
  if (incoming ? 'customHtml' and jsonb_typeof(incoming->'customHtml') <> 'string')
     or (incoming ? 'customCss' and jsonb_typeof(incoming->'customCss') <> 'string')
     or char_length(html)>2000 or char_length(css)>2000 then
    raise exception using errcode='22023', message='Unsupported profile code';
  end if;
  if regexp_replace(html,
     '</?(article|section|div|p|h2|h3|strong|em|small|span|ul|ol|li|blockquote|hr|br)([[:space:]]+class="[a-zA-Z0-9_ -]{1,186}")?[[:space:]]*/?>',
     '', 'gi') ~ '[<>]' then
    raise exception using errcode='22023', message='Unsupported profile HTML';
  end if;
  if regexp_replace(css,'[a-zA-Z0-9_. ,>+~#-]+\{[^{}]*\}','', 'g') ~ '[^[:space:]]' then
    raise exception using errcode='22023', message='Unsupported profile CSS';
  end if;
  for rule_match in select regexp_matches(css,'[a-zA-Z0-9_. ,>+~#-]+\{([^{}]*)\}','g')
  loop
    foreach declaration in array string_to_array(rule_match[1],';') loop
      declaration:=btrim(declaration);
      if declaration='' then continue; end if;
      colon:=position(':' in declaration);
      if colon<2 or lower(btrim(left(declaration,colon-1))) not in (
        'color','background-color','border-color','border-style','border-width','border-radius',
        'margin','padding','font-size','font-style','font-weight','line-height','letter-spacing','text-align'
      ) or btrim(substr(declaration,colon+1)) !~ '^[a-zA-Z0-9 #.,%()+/-]+$'
        or declaration ~* '(url|image|var|attr)[[:space:]]*\(' then
        raise exception using errcode='22023', message='Unsupported profile CSS declaration';
      end if;
    end loop;
  end loop;
end;
$$;
revoke all on function public.si_validate_profile_code_pair(jsonb) from public,anon,authenticated;

create or replace function public.si_validate_published_profile_code()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  incoming jsonb := new.customization->'studioStyle';
  previous jsonb;
  sections jsonb := incoming->'customSections';
  entry jsonb;
begin
  if tg_op='UPDATE' then previous:=old.customization->'studioStyle'; end if;
  if incoming->'customHtml' is distinct from previous->'customHtml'
     or incoming->'customCss' is distinct from previous->'customCss' then
    perform public.si_validate_profile_code_pair(incoming);
  end if;
  if sections is distinct from previous->'customSections' and sections is not null then
    if jsonb_typeof(sections)<>'array' then
      raise exception using errcode='22023',message='Unsupported custom sections';
    end if;
    if jsonb_array_length(sections)>8 then
      raise exception using errcode='22023',message='At most eight custom sections are supported';
    end if;
    for entry in select * from jsonb_array_elements(sections) loop
      if jsonb_typeof(entry) is distinct from 'object'
         or jsonb_typeof(entry->'id') is distinct from 'string'
         or jsonb_typeof(entry->'title') is distinct from 'string'
         or jsonb_typeof(entry->'html') is distinct from 'string'
         or jsonb_typeof(entry->'css') is distinct from 'string'
         or coalesce(entry->>'id','') !~ '^[a-zA-Z0-9_-]{1,64}$'
         or char_length(entry->>'title')>60 then
        raise exception using errcode='22023',message='Unsupported custom section';
      end if;
      perform public.si_validate_profile_code_pair(jsonb_build_object('customHtml',entry->'html','customCss',entry->'css'));
    end loop;
    if jsonb_array_length(sections)<>(select count(distinct value->>'id') from jsonb_array_elements(sections)) then
      raise exception using errcode='22023',message='Duplicate custom sections';
    end if;
  end if;
  return new;
end;
$$;
