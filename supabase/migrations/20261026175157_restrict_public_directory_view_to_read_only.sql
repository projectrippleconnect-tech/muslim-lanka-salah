-- Muslim Lanka: make the public directory view read-only at the SQL grant layer.
-- The existing security_invoker=true configuration and RLS policies are preserved.
-- Staff writes use catalog_save against protected base tables, not this view.
REVOKE ALL PRIVILEGES ON TABLE public.directory_entries FROM anon, authenticated;
GRANT SELECT ON TABLE public.directory_entries TO anon, authenticated;