// Supabase simulado para testes: banco em memória + registro de todas as gravações.
(function(){
  const FIX = window.__FIX;
  const DB = JSON.parse(JSON.stringify(FIX.db));
  const LOG = window.__WRITES = [];
  let idn = 0;
  const newId = () => 'gen-' + (++idn);
  const NOW = () => new Date().toISOString();
  const clone = x => JSON.parse(JSON.stringify(x));
  const tbl = t => (DB[t] = DB[t] || []);

  function likeRe(p){ return new RegExp('^' + p.replace(/[.*+?^${}()|[\]\\]/g, m => m === '%' ? m : '\\' + m).replace(/%/g, '.*') + '$', 'i'); }
  function cmp(a, b){ if (a == null && b == null) return 0; if (a == null) return -1; if (b == null) return 1; return a < b ? -1 : a > b ? 1 : 0; }

  class Q {
    constructor(t){ this.t = t; this.f = []; this.ord = []; this.lim = null; this.op = 'select'; this.one = false; this.sel = '*'; this.ret = false; this.opts = {}; }
    select(cols, o){ if (this.op === 'select') { this.sel = cols || '*'; this.cnt = o; } else this.ret = true; return this; }
    insert(v, o){ this.op = 'insert'; this.v = v; this.opts = o || {}; return this; }
    upsert(v, o){ this.op = 'upsert'; this.v = v; this.opts = o || {}; return this; }
    update(v, o){ this.op = 'update'; this.v = v; this.opts = o || {}; return this; }
    delete(){ this.op = 'delete'; return this; }
    eq(c, v){ this.f.push(['eq', c, v]); return this; }
    neq(c, v){ this.f.push(['neq', c, v]); return this; }
    gt(c, v){ this.f.push(['gt', c, v]); return this; }
    gte(c, v){ this.f.push(['gte', c, v]); return this; }
    lt(c, v){ this.f.push(['lt', c, v]); return this; }
    lte(c, v){ this.f.push(['lte', c, v]); return this; }
    in(c, v){ this.f.push(['in', c, v]); return this; }
    is(c, v){ this.f.push(['is', c, v]); return this; }
    not(c, op, v){ this.f.push(['not', c, op, v]); return this; }
    ilike(c, p){ this.f.push(['ilike', c, p]); return this; }
    or(s){ this.f.push(['or', s]); return this; }
    order(c, o){ this.ord.push([c, (o && o.ascending === false) ? -1 : 1]); return this; }
    limit(n){ this.lim = n; return this; }
    single(){ this.one = true; return this; }
    match(r){ return this.f.every(f => {
      const [k, c, v] = f;
      if (k === 'eq') return r[c] === v || (r[c] != null && v != null && String(r[c]) === String(v));
      if (k === 'neq') return r[c] !== v;
      if (k === 'gt') return r[c] != null && r[c] > v;
      if (k === 'gte') return r[c] != null && r[c] >= v;
      if (k === 'lt') return r[c] != null && r[c] < v;
      if (k === 'lte') return r[c] != null && r[c] <= v;
      if (k === 'in') return v.includes(r[c]);
      if (k === 'is') return v === null ? r[c] == null : r[c] === v;
      if (k === 'not') return f[2] === 'is' && f[3] === null ? r[c] != null : true;
      if (k === 'ilike') return r[c] != null && likeRe(v).test(String(r[c]));
      if (k === 'or') return c.split(',').some(part => { const [col, op, ...rest] = part.split('.'); const val = rest.join('.');
        if (op === 'gte') return r[col] != null && String(r[col]) >= val; if (op === 'eq') return String(r[col]) === val; if (op === 'ilike') return r[col] != null && likeRe(val).test(String(r[col])); return false; });
      return true; }); }
    run(){
      const T = tbl(this.t);
      LOG.push({ table: this.t, op: this.op, values: this.v === undefined ? undefined : clone(this.v), filters: clone(this.f), opts: clone(this.opts) });
      if (this.op === 'insert' || this.op === 'upsert') {
        const arr = Array.isArray(this.v) ? this.v : [this.v]; const out = [];
        for (const v0 of arr) {
          const v = clone(v0);
          if (this.op === 'upsert' && this.opts.onConflict) { const keys = this.opts.onConflict.split(','); const ex = T.find(r => keys.every(k => r[k] === v[k]));
            if (ex) { if (!this.opts.ignoreDuplicates) Object.assign(ex, v); out.push(ex); continue; } }
          const row = Object.assign({ id: newId(), created_at: NOW() }, v); T.push(row); out.push(row);
        }
        return { data: this.ret ? (this.one ? clone(out[0]) : clone(out)) : null, error: null };
      }
      let rows = T.filter(r => this.match(r));
      if (this.op === 'update') { rows.forEach(r => Object.assign(r, clone(this.v))); return { data: this.ret ? (this.one ? clone(rows[0]) : clone(rows)) : null, error: null }; }
      if (this.op === 'delete') { DB[this.t] = T.filter(r => !rows.includes(r)); return { data: null, error: null }; }
      rows = rows.slice();
      for (let i = this.ord.length - 1; i >= 0; i--) { const [c, d] = this.ord[i]; rows.sort((a, b) => d * cmp(a[c], b[c])); }
      if (this.lim != null) rows = rows.slice(0, this.lim);
      let data = clone(rows);
      if (/households\(/.test(this.sel)) data = data.map(r => Object.assign(r, { households: clone(tbl('households').find(h => h.id === r.household_id)) }));
      if (this.cnt && this.cnt.head) return { data: null, count: rows.length, error: null };
      if (this.one) return rows.length ? { data: data[0], error: null } : { data: null, error: { message: 'no rows' } };
      return { data, error: null };
    }
    then(res, rej){ return Promise.resolve().then(() => this.run()).then(res, rej); }
  }

  const user = clone(FIX.user);
  const client = {
    from(t){ return new Q(t); },
    rpc(name, args){ LOG.push({ rpc: name, args: clone(args || null) }); return Promise.resolve(name === 'hidden_surprises' ? { data: clone(FIX.hidden || []), error: null } : { data: null, error: null }); },
    auth: {
      onAuthStateChange(cb){ setTimeout(() => cb('INITIAL_SESSION', { user }), 0); return { data: { subscription: { unsubscribe(){} } } }; },
      signOut(){ LOG.push({ auth: 'signOut' }); return Promise.resolve({ error: null }); },
      signInWithPassword(){ return Promise.resolve({ error: null }); }, signUp(){ return Promise.resolve({ data: {}, error: null }); },
      resetPasswordForEmail(){ return Promise.resolve({ error: null }); }, updateUser(){ return Promise.resolve({ error: null }); },
    },
    storage: { from(b){ return {
      createSignedUrls(paths){ return Promise.resolve({ data: paths.map(p => ({ path: p, signedUrl: 'https://signed.test/' + b + '/' + p })), error: null }); },
      createSignedUrl(p){ return Promise.resolve({ data: { signedUrl: 'https://signed.test/' + b + '/' + p }, error: null }); },
      upload(p){ LOG.push({ storage: b, op: 'upload', path: p }); return Promise.resolve({ error: null }); },
      remove(p){ LOG.push({ storage: b, op: 'remove', path: p }); return Promise.resolve({ error: null }); },
    }; } },
    functions: { invoke(n, o){ LOG.push({ fn: n, body: clone(o && o.body) }); return Promise.resolve({ data: null, error: { message: 'simulado' } }); } },
  };
  window.supabase = { createClient: () => client };
})();
