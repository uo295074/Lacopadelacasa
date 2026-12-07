const localRooms = new Map();

function localStore() {
  return {
    async read(code) {
      return structuredClone(localRooms.get(code) ?? null);
    },
    async create(code, state) {
      if (localRooms.has(code)) return null;
      const row = { code, revision: 0, state };
      localRooms.set(code, structuredClone(row));
      return row;
    },
    async update(code, revision, state) {
      if (localRooms.get(code)?.revision !== revision) return null;
      const row = { code, revision: revision + 1, state };
      localRooms.set(code, structuredClone(row));
      return row;
    },
  };
}

function supabaseStore() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const key = process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) throw new Error('Configura SUPABASE_URL y SUPABASE_SECRET_KEY.');
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (!key.startsWith('sb_secret_')) headers.Authorization = `Bearer ${key}`;
  async function database(query, init = {}) {
    const response = await fetch(`${url}/rest/v1/copa_rooms?${query}`, {
      ...init,
      headers: { ...headers, ...init.headers },
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) {
      // No se registran secretos, cuerpos de sala ni respuestas de jugadores.
      console.error('Supabase HTTP', response.status);
      throw new Error('La base de datos de la partida no está disponible.');
    }
    const rows = await response.json();
    return rows[0] ?? null;
  }

  return {
    read(code) {
      const current = encodeURIComponent(new Date().toISOString());
      return database(`select=code,revision,state&code=eq.${code}&expires_at=gt.${current}`);
    },
    create(code, state) {
      return database('on_conflict=code&select=code,revision,state', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
        body: JSON.stringify({ code, revision: 0, state }),
      });
    },
    update(code, revision, state) {
      return database(`code=eq.${code}&revision=eq.${revision}&select=code,revision,state`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ revision: revision + 1, state }),
      });
    },
  };
}

export function gameStore() {
  return process.env.COPA_LOCAL === '1' && !process.env.VERCEL ? localStore() : supabaseStore();
}
