# A Duas

App de finanças do casal: as contas da casa, juntas. PWA em JavaScript puro, com banco de dados no Supabase e hospedagem no Vercel.

Autoria: Jessica Farias Fusquiani.

## Onde fica cada coisa

Os scripts são carregados nesta ordem pelo `index.html`:

| Arquivo | O que tem |
|---|---|
| `core.js` | Utilitários (dinheiro, datas), estado `S`, tema, entrada na conta e `boot` |
| `dados.js` | Carregamento do banco (`loadAll`, `loadMonth`), contas do mês, lançamentos automáticos de cartão e de entradas fixas |
| `telas.js` | `render` e as cinco abas: Início, Extrato, Orçamento, Contas, Caixinhas |
| `forms.js` | Formulários: lançamento, categoria, conta, pagar conta, caixinha, empréstimo, ajustes |
| `cartoes.js` | Cartões, faturas, teto e limite, compras para a próxima fatura |
| `contas.js` | Contas anuais e calendário do mês |
| `orcamento.js` | Entradas fixas, eventos, limite sugerido, comparação com o mês anterior, assinaturas |
| `metas.js` | Plano da caixinha, reserva de emergência, vontades, dívidas |
| `extrato.js` | Busca e planilha, quem deve a vocês, lançamento rápido por texto, comprovante, "lançar de novo" |
| `inicio.js` | Cartões da tela inicial: gastar hoje, sobra, previsão, desafios, modo simples, momento da semana, sequências, gastos fora do padrão, retrospectiva, lista da casa |
| `sistema.js` | Privacidade, senha ao abrir, avisos no celular, leitura de nota fiscal, atualização automática |
| `start.js` | Liga os botões fixos e inicia a sessão |
| `sw.js` | Avisos no celular e uso sem internet: guarda os arquivos do app e a última resposta de cada consulta ao banco |
| `app.css` | Todos os estilos |

Cada função é definida uma única vez. Ao publicar uma mudança, troque o número em `version.txt`: os celulares abertos recarregam sozinhos.

Publicação: cada envio para a branch `main` no GitHub publica sozinho no Vercel.

## Testes

`testes/` roda o app num navegador automatizado, com um banco simulado (dados fictícios), e registra o HTML de cada tela e cada gravação feita no banco. Serve para comparar duas versões e garantir que uma mudança não alterou o resto.

```bash
node testes/run.js <pasta-da-versão-A> 2026-12-05 a.json
node testes/run.js <pasta-da-versão-B> 2026-12-05 b.json
python3 testes/compare.py a.json b.json
```

Outros testes:

- `node testes/visibilidade.js <pasta>`: quantas consultas o app faz ao voltar para a frente.
- `node testes/offline.js <pasta>`: abrir e ler sem internet (banco simulado no navegador).
- `node testes/offline-real.js <pasta>`: abrir sem internet com a biblioteca real do Supabase e o login vencido.

Requer Node com Playwright. As pastas `testes/` e `supabase/` não são publicadas (`.vercelignore`).
