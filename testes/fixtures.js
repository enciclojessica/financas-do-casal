// Dados fictícios (casal "Ana e Bia") gerados em relação à data do teste.
module.exports = function fixtures(baseISO){
  const [Y, M, D] = baseISO.split('-').map(Number);
  const pad = n => String(n).padStart(2, '0');
  const ymd = (y, m, d) => { const x = new Date(y, m - 1, d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
  const day = off => ymd(Y, M, D + off);                // dia relativo a hoje
  const mon = (off, d = 1) => ymd(Y, M + off, d);       // dia d do mês relativo
  const ts = (dateStr, h = 12) => new Date(dateStr + `T${pad(h)}:00:00-03:00`).toISOString();
  const ME = 'u-ana', OT = 'u-bia', HH = 'hh-1';
  const cats = [
    ['c-merc', 'Mercado', 'despesa', '🛒', 800], ['c-mor', 'Moradia', 'despesa', '🏠', null], ['c-cont', 'Contas da casa', 'despesa', '💡', null],
    ['c-trans', 'Transporte', 'despesa', '🚌', null], ['c-sau', 'Saúde', 'despesa', '💊', null], ['c-edu', 'Educação', 'despesa', '📚', null],
    ['c-laz', 'Lazer', 'despesa', '🎉', 200], ['c-ali', 'Alimentação fora', 'despesa', '🍔', 300], ['c-comp', 'Compras', 'despesa', '🛍️', null],
    ['c-pet', 'Pets', 'despesa', '🐾', null], ['c-out', 'Outros', 'despesa', '📦', null],
    ['c-sal', 'Salário', 'receita', '💼', null], ['c-ext', 'Renda extra', 'receita', '✨', null], ['c-orec', 'Outras receitas', 'receita', '💰', null],
  ].map(([id, name, kind, icon, monthly_limit]) => ({ id, household_id: HH, name, kind, icon, monthly_limit, created_at: ts(mon(-8)) }));

  let n = 0; const tx = [];
  const T = (o) => { n++; tx.push(Object.assign({ id: 't' + pad(n), household_id: HH, kind: 'despesa', description: '', category_id: null, payment_method: null, paid_by: ME,
    bill_id: null, bill_month: null, scope: 'casa', wallet: 'conta', card_id: null, purchased_on: null, inst_n: null, inst_total: null, group_id: null, created_by: o.paid_by || ME,
    income_id: null, event_id: null, receipt_path: null, created_at: ts(o.occurred_on, 9 + (n % 10)) }, o)); };

  // últimos 5 meses + mês atual
  for (let k = -5; k <= 0; k++) {
    const last = k === 0 ? D : 28;
    T({ kind: 'receita', amount: 5200, occurred_on: mon(k, 5) <= day(0) ? mon(k, 5) : day(0), description: 'Salário', category_id: 'c-sal', paid_by: ME });
    if (k < 0) T({ kind: 'receita', amount: 3900 + k * 10, occurred_on: mon(k, 20), description: 'Salário Bia', category_id: 'c-sal', paid_by: OT });
    T({ amount: 21.9, occurred_on: mon(k, Math.min(3, last)), description: 'Spotify', category_id: 'c-laz', paid_by: OT });
    T({ amount: 140 + (k + 5) * 7, occurred_on: mon(k, Math.min(2, last)), description: 'Mercado da semana', category_id: 'c-merc' });
    T({ amount: 120 + (k + 5) * 3, occurred_on: mon(k, Math.min(4, last)), description: 'Mercado', category_id: 'c-merc', paid_by: OT });
    if (k < 0) T({ amount: 160, occurred_on: mon(k, 18), description: 'Feira', category_id: 'c-merc' });
    T({ amount: 38.5, occurred_on: mon(k, Math.min(1, last)), description: 'iFood', category_id: 'c-ali', paid_by: OT });
    if (k < 0) T({ amount: 1800, occurred_on: mon(k, 5), description: 'Aluguel', category_id: 'c-mor', bill_id: 'b-alug', bill_month: mon(k, 1) });
    T({ amount: 55 + k, occurred_on: mon(k, Math.min(2, last)), description: 'Uber', category_id: 'c-trans', scope: k === -1 ? 'pessoal' : 'casa' });
  }
  // mês atual: casos especiais
  T({ amount: 900, occurred_on: day(-1), description: 'Compra do mês grande', category_id: 'c-merc', receipt_path: HH + '/rc1.jpg', created_at: ts(day(-1), 20) });
  T({ amount: 64, occurred_on: day(0), description: 'Padaria', category_id: 'c-merc', wallet: 'va', paid_by: ME, created_at: ts(day(0), 8) });
  T({ kind: 'receita', amount: 800, occurred_on: mon(0, 1) <= day(0) ? mon(0, 1) : day(0), description: 'Vale-alimentação', wallet: 'va', paid_by: ME });
  T({ amount: 250, occurred_on: day(0), description: 'Presente de Natal', category_id: 'c-comp', event_id: 'ev-natal', created_at: ts(day(0), 9) });
  const gid = 'g-tv';
  for (let i = 1; i <= 3; i++) T({ amount: 400, occurred_on: mon(i - 1, 10), purchased_on: day(-2), description: 'Televisão', category_id: 'c-comp', card_id: 'card-1', inst_n: i, inst_total: 3, group_id: gid, payment_method: 'Crédito', created_at: ts(day(-2), 15) });
  T({ amount: 89.9, occurred_on: mon(1, 5), purchased_on: day(-1), description: 'Livro', category_id: 'c-edu', card_id: 'card-2', payment_method: 'Crédito', created_at: ts(day(-1), 11) });
  T({ amount: 75, occurred_on: mon(0, Math.min(10, 28)), purchased_on: mon(-1, 20), description: 'Farmácia', category_id: 'c-sau', card_id: 'card-1', payment_method: 'Crédito' });

  const bills = [
    { id: 'b-alug', name: 'Aluguel', amount: 1800, due_day: 5, kind: 'fixa', start_month: mon(-8), installments: null, category_id: 'c-mor', active: true, card_id: null, paid_by: null },
    { id: 'b-int', name: 'Internet', amount: 99.9, due_day: Math.min(D + 2, 28), kind: 'fixa', start_month: mon(-8), installments: null, category_id: 'c-cont', active: true, card_id: null, paid_by: null },
    { id: 'b-luz', name: 'Luz', amount: 180, due_day: 1, kind: 'fixa', start_month: mon(-8), installments: null, category_id: 'c-cont', active: true, card_id: null, paid_by: null },
    { id: 'b-gel', name: 'Geladeira', amount: 350, due_day: 15, kind: 'parcelada', start_month: mon(-3), installments: 10, category_id: 'c-comp', active: true, card_id: null, paid_by: null },
    { id: 'b-ipva', name: 'IPVA', amount: 1200, due_day: 20, kind: 'anual', start_month: mon(0), installments: null, category_id: 'c-trans', active: true, card_id: null, paid_by: null },
    { id: 'b-iptu', name: 'IPTU', amount: 900, due_day: 10, kind: 'anual', start_month: mon(2), installments: null, category_id: 'c-mor', active: true, card_id: null, paid_by: null },
    { id: 'b-net', name: 'Netflix', amount: 44.9, due_day: 5, kind: 'fixa', start_month: mon(-2), installments: null, category_id: 'c-laz', active: true, card_id: 'card-2', paid_by: OT },
    { id: 'b-old', name: 'Academia', amount: 120, due_day: 8, kind: 'fixa', start_month: mon(-8), installments: null, category_id: 'c-sau', active: false, card_id: null, paid_by: null },
    { id: 'b-fut', name: 'Curso', amount: 300, due_day: 12, kind: 'parcelada', start_month: mon(1), installments: 6, category_id: 'c-edu', active: true, card_id: null, paid_by: null },
  ].map(b => Object.assign({ household_id: HH, created_by: ME, created_at: ts(mon(-8)) }, b));
  // luz paga neste mês
  T({ amount: 180, occurred_on: mon(0, 1) <= day(0) ? mon(0, 1) : day(0), description: 'Luz', category_id: 'c-cont', bill_id: 'b-luz', bill_month: mon(0, 1) });

  const db = {
    households: [{ id: HH, name: 'Ana e Bia', invite_code: 'AB12CD', created_by: ME, created_at: ts(mon(-8)), alert_over: 300, week_day: null, week_hour: null, big_tx: 200, debt_extra: 100, plan_monthly: 300 }],
    members: [
      { household_id: HH, user_id: ME, display_name: 'Ana', created_at: ts(mon(-8)), avatar_path: null, va_monthly: 800, vr_monthly: null, notify: 'todos', remind: true, weekly: true },
      { household_id: HH, user_id: OT, display_name: 'Bia', created_at: ts(mon(-8)), avatar_path: HH + '/u-bia-1.jpg', va_monthly: null, vr_monthly: 600, notify: 'combinado', remind: false, weekly: true },
    ],
    categories: cats, bills, transactions: tx,
    goals: [
      { id: 'g-casa', household_id: HH, name: 'Entrada da casa', target: 50000, deadline: mon(18), icon: '🏡', kind: 'junta', owner: ME, created_at: ts(mon(-8)) },
      { id: 'g-res', household_id: HH, name: 'Reserva de emergência', target: 20000, deadline: null, icon: '🛟', kind: 'junta', owner: OT, created_at: ts(mon(-7)) },
      { id: 'g-bia', household_id: HH, name: 'Viagem da Bia', target: 3000, deadline: null, icon: '✈️', kind: 'individual', owner: OT, created_at: ts(mon(-6)) },
      { id: 'g-sur', household_id: HH, name: 'Aniversário', target: 800, deadline: mon(2), icon: '🎁', kind: 'surpresa', owner: ME, created_at: ts(mon(-2)) },
    ],
    goal_entries: [
      { id: 'e1', goal_id: 'g-casa', household_id: HH, amount: 8000, occurred_on: mon(-7, 3), note: 'Saldo inicial', created_by: ME },
      { id: 'e2', goal_id: 'g-casa', household_id: HH, amount: 600, occurred_on: mon(-2, 6), note: '', created_by: OT },
      { id: 'e3', goal_id: 'g-casa', household_id: HH, amount: 700, occurred_on: mon(-1, 6), note: '', created_by: ME },
      { id: 'e4', goal_id: 'g-casa', household_id: HH, amount: -200, occurred_on: day(-3), note: 'Retirada', created_by: ME },
      { id: 'e5', goal_id: 'g-res', household_id: HH, amount: 4100, occurred_on: mon(-1, 9), note: '', created_by: OT },
      { id: 'e6', goal_id: 'g-bia', household_id: HH, amount: 500, occurred_on: day(-2), note: '', created_by: OT },
      { id: 'e7', goal_id: 'g-sur', household_id: HH, amount: 150, occurred_on: day(-4), note: '', created_by: ME },
    ].map(e => Object.assign({ created_at: ts(e.occurred_on) }, e)),
    settlements: [],
    loans: [
      { id: 'l1', household_id: HH, lender: ME, borrower: OT, amount: 500, lent_on: day(-20), note: 'Conserto do carro', returned_on: null, created_by: ME, created_at: ts(day(-20)) },
      { id: 'l2', household_id: HH, lender: OT, borrower: ME, amount: 100, lent_on: day(-40), note: '', returned_on: day(-30), created_by: OT, created_at: ts(day(-40)) },
    ],
    loan_payments: [{ id: 'lp1', household_id: HH, loan_id: 'l1', amount: 200, paid_on: day(-10), created_by: OT, created_at: ts(day(-10)) }],
    cards: [
      { id: 'card-1', household_id: HH, name: 'Cartão da sogra', holder: 'Dona Rosa', closing_day: 3, due_day: 10, active: true, created_at: ts(mon(-6)), monthly_cap: 1500, credit_limit: 5000, pix_key: 'rosa@exemplo.test' },
      { id: 'card-2', household_id: HH, name: 'Nubank roxo', holder: null, closing_day: 28, due_day: 5, active: true, created_at: ts(mon(-5)), monthly_cap: null, credit_limit: null, pix_key: null },
    ],
    card_payments: [{ id: 'cp1', household_id: HH, card_id: 'card-1', month: mon(-1), paid_on: mon(-1, 10), paid_by: OT, amount: 610 }],
    shopping_items: [
      { id: 's1', household_id: HH, name: 'Toalhas', done: false, created_by: ME, created_at: ts(day(-9)), price: 45, qty: 4, priority: 1, for_who: 'casa', link: 'loja.test/toalha', photo_path: HH + '/lista/a.jpg', bought_on: null, tx_id: null },
      { id: 's2', household_id: HH, name: 'Air fryer', done: false, created_by: OT, created_at: ts(day(-8)), price: 420, qty: 1, priority: 2, for_who: 'nos', link: null, photo_path: null, bought_on: null, tx_id: null },
      { id: 's3', household_id: HH, name: 'Tapete', done: false, created_by: OT, created_at: ts(day(-7)), price: null, qty: 1, priority: 3, for_who: 'casa', link: null, photo_path: null, bought_on: null, tx_id: null },
      { id: 's4', household_id: HH, name: 'Panelas', done: true, created_by: ME, created_at: ts(day(-30)), price: 300, qty: 1, priority: 2, for_who: 'casa', link: null, photo_path: null, bought_on: day(-12), tx_id: null },
    ],
    wishes: [
      { id: 'w1', household_id: HH, name: 'Fone novo', price: 350, created_by: ME, created_at: ts(day(-5)), decision: null, decided_at: null },
      { id: 'w2', household_id: HH, name: 'Tênis', price: 500, created_by: OT, created_at: ts(day(-40)), decision: null, decided_at: null },
      { id: 'w3', household_id: HH, name: 'Relógio', price: 280, created_by: OT, created_at: ts(day(-60)), decision: 'desistiu', decided_at: ts(day(-25)) },
    ],
    push_subs: [],
    incomes: [
      { id: 'i1', household_id: HH, user_id: ME, name: 'Salário Ana', amount: 5200, day: 5, wallet: 'conta', variable: false, category_id: 'c-sal', active: true, created_at: ts(mon(-3)) },
      { id: 'i2', household_id: HH, user_id: OT, name: 'Salário Bia', amount: 3900, day: Math.max(1, D - 1), wallet: 'conta', variable: true, category_id: 'c-sal', active: true, created_at: ts(mon(-3)) },
      { id: 'i3', household_id: HH, user_id: OT, name: 'VR Bia', amount: 600, day: 28, wallet: 'vr', variable: false, category_id: null, active: true, created_at: ts(mon(-3)) },
    ],
    events: [
      { id: 'ev-natal', household_id: HH, name: 'Natal ' + Y, icon: '🎄', budget: 1500, active: true, created_at: ts(mon(-1)) },
      { id: 'ev-viag', household_id: HH, name: 'Viagem de férias', icon: '🏖️', budget: null, active: false, created_at: ts(mon(-4)) },
    ],
    challenges: [
      { id: 'ch1', household_id: HH, name: '🍔 Semana sem delivery', category_id: null, keyword: 'ifood', days: 7, started_on: day(-3), created_at: ts(day(-3)) },
      { id: 'ch2', household_id: HH, name: '🎉 7 dias sem Lazer', category_id: 'c-laz', keyword: null, days: 7, started_on: day(-12), created_at: ts(day(-12)) },
    ],
    receivables: [
      { id: 'r1', household_id: HH, person: 'Carla', amount: 60, note: 'pizza de sábado', created_on: day(-6), received_on: null, created_by: ME },
      { id: 'r2', household_id: HH, person: 'Duda', amount: 35, note: null, created_on: day(-20), received_on: day(-15), created_by: OT },
    ],
    tx_comments: [],
    debts: [
      { id: 'd1', household_id: HH, name: 'Cheque especial', balance: 1200, rate: 8, min_payment: 150, active: true, created_at: ts(mon(-2)), updated_at: ts(mon(-2)) },
      { id: 'd2', household_id: HH, name: 'Empréstimo do banco', balance: 6000, rate: 2.5, min_payment: 120, active: true, created_at: ts(mon(-3)), updated_at: ts(mon(-3)) },
    ],
    week_checkins: [{ id: 'wc1', household_id: HH, week_start: (() => { const x = new Date(Y, M - 1, D); x.setDate(x.getDate() - ((x.getDay() + 6) % 7) - 7); return ymd(x.getFullYear(), x.getMonth() + 1, x.getDate()); })(), saved: 100, created_by: ME, created_at: ts(day(-7)) }],
  };
  // comentários no gasto grande
  const big = tx.find(t => t.description === 'Compra do mês grande');
  db.tx_comments.push({ id: 'cm1', household_id: HH, tx_id: big.id, user_id: OT, body: 'Valeu a pena?', created_at: ts(day(-1), 21) },
    { id: 'cm2', household_id: HH, tx_id: big.id, user_id: ME, body: '👍', created_at: ts(day(-1), 22) });
  return { db, user: { id: ME, email: 'ana@exemplo.test' }, hidden: [{ owner: OT, total: 1 }] };
};
