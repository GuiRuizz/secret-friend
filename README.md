# Amigo Secreto

Aplicação web para organizar amigo secreto com sorteio inteligente e envio individual pelo WhatsApp.

## O que a plataforma faz

- Cadastro de eventos, famílias e participantes com nome, família e WhatsApp.
- Regra por família: membros **podem** ou **não podem** tirar uns aos outros.
- Sorteio aleatório que garante:
  - cada pessoa tira exatamente uma pessoa;
  - cada pessoa é sorteada exatamente uma vez;
  - ninguém tira a si mesmo;
  - restrições de família são respeitadas;
  - ciclos de duas pessoas não acontecem.
- Detecção de configurações impossíveis com mensagens explicativas.
- Resultado persistido e criptografado; recarregar a página não muda o sorteio.
- Envio individual por WhatsApp com status, histórico, reenvio de falhas e proteção contra duplicidade.
- Painel administrativo protegido por senha. Nenhum endpoint público expõe resultados.

## Stack

TanStack Start + React 19, SQLite via `node:sqlite`, Tailwind CSS v4, Zod e Vitest. O motor de sorteio é independente da UI.

A arquitetura completa, o modelo de dados e o algoritmo estão em [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Rodar localmente

Requisitos: **Node.js 24+** (por causa do `node:sqlite`).

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000` e entre com a senha de desenvolvimento padrão:

```text
amigo-secreto
```

O banco é criado automaticamente em `data/secret-friend.db`. Use o botão **Criar exemplo** no painel para popular um evento com três famílias e nove participantes.

## Variáveis de ambiente

Copie `.env.example` para `.env` ou configure direto no ambiente.

| Variável                   | Obrigatória em produção | Descrição                                                       |
| -------------------------- | ----------------------- | --------------------------------------------------------------- |
| `ADMIN_PASSWORD`           | Sim                     | Senha do organizador                                            |
| `SESSION_SECRET`           | Sim                     | Segredo para assinar o cookie de sessão                         |
| `DRAW_ENCRYPTION_KEY`      | Recomendada             | Chave AES-256 (base64/hex). Sem ela, deriva de `SESSION_SECRET` |
| `DATABASE_PATH`            | Não                     | Caminho do SQLite. Padrão: `data/secret-friend.db`              |
| `WHATSAPP_PROVIDER`        | Não                     | `mock` (padrão), `cloud-api` ou `twilio`                        |
| `WHATSAPP_ACCESS_TOKEN`    | Cloud API               | Token da Meta                                                   |
| `WHATSAPP_PHONE_NUMBER_ID` | Cloud API               | ID do número no WhatsApp Business                               |
| `WHATSAPP_API_VERSION`     | Não                     | Padrão: `v23.0`                                                 |
| `WHATSAPP_TEMPLATE_NAME`   | Recomendada             | Template aprovado para envio fora da janela de 24h              |
| `WHATSAPP_TEMPLATE_LANG`   | Não                     | Padrão: `pt_BR`                                                 |
| `TWILIO_ACCOUNT_SID`       | Twilio                  | Account SID da Twilio                                           |
| `TWILIO_AUTH_TOKEN`        | Twilio                  | Auth Token da Twilio                                            |
| `TWILIO_WHATSAPP_FROM`     | Twilio                  | Remetente WhatsApp, ex.: `whatsapp:+14155238886`                |
| `TWILIO_CONTENT_SID`       | Twilio (opcional)       | Template Content SID (`HX...`); `{{1}}`=nome, `{{2}}`=sorteado  |

> Em desenvolvimento, sem `ADMIN_PASSWORD` e `SESSION_SECRET`, a aplicação usa valores padrão seguros apenas para ambiente local. Em produção ela se recusa a iniciar sem essas variáveis.

## Scripts

```bash
npm run dev         # servidor de desenvolvimento
npm run build       # build de produção (Nitro)
npm run preview     # prévia do build
npm test            # testes do motor, serviços e telefone
npm run test:watch  # testes em watch
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm run format      # Prettier + ESLint --fix
npm run check       # Prettier --check
```

## Sorteio: como funciona

O sorteio é modelado como um grafo direcionado. Arestas proibidas incluem autosorteio e, quando a família tem restrição, membros da mesma família. O motor:

1. valida mínimo de 3 participantes, opções por pessoa e emparelhamento perfeito;
2. busca uma solução com backtracking + MRV + forward checking;
3. poda ramos que formariam ciclo de duas pessoas;
4. usa poda por emparelhamento bipartido;
5. tenta várias ordens aleatórias e tem fallback determinístico;
6. valida a solução final antes de salvar.

Configurações impossíveis retornam códigos e mensagens como `NO_VALID_SOLUTION`, `PARTICIPANT_WITHOUT_OPTIONS` e `NO_PERFECT_MATCHING`.

## Segurança e privacidade

- Cookie de sessão HMAC, `HttpOnly`, `SameSite=Lax`, `Secure` em produção.
- Rate limit de login por IP.
- Todas as operações de dados exigem administrador autenticado.
- IDs sorteados gravados com AES-256-GCM; hash HMAC garante unicidade sem expor o receptor.
- Telefones mascarados nas listas.
- Combinações só aparecem após confirmação explícita de revelação.
- Envio idempotente: mensagens `sent` não são reenviadas; `sending` tem claim com expiração; falhas podem ser reenviadas.
- Estrutura de famílias/participantes fica bloqueada depois do sorteio. Refazer o sorteio só é permitido enquanto não houver envios.

## WhatsApp

Por padrão, `WHATSAPP_PROVIDER=mock`: nenhuma mensagem real é enviada, mas todo o fluxo (status, histórico, falhas e reenvio) funciona.

Provedores disponíveis:

- **Manual (`WHATSAPP_PROVIDER=manual`)**: ideal para uso familiar. O painel gera um link `wa.me` com uma mensagem contendo um **link secreto pessoal**; a pessoa abre o link e vê apenas o próprio resultado (o organizador não vê). Depois você marca como enviada. Não precisa de API nem conta comercial.
- **Twilio (`WHATSAPP_PROVIDER=twilio`)**: defina `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` e `TWILIO_WHATSAPP_FROM`. Para testes, você pode usar o sandbox do Twilio; em produção, use um remetente WhatsApp aprovado no Twilio. Se o Twilio exigir template, configure `TWILIO_CONTENT_SID`.
- **Meta Cloud API (`WHATSAPP_PROVIDER=cloud-api`)**: defina `WHATSAPP_ACCESS_TOKEN` e `WHATSAPP_PHONE_NUMBER_ID`. Recomenda-se usar um template aprovado em produção, pois a Cloud API não permite texto livre fora da janela de 24 horas.

## Deploy

O repositório inclui `vercel.json` e build Nitro. Para Vercel:

1. importe o repositório;
2. configure as variáveis de produção;
3. faça o deploy.

**Atenção:** SQLite local não é persistente em ambientes serverless. Para produção real em Vercel, troque a camada de repositórios por Postgres (Neon, Supabase) ou Turso/libSQL. A arquitetura já isola o banco nos repositórios para facilitar essa troca.

## Estrutura

```text
src/routes/                 Telas (login, painel, eventos, famílias, participantes, sorteio, envio)
src/lib/draw/               Motor de sorteio + testes
src/server/functions/       Server functions com validação Zod
src/server/handlers/        Autorização e orquestração
src/server/services/        Casos de uso
src/server/repositories/    SQL e persistência
src/server/whatsapp/        Provedores mock, Cloud API, Twilio e manual
src/components/             UI, modais, toasts, ícones
docs/ARCHITECTURE.md        Arquitetura, modelo e algoritmo detalhados
```

## Licença

Projeto pessoal. Sinta-se livre para adaptar.
