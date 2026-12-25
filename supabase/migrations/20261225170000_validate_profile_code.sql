-- Validate newly published custom sections. Previously saved designs are
-- read through the existing sandbox and are never rewritten by this migration.
create or replace function public.si_validate_published_profile_code()
returns trigger language plpgsql set search_path = '' as $$
declare
  incoming jsonb := new.customization->'studioStyle';
  previous jsonb;
  html text := coalesce(incoming->>'customHtml','');
  css text := coalesce(incoming->>'customCss','');
  rule_match text[];
  declaration text;
  colon integer;
begin
  if tg_op = 'UPDATE' then previous := old.customization->'studioStyle'; end if;
  if incoming->'customHtml' is not distinct from previous->'customHtml'
     and incoming->'customCss' is not distinct from previous->'customCss' then
    return new;
  end if;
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
  return new;
end;
$$;
revoke all on function public.si_validate_published_profile_code() from public,anon,authenticated;
create trigger si_validate_published_profile_code
before insert or update of customization on public.profiles
for each row execute function public.si_validate_published_profile_code();
