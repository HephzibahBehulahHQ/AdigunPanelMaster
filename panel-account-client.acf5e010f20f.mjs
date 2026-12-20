const endpoint = 'https://fqcbfnktdvqojyezxeis.supabase.co/functions/v1/adigunpanelmaster-accounts-stage';
const sessionKey = 'adigunpanelmaster.account.session.v1';
const sealed = /^[0-9a-f]{24}\.(?:[0-9a-f]{2}){17,1024}$/;
const modes = new Set(['sign-in', 'register', 'reset-password']);

export function createPanelAccount({fetcher = fetch, storage} = {}) {
  let challenge = null;
  let session = null;
  let pending = false;
  try {
    storage ??= globalThis.sessionStorage;
    const saved = storage?.getItem(sessionKey);
    if (typeof saved === 'string' && sealed.test(saved)) session = saved;
  } catch {
    // Account actions still work in memory when the browser blocks storage.
  }

  function rememberSession(value) {
    session = value;
    try {
      if (value) storage?.setItem(sessionKey, value);
      else storage?.removeItem(sessionKey);
    } catch {
      // The server remains authoritative even if the storage copy is stale.
    }
  }

  async function request(body, tickets, expected) {
    if (pending) throw new Error('account-busy');
    pending = true;
    try {
      const response = await fetcher(endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        credentials: 'omit',
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({...body, tickets}),
      });
      const result = await response.json();
      if (!response.ok) {
        const code = typeof result?.error === 'string' && /^[a-z-]{1,60}$/.test(result.error)
          ? result.error : 'account-unavailable';
        throw new Error(code);
      }
      if (!expected.includes(result?.step)) throw new Error('account-unavailable');
      const updates = result.ticketUpdates ?? {};
      for (const kind of ['challenge', 'session']) {
        if (Object.hasOwn(updates, kind) && updates[kind] !== null &&
            (typeof updates[kind] !== 'string' || !sealed.test(updates[kind]))) {
          throw new Error('account-unavailable');
        }
      }
      if ((result.step === 'verify' && !updates.challenge) ||
          (body.step === 'verify' && updates.challenge !== null) ||
          (body.step === 'verify' && result.step === 'signed-in' && !updates.session) ||
          (result.step === 'signed-out' && updates.session !== null) ||
          (result.step === 'signed-in' && !Number.isFinite(result.expiresAt))) {
        throw new Error('account-unavailable');
      }
      if (Object.hasOwn(updates, 'challenge')) challenge = updates.challenge;
      if (Object.hasOwn(updates, 'session')) rememberSession(updates.session);
      if (body.step === 'guest' && result.step === 'guest' && session) rememberSession(null);
      if (body.step === 'guest' && body.allowStart === true) return {step: result.step, remainingMs: result.remainingMs};
      if (result.step === 'workspace') return result.result;
      return result.step === 'signed-in'
        ? {step: result.step, expiresAt: result.expiresAt}
        : {step: result.step};
    } finally {
      pending = false;
    }
  }

  return {
    startTrial(installationId) {
      try {
        const saved = storage?.getItem(sessionKey);
        session = typeof saved === 'string' && sealed.test(saved) ? saved : null;
      } catch {
        // Keep the in-memory session if browser storage is unavailable.
      }
      return request({step: 'guest', allowStart: true, installationId}, session ? {session} : {}, ['guest', 'signed-in']);
    },
    status() {
      return session
        ? request({step: 'guest', allowStart: false}, {session}, ['guest', 'signed-in'])
        : Promise.resolve({step: 'guest'});
    },
    async begin(mode, email, password) {
      if (!modes.has(mode)) throw new Error('invalid-request');
      return request({step: 'begin', mode, email, password}, {}, ['verify']);
    },
    async verify(code) {
      if (!challenge) throw new Error('invalid-email-code');
      return request({step: 'verify', code}, {challenge}, ['signed-in', 'registered', 'password-reset']);
    },
    forget() {challenge=null;rememberSession(null);},
    workspace(operation,payload={}) {
      if(!session) throw new Error('session-ended');
      return request({step:'workspace',operation,payload},{session},['workspace']);
    },
    signOut() {
      return request({step: 'sign-out'}, session ? {session} : {}, ['signed-out']);
    },
  };
}
