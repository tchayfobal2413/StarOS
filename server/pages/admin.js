// The administrator's page. What players send is only ever shown as text and field values.
const $ = (id) => document.getElementById(id);
const KINDS = [['station', 'Station'], ['outpost', 'Avant-poste'], ['poi', "Point d'intérêt"]];
// Until the tab is closed.
let token = sessionStorage.getItem('token') ?? '';

async function call(method, path, body) {
  const response = await fetch(path, { method, headers: { authorization: `Bearer ${token}`, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.message ?? `Erreur ${response.status}`);
  return response.status === 200 ? response.json() : null;
}

const make = (tag, props = {}, ...children) => { const el = Object.assign(document.createElement(tag), props); el.append(...children); return el; };

function row(entry, actions) {
  const field = (key, label) => make('input', { value: entry[key] ?? '', placeholder: label, ariaLabel: label, maxLength: 80 });
  const name = field('name', 'Nom'), parent = field('parent', 'Planète ou lune'), system = field('system', 'Système');
  const kind = make('select', { ariaLabel: 'Type' }, ...KINDS.map(([value, label]) => make('option', { value, textContent: label })));
  kind.value = entry.kind ?? 'poi';
  const read = () => ({ name: name.value, kind: kind.value, parent: parent.value, system: system.value });
  const buttons = actions.map(([label, look, run]) => make('button', { textContent: label, className: look, onclick: async () => {
    buttons.forEach((b) => { b.disabled = true; });
    try { await run(read()); $('note').textContent = ''; await load(); } catch (e) { $('note').textContent = e.message; buttons.forEach((b) => { b.disabled = false; }); }
  } }));
  const el = make('div', { className: 'place' }, name, kind, parent, system, make('div', { className: 'acts' }, ...buttons));
  if (entry.votes > 1) el.append(make('small', { textContent: `Proposé ${entry.votes} fois` }));
  return el;
}

async function load() {
  const list = await call('GET', '/v1/admin/places');
  const set = (entry, status) => (place) => call('PUT', `/v1/admin/places/${entry.id}`, { status, place });
  const drop = (entry) => () => (confirm(`Supprimer « ${entry.name} » ?`) ? call('DELETE', `/v1/admin/places/${entry.id}`) : null);
  const actions = {
    pending: (e) => [['Publier', 'ok', set(e, 'approved')], ['Refuser', 'no', set(e, 'rejected')]],
    approved: (e) => [['Enregistrer', '', set(e, 'approved')], ['Supprimer', 'no', drop(e)]],
    rejected: (e) => [['Publier', 'ok', set(e, 'approved')], ['Supprimer', 'no', drop(e)]],
  };
  for (const status of Object.keys(actions)) {
    const some = list.filter((e) => e.status === status).sort((a, b) => b.votes - a.votes);
    $(status).replaceChildren(...(some.length ? some.map((e) => row(e, actions[status](e))) : [make('p', { textContent: 'Aucun lieu.' })]));
    $(`n-${status}`).textContent = some.length ? `(${some.length})` : '';
  }
  $('new').replaceChildren(row({}, [['Ajouter', 'ok', (place) => call('POST', '/v1/admin/places', place)]]));
  $('login').hidden = true; $('main').hidden = false;
}

async function open() {
  try { await load(); sessionStorage.setItem('token', token); $('note').textContent = ''; }
  catch (e) { sessionStorage.removeItem('token'); $('note').textContent = e.message; }
}
$('login').addEventListener('submit', (e) => { e.preventDefault(); token = $('token').value.trim(); open(); });
if (token) open();
