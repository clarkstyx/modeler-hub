// Who may open what. Kept free of Cloudflare code so `npm test` can run it in Node.
//
// A modeler with "status": "hidden" in modelers.json is not public: the page says
// "No such modeler" to everyone except the owner (the emails in OWNER_EMAILS, once
// logged in). That lets Clark try a modeler on the real site before switching it to "live".

export const isHidden = (modeler) => Boolean(modeler) && modeler.status === 'hidden';

export function ownerEmails(env) {
  return String((env && env.OWNER_EMAILS) || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}
export const isOwnerEmail = (email, env) => Boolean(email) && ownerEmails(env).includes(String(email).trim().toLowerCase());

/**
 * What the gate does with a request for /m/<id>/:
 *   'missing'  answer "No such modeler" (unknown id, or hidden and the visitor is not the owner)
 *   'open'     serve it
 *   'login'    not logged in, send to the login page
 *   'upgrade'  logged in on a plan that does not include it
 */
export function gateDecision({ modeler, need, session, devBypass = false, showing = false }) {
  if (!modeler) return 'missing';
  if (devBypass) return 'open';
  const owner = Boolean(session && session.owner);
  if (isHidden(modeler)) return owner ? 'open' : 'missing';
  if (need === 0 || showing || owner) return 'open';
  if (!session) return 'login';
  return session.level >= need ? 'open' : 'upgrade';
}
