const providerOrigin = 'https://fqcbfnktdvqojyezxeis.supabase.co';
const productOrigin = 'https://adigunpanelmaster.hephzibahbehulah.com';
const cookieName = "__Host-adigunpanelmaster-account";
const guestCookieName = "__Host-adigunpanelmaster-trial";
const sessionCookieName = "__Host-adigunpanelmaster-session";
const sessionAge = 8 * 60 * 60;
const guestDuration = 240_000;
const guestCookieAge = 365 * 24 * 60 * 60;
const challengeTime = 10 * 60_000;
const textEncoder = new TextEncoder();

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/account")
      return reply(404, { error: "not-found" });
    const origin = request.headers.get("Origin");
    if (origin !== productOrigin || url.origin !== productOrigin) return reply(403, { error: "origin-required" });
    if (request.method !== "POST")
      return reply(405, { error: "method-not-allowed" });
    return handleRequest(request, env, origin);
  },
};

async function handleRequest(request, env, origin) {
  if (
    env.SUPABASE_URL !== providerOrigin ||
    !env.SUPABASE_PUBLISHABLE_KEY ||
    !env.ACCOUNT_SECRET ||
    !env.ACCOUNT_RPC_PROOF ||
    !env.ACCOUNT_LIMITER
  ) {
    return reply(503, { error: "account-unavailable" });
  }
  try {
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json")
      return reply(415, { error: "json-required" });
    const body = await request.json().catch(() => null);
    const bucket = body?.step === "guest" ? "guest:" : "ip:";
    if (!(await env.ACCOUNT_LIMITER.limit({ key: bucket + ip })).success)
      return reply(429, { error: "wait-and-retry" });
    if (body?.step === "workspace") return await workspace(body,request,env);
    if (body?.step === "guest") return await guestTrial(body, request, env);
    if (body?.step === "sign-out") return await signOut(request, env);
    if (body?.step === "begin") {
      return await begin(body, env, origin);
    }
    if (body?.step === "verify")
      return await verify(body, request, env, origin);
    return reply(400, { error: "invalid-request" });
  } catch {
    return reply(503, { error: "account-unavailable" });
  }
}

function readCookie(request, name) {
  return request.headers
    .get("Cookie")
    ?.split(";")
    .map((value) => value.trim())
    .find((value) => value.startsWith(name + "="))
    ?.slice(name.length + 1);
}

async function readProductSession(request, env) {
  const session = await open(env, readCookie(request, sessionCookieName));
  if (session?.kind !== "session" ||
      typeof session.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(session.id) ||
      !Number.isSafeInteger(session.expiresAt) || session.expiresAt <= Date.now()) return null;
  return session;
}

async function signOut(request, env) {
  const session = await readProductSession(request, env);
  if (session && await env.PRODUCT_SESSIONS.revoke(session.id) !== true)
    return reply(503, { error: "account-unavailable" });
  return reply(200, { step: "signed-out" }, cookie("", 0, sessionCookieName));
}

async function guestTrial(body, request, env) {
  const session = await readProductSession(request, env);
  const now = Date.now();
  if (session) {
    const active = await env.PRODUCT_SESSIONS.active(session.id);
    if (typeof active !== "boolean") return reply(503, { error: "account-unavailable" });
    const serverNow = Date.now();
    if (active && session.expiresAt > serverNow)
      return reply(200, { step: "signed-in", expiresAt: session.expiresAt, serverNow, remainingMs: session.expiresAt - serverNow });
  }
  const saved = readCookie(request, guestCookieName);
  const trial = saved ? await open(env, saved) : null;
  if (!env.GUEST_TRIALS) return reply(503, { error: "account-unavailable" });
  if (trial?.kind === "guest" && /^[a-f0-9]{64}$/.test(trial.installationKey ?? "")) {
    const lease = await env.GUEST_TRIALS.read(trial.installationKey);
    if (!validLease(lease) || lease.expiresAt !== trial.expiresAt)
      return reply(503, { error: "account-unavailable" });
    return reply(200, { step: "guest", startedAt: lease.startedAt, expiresAt: lease.expiresAt,
      leaseId: trial.installationKey, serverNow: lease.serverNow, remainingMs: Math.max(0, lease.expiresAt - lease.serverNow), trialAvailable: false });
  }
  if (saved || body.allowStart !== true)
    return reply(200, { step: "guest", serverNow: now, remainingMs: 0, trialAvailable: !saved });
  if (typeof body.installationId !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(body.installationId))
    return reply(400, { error: "installation-id-required" });
  const installationKey = await mac(env, "guest-installation", body.installationId.toLowerCase());
  const lease = await env.GUEST_TRIALS.claim(installationKey);
  if (!validLease(lease)) return reply(503, { error: "account-unavailable" });
  const value = await seal(env, {kind: "guest", installationKey, expiresAt: lease.expiresAt});
  return reply(200, {step: "guest", leaseId: installationKey, startedAt: lease.startedAt, expiresAt: lease.expiresAt, serverNow: lease.serverNow,
    remainingMs: Math.max(0, lease.expiresAt - lease.serverNow), trialAvailable: false}, cookie(value, guestCookieAge, guestCookieName));
}
function validLease(value) {
  return value && [value.startedAt, value.expiresAt, value.serverNow].every(Number.isSafeInteger)
    && value.startedAt > 0 && value.expiresAt - value.startedAt === guestDuration && value.serverNow >= value.startedAt;
}

