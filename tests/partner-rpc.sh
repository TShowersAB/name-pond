#!/usr/bin/env bash
# Two-account partner-linking test against a throwaway local Postgres (never touches Supabase).
# Usage: PGHOST=/tmp PGPORT=5544 PGUSER=tester tests/partner-rpc.sh   (server must already be running)
set -u; cd "$(dirname "$0")/.."
export PGHOST="${PGHOST:-/tmp}" PGPORT="${PGPORT:-5544}" PGUSER="${PGUSER:-tester}"
db=np_partner_test; fail=0
psql -q postgres -c "drop database if exists $db" -c "create database $db" || exit 2
Q="psql -q -t -A -X $db"
$Q -f tests/supabase-stub.sql >/dev/null; $Q -f supabase/schema.sql >/dev/null 2>&1; $Q -f supabase/security-hardening.sql >/dev/null 2>&1
A=00000000-0000-0000-0000-00000000000a; B=00000000-0000-0000-0000-00000000000b; C=00000000-0000-0000-0000-00000000000c
$Q -c "insert into auth.users(id,email) values ('$A','amy@x.com'),('$B','bob@x.com'),('$C','eve@x.com');
 insert into public.np_ponds(user_id,data) values ('$A','{\"fam\":{\"a\":\"Amy\"},\"names\":[{\"name\":\"Luna\",\"liked\":true,\"notes\":\"SECRET\"}]}'),('$B','{\"names\":[{\"name\":\"Ivy\",\"kept\":true}]}')" >/dev/null
as(){ u=$1; shift; $Q -c "set role authenticated; select set_config('request.jwt.claim.sub','$u',false); $*" 2>&1 | grep -v '^SET$\|^$\|^[0-9a-f-]\{36\}$'; }
ck(){ if echo "$3" | grep -q "$2"; then echo "PASS $1"; else echo "FAIL $1: $3"; fail=1; fi; }
nck(){ if echo "$3" | grep -q "$2"; then echo "FAIL $1: $3"; fail=1; else echo "PASS $1"; fi; }
CODE=$(as $A "select public.np_partner_invite();"|tail -1)
ck "own link refused" "your own partner link" "$(as $A "select public.np_partner_accept('$CODE');")"
ck "anon cannot accept" "permission denied" "$($Q -c "set role anon; select public.np_partner_accept('$CODE');" 2>&1)"
ck "bad code refused" "expired or was already used" "$(as $B "select public.np_partner_accept('nope');")"
ck "B links to A" '"name": "Amy"' "$(as $B "select public.np_partner_accept('$CODE');")"
ck "used code rejected" "already used" "$(as $C "select public.np_partner_accept('$CODE');")"
ck "A sees B's like/keep" '"n": "Ivy"' "$(as $A "select public.np_partner_status();")"
nck "partner notes not leaked" "SECRET" "$(as $B "select public.np_partner_status();")"
ck "invites table unreadable" "permission denied" "$(as $B "select count(*) from public.np_invites;")"
ck "B sees only own pond" "^1$" "$(as $B "select count(*) from public.np_ponds;")"
CODE2=$(as $A "select public.np_partner_invite();"|tail -1); as $C "select public.np_partner_accept('$CODE2');" >/dev/null
ck "relink replaces old partner" "^$" "$(as $B "select coalesce(public.np_partner_status()::text,'');")"
as $C "select public.np_partner_unlink();" >/dev/null
ck "unlink clears both sides" "^0$" "$($Q -c "select count(*) from public.np_partners")"
psql -q postgres -c "drop database $db"; exit $fail
