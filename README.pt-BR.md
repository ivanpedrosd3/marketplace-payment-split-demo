# Marketplace com divisão de pagamentos
**Versão validada v0.1.0 · modo MOCK · sem transações reais.**

Marketplace fictício de produtos digitais: carrinho multivendedor, comissões, pagamento simulado, webhooks assinados, estornos parciais/totais, ledger e conciliação. Painel administrativo e relatórios separados para os dois vendedores do seed.

## Rodar localmente
Node 26.5.0, npm, Docker Compose v2.
```sh
npm ci --ignore-scripts
npm run setup
docker compose up -d --build api
```
Acesse http://127.0.0.1:3006. Selecione administrador/vendedor e use o token correspondente no .env gerado localmente (ADMIN_TOKEN, SELLER_A_TOKEN ou SELLER_B_TOKEN; não compartilhe). Escolha produtos de sellers diferentes, crie pedido e simule aprovação ou falha; estorne parte ou todo valor aprovado. Conciliação compara o saldo capturado menos estornos com o ledger. Valores em centavos e comissões em basis points; arredondamento determinístico e snapshot por item.

## Validação e limites
`npm run lint && npm run typecheck && npm run build && npm test`. Em projeto Docker descartável e isolado, execute `./scripts/validate.sh`. O modo MOCK não é integração real com gateway. Novos sellers participam do catálogo mas somente os dois do seed têm token de acesso; provisionamento de conta de produção está fora do escopo. Não exponha a API publicamente. Código MIT.

[Especificação](docs/SPEC.md) · [API](docs/API.md) · [Segurança](docs/THREAT_MODEL.md) · [Verificação](docs/VERIFICATION.md) · [English](README.md).

![Painel validado](docs/screenshots/dashboard.png)
