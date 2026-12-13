// Deployment candidate only; the product's public page is not wired to this function.
import core from './account-core.mjs';
import {createEdgeAccountHandler, PROVIDER_ORIGIN} from './edge-transport.mjs';
import {productServerEnvironment} from './provider-adapter.mjs';
const env=productServerEnvironment({providerURL:Deno.env.get('SUPABASE_URL'),publicKey:Deno.env.get('SUPABASE_ANON_KEY'),
  accountSecret:Deno.env.get('ADIGUNPANELMASTER_ACCOUNT_SECRET'),workerProof:Deno.env.get('ADIGUNPANELMASTER_ACCOUNT_RPC_PROOF')});
const handle = createEdgeAccountHandler({core,env});
Deno.serve(req => {
  const incoming = new URL(req.url);
  const canonical = new URL(PROVIDER_ORIGIN);
  canonical.pathname = incoming.pathname === '/' ? '/functions/v1/adigunpanelmaster-accounts' : incoming.pathname;
  canonical.search = incoming.search;
  return handle(new Request(canonical, req));
});