async function begin(body, env, origin) {
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const { mode, password } = body;
  if (
    !["register", "sign-in", "reset-password"].includes(mode) ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 256
  ) {
    return reply(400, { error: "invalid-email-or-password" });
  }

  if (
    !(
      await env.ACCOUNT_LIMITER.limit({
        key: "email:" + (await mac(env, "limit", email)),
      })
    ).success
  ) {
    return reply(429, { error: "wait-and-retry" });
  }

  const passwordProof = await mac(
    env,
    "product-password",
    JSON.stringify([email, password]),
  );
  if (mode === "sign-in") {
    const accepted = await rpc(env, "adigunpanelmaster_check_product_password", {
      email_address: email,
      password_proof: passwordProof,
    });
    if (!accepted) return reply(401, { error: "invalid-product-credentials" });
  }
  const otpPath = new URL("/auth/v1/otp", env.SUPABASE_URL);
  otpPath.searchParams.set("redirect_to", origin);
  const sent = await provider(env, otpPath.pathname + otpPath.search, {
    email,
    create_user: mode === "register",
  });
  if (sent.status === 429) return reply(429, { error: "wait-and-retry" });
  if (!sent.ok) {
    const detail = await sent.json().catch(() => null);
    const code = detail?.error_code ?? detail?.code;
    if (
      mode !== "reset-password" ||
      !["otp_disabled", "user_not_found"].includes(code)
    ) {
      return reply(503, { error: "email-code-unavailable" });
    }
  }

  const challenge = await seal(env, {
    mode,
    email,
    passwordProof,
    origin,
    expiresAt: Date.now() + challengeTime,
  });
  return reply(
    200,
    { step: "verify" },
    cookie(challenge, challengeTime / 1000),
  );
}

async function verify(body, request, env, origin) {
  const saved = readCookie(request, cookieName);
  const challenge = await open(env, saved);
  if (
    !challenge ||
    challenge.origin !== origin ||
    challenge.expiresAt <= Date.now()
  )
    return reply(400, { error: "email-code-request-required" });
  if (typeof body.code !== "string" || !/^\d{6,10}$/.test(body.code))
    return reply(400, { error: "invalid-email-code" });
  const checked = await provider(env, "/auth/v1/verify", {
    email: challenge.email,
    token: body.code,
    type: "email",
  });
  if (checked.status === 429) return reply(429, { error: "wait-and-retry" });
  if (checked.status >= 500)
    return reply(503, { error: "account-unavailable" });
  if (!checked.ok)
    return reply(401, { error: "invalid-or-expired-email-code" });
  const session = await checked.json();
  if (
    !session?.access_token ||
    !session.refresh_token ||
    !session.user?.email_confirmed_at ||
    session.user.is_anonymous ||
    session.user.email?.toLowerCase() !== challenge.email
  ) {
    return reply(503, { error: "account-unavailable" });
  }

  const registration = challenge.mode === "register";
  const recovery = challenge.mode === "reset-password";
  const operation = registration
    ? "adigunpanelmaster_activate_product_account"
    : recovery
      ? "adigunpanelmaster_reset_product_password"
      : "adigunpanelmaster_verify_product_session";
  const accepted = await rpc(
    env,
    operation,
    {
      email_address: challenge.email,
      password_proof: challenge.passwordProof,
    },
    session.access_token,
  );
  const cleared = cookie("", 0);
  if (!accepted)
    return reply(
      registration ? 409 : 401,
      { error: "product-account-not-authorized" },
      cleared,
    );
  if (recovery) return reply(200, { step: "password-reset" }, cleared);
  // Registration confirms ownership only. Sign-in requires a new challenge.
  if (registration) return reply(200, { step: "registered" }, cleared);
  const serverNow = Date.now();
  const expiresAt = serverNow + sessionAge * 1000;
  const id = crypto.randomUUID();
  if (await env.PRODUCT_SESSIONS.issue(id, expiresAt, session.access_token) !== true)
    return reply(503, { error: "account-unavailable" });
  const sessionValue = await seal(env, {kind: "session", id, expiresAt});
  return reply(200, {step: "signed-in", expiresAt, serverNow, remainingMs: sessionAge * 1000}, [
    cleared,
    cookie(sessionValue, sessionAge, sessionCookieName),
  ]);
}

