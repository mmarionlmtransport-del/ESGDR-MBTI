// Formulaires de connexion, inscription, mot de passe oublié, invitation.
const f = document.querySelector('form[data-api]'), msg = document.getElementById('message');
const jeton = location.hash.slice(1);
const dire = (t, ok) => { msg.textContent = t; msg.className = ok ? 'message ok' : 'message erreur'; msg.hidden = false; };
async function envoyer(url, corps) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erreur || 'Le service ne répond pas. Réessayez.');
  return j;
}
if (f.dataset.jeton !== undefined) {
  if (!jeton) { dire('Ce lien est incomplet. Ouvrez-le depuis le message reçu.'); f.hidden = true; }
  else {
    history.replaceState(null, '', location.pathname); // le lien secret ne reste pas dans l'historique
    if (f.dataset.jeton === 'invitation') envoyer('/api/invitation/lire', { jeton }).then(i => { document.getElementById('invite').textContent = `Vous rejoignez l'espace « ${i.entreprise} » avec l'adresse ${i.email}.`; }, e => { dire(e.message); f.hidden = true; });
  }
}
f.addEventListener('submit', async e => {
  e.preventDefault();
  const b = f.querySelector('button[type=submit]'), corps = Object.fromEntries(new FormData(f));
  if (f.cgv) corps.cgv = f.cgv.checked;
  if (f.dataset.jeton !== undefined) corps.jeton = jeton;
  b.disabled = true; msg.hidden = true;
  try {
    await envoyer(f.dataset.api, corps);
    if (f.dataset.fin) { dire(f.dataset.fin, true); f.hidden = true; } else location.href = '/app';
  } catch (x) { dire(x instanceof TypeError ? 'Connexion impossible. Vérifiez votre réseau.' : x.message); b.disabled = false; }
});
