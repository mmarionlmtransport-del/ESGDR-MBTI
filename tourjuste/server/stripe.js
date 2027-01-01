// Client Stripe minimal (Checkout, portail, abonnements).
export function stripe(conf) {
  async function appel(methode, chemin, params) {
    const r = await fetch(conf.api + chemin, {
      method: methode, signal: AbortSignal.timeout(15000),
      headers: { authorization: `Bearer ${conf.cle}`, ...(params && { 'content-type': 'application/x-www-form-urlencoded' }) },
      body: params ? new URLSearchParams(params) : undefined,
    });
    const j = await r.json();
    if (!r.ok) { const e = new Error(`Stripe ${r.status} : ${j.error?.message}`); e.code = j.error?.code; throw e; }
    return j;
  }
  return {
    client: (org, email) => appel('POST', '/v1/customers', { name: org.nom, email, 'metadata[organisation]': org.id }),
    paiement: (client, url) => appel('POST', '/v1/checkout/sessions', {
      mode: 'subscription', customer: client, 'line_items[0][price]': conf.prix, 'line_items[0][quantity]': '1',
      success_url: `${url}/app#compte`, cancel_url: `${url}/app#compte`, locale: 'fr', billing_address_collection: 'required',
      'tax_id_collection[enabled]': 'true', 'customer_update[name]': 'auto', 'customer_update[address]': 'auto',
      ...(conf.taxe && { 'automatic_tax[enabled]': 'true' }),
    }),
    portail: (client, url) => appel('POST', '/v1/billing_portal/sessions', { customer: client, return_url: `${url}/app#compte`, locale: 'fr' }),
    abonnement: id => appel('GET', `/v1/subscriptions/${encodeURIComponent(id)}`),
    resilier: id => appel('DELETE', `/v1/subscriptions/${encodeURIComponent(id)}`),
  };
}