function provider(env, path, data, token, schema) {
  const headers = {
    apikey: env.SUPABASE_PUBLISHABLE_KEY,
    "Content-Type": "application/json",
  };
  if (token) headers.Authorization = "Bearer " + token;
  if (schema) headers["Content-Profile"] = schema;
  return fetch(new URL(path, env.SUPABASE_URL), {
    method: "POST",
    headers,
    body: JSON.stringify(data),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
}

async function rpc(env, name, data, token) {
  const prefix = env.PRODUCT_ACCOUNT_PREFIX ?? "adigunpanelmaster";
  if (prefix !== "adigunpanelmaster")
    throw new Error("Invalid account namespace");
  const response = await provider(
    env,
    "/rest/v1/rpc/" + name.replace(/^adigunpanelmaster/, prefix),
    { ...data, worker_proof: env.ACCOUNT_RPC_PROOF },
    token,
    "public",
  );
  if (!response.ok) throw new Error("Account authorization unavailable");
  const allowed = await response.json();
  if (typeof allowed !== "boolean")
    throw new Error("Invalid account authorization result");
  return allowed;
}

function reply(status, payload, setCookie) {
  const headers = new Headers({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  for (const value of [setCookie].flat().filter(Boolean))
    headers.append("Set-Cookie", value);
  return Response.json(payload, { status, headers });
}

function cookie(value, expires, name = cookieName) {
  return `${name}=${value}; Path=/; Max-Age=${expires}; Secure; HttpOnly; SameSite=Lax`;
}

function hex(bytes) {
  return Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function unhex(string) {
  return Uint8Array.from(string.match(/../g), (byte) => parseInt(byte, 16));
}

async function mac(env, purpose, value) {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode("adigunpanelmaster:" + purpose + ":" + env.ACCOUNT_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return hex(await crypto.subtle.sign("HMAC", key, textEncoder.encode(value)));
}

async function sealKey(env) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    textEncoder.encode("adigunpanelmaster:challenge:" + env.ACCOUNT_SECRET),
  );
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

async function seal(env, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await sealKey(env),
    textEncoder.encode(JSON.stringify(data)),
  );
  return hex(iv) + "." + hex(ciphertext);
}

async function open(env, value) {
  if (!value || !/^[0-9a-f]{24}\.(?:[0-9a-f]{2}){17,1024}$/.test(value))
    return null;
  try {
    const [iv, ciphertext] = value.split(".");
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: unhex(iv) },
      await sealKey(env),
      unhex(ciphertext),
    );
    return JSON.parse(new TextDecoder().decode(plaintext));
  } catch {
    return null;
  }
}

async function workspace({operation,payload},request,env) {
  const session=await readProductSession(request,env);
  if (!session) return reply(401,{error:'session-ended'});
  const invalid=()=>reply(400,{error:'invalid-request'});
  if (!['list','profile','save','rename','open'].includes(operation) ||
      !payload || Array.isArray(payload) || typeof payload!=='object') return invalid();
  const allowed={list:[],profile:['displayName','avatar'],open:['id'],
    save:['id','revision','archive','name'],rename:['id','revision','name']}[operation];
  if (Object.keys(payload).length!==allowed.length || allowed.some(k=>!Object.hasOwn(payload,k))) return invalid();
  if (allowed.includes('id') && (typeof payload.id!=='string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(payload.id))) return invalid();
  if (allowed.includes('name') && (typeof payload.name!=='string'||!payload.name.trim()||payload.name.length>100||
      !Number.isSafeInteger(payload.revision)||payload.revision<0||payload.revision>=2147483647)) return invalid();
  if (operation==='profile' && (typeof payload.displayName!=='string'||payload.displayName.length>80||
      typeof payload.avatar!=='string'||payload.avatar.length>180000||
      (payload.avatar && !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(payload.avatar)))) return invalid();
  if (operation==='save' && (typeof payload.archive!=='string'||payload.archive.length>22746484||
      payload.archive.length<32||!payload.archive.startsWith('UEsD')||/[^A-Za-z0-9+/=]/.test(payload.archive))) return invalid();
  const result=await env.WORKSPACE(session.id,operation,payload);
  if (!result) return reply(401,{error:'session-ended'});
  if (result.conflict) return reply(409,{error:'project-conflict'});
  if (operation==='list'||operation==='profile') {
    // Purpose-specific local vault material is delivered only after verified ticket lookup.
    result.vault=await mac(env,'browser-vault-v1',result.owner);
  }
  return reply(200,{step:'workspace',result});
}
