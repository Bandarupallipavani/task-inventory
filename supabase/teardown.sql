-- Removes everything this app created. Run after the data has been exported.
drop view     if exists public.activity_export;
drop function if exists public.submit_workflow(jsonb, jsonb);
drop table    if exists public.activities;
drop table    if exists public.submissions;
