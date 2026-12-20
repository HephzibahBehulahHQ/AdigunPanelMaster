-- Isolated PostgreSQL fixture only. auth.users and auth.sessions are empty ID-only tables.
begin;
do $$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); n uuid;
 item uuid:=gen_random_uuid(); data jsonb; ticket uuid;
begin
 foreach n in array array[a,b] loop
   insert into auth.users values(n);
   insert into auth.sessions values(n);
   insert into adigunpanelmaster_private.product_accounts(user_id,login_email,password_hash) values(n,n||'@example.test','test');
   insert into adigunpanelmaster_private.verified_sessions(session_id,user_id,expires_at) values(n,n,now()+interval '1 hour');
   insert into adigunpanelmaster_private.account_tickets values(n,n,extract(epoch from now())*1000+3600000);
 end loop;
 data:=jsonb_build_object('id',item,'name','My panel','revision',0,'archive',encode(repeat('P',25)::bytea,'base64'));
 assert adigunpanelmaster_private.workspace('fixture',a,'save',data)->>'revision'='1';
 assert adigunpanelmaster_private.workspace('fixture',a,'save',data)->>'conflict'='true';
 assert adigunpanelmaster_private.workspace('fixture',a,'open',data)->>'archive'=data->>'archive';
 assert adigunpanelmaster_private.workspace('fixture',b,'open',data)->>'conflict'='true';
 data:=data||'{"revision":1,"name":"Renamed"}'::jsonb;
 assert adigunpanelmaster_private.workspace('fixture',b,'rename',data)->>'conflict'='true';
 assert adigunpanelmaster_private.workspace('fixture',a,'rename',data)->>'revision'='2';
 assert adigunpanelmaster_private.workspace('fixture',a,'profile','{"displayName":"Owner","avatar":""}')->>'displayName'='Owner';
 assert adigunpanelmaster_private.workspace('fixture',b,'list','{}')->'projects'='[]'::jsonb;
 assert adigunpanelmaster_private.workspace('fixture',b,'list','{}')->>'displayName'='';
 update adigunpanelmaster_private.account_tickets set expires_ms=0 where id=a;
 assert adigunpanelmaster_private.workspace('fixture',a,'list','{}') is null;
end;
$$;
rollback;
