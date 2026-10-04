import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

serve(async () => new Response(
  JSON.stringify({ error: "This endpoint has been disabled." }),
  { status: 410, headers: { "Content-Type": "application/json" } },
));
