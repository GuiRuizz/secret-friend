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

TanStack Start + React 19, SQLite/libSQL via `@libsql/client` (local ou Turso), Tailwind CSS v4, Zod e Vitest. O motor de sorteio  independente da UI.

A arquitetura completa, o modelo de dados e o algoritmo esto em [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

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

## Variveis de ambiente

Copie `.env.example` para `.env` ou configure direto no ambiente.

| Varivel | Obrigatria em produo | Descrio |
| --- | --- | --- |
| `ADMIN_PASSWORD` | Sim | Senha do organizador |
| `SESSION_SECRET` | Sim | Segredo para assinar o cookie de sesso |
| `DRAW_ENCRYPTION_KEY` | Recomendada | Chave AES-256 (base64/hex). Sem ela, deriva de `SESSION_SECRET` |
| `DATABASE_PATH` | No | Caminho do SQLite local. Padro: `data/secret-friend.db` (ignorado quando `TURSO_DATABASE_URL` est definido) |
| `TURSO_DATABASE_URL` | Sim (Vercel/Turso) | URL do banco Turso/libSQL, ex.: `libsql://...` |
| `TURSO_AUTH_TOKEN` | Sim (Turso) | Token de acesso do Turso |
| `WHATSAPP_PROVIDER` | No | `mock` (padro), `cloud-api`, `twilio` ou `manual` |
| `WHATSAPP_ACCESS_TOKEN` | Cloud API | Token da Meta |
| `WHATSAPP_PHONE_NUMBER_ID` | Cloud API | ID do nmero no WhatsApp Business |
| `WHATSAPP_API_VERSION` | No | Padro: `v23.0` |
| `WHATSAPP_TEMPLATE_NAME` | Recomendada | Template aprovado para envio fora da janela de 24h |
| `WHATSAPP_TEMPLATE_LANG` | No | Padro: `pt_BR` |
| `TWILIO_ACCOUNT_SID` | Twilio | Account SID da Twilio |
| `TWILIO_AUTH_TOKEN` | Twilio | Auth Token da Twilio |
| `TWILIO_WHATSAPP_FROM` | Twilio | Remetente WhatsApp, ex.: `whatsapp:+14155238886` |
| `TWILIO_CONTENT_SID` | Twilio (opcional) | Template Content SID (`HX...`); `{{1}}=nome`, `{{2}}=sorteado` |

> Em desenvolvimento, sem `ADMIN_PASSWORD` e `SESSION_SECRET`, a aplicao usa valores padro seguros apenas para ambiente local. Em produo ela se recusa a iniciar sem essas variveis.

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

## Lista de desejos (Amazon)

Cada participante pode cadastrar o que gostaria de ganhar no **mesmo link secreto** que já recebe no WhatsApp (`/r/<token>`):

- a página mostra o resultado do sorteio;
- **Desejos de <amigo>**: a lista do seu amigo secreto, com link do produto e botão de busca na Amazon;
- **Meus desejos**: o próprio participante adiciona/remove itens (título, link opcional e observações).

Não é necessário enviar uma mensagem extra: o link do resultado já serve para cadastrar os desejos. Os itens ficam vinculados ao participante e continuam valendo mesmo se o sorteio for refeito.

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

## Deploy (Vercel + Turso)

O projeto j est preparado para Vercel (`vercel.json`) e usa `@libsql/client`, que funciona com arquivo local em desenvolvimento e com Turso em produo.

1. Crie um banco no Turso e copie a URL `libsql://...` e o token.
2. Importe o repositrio na Vercel: https://vercel.com/new (repo `GuiRuizz/secret-friend`).
3. Configure as variveis de ambiente na Vercel:
   - `ADMIN_PASSWORD`
   - `SESSION_SECRET`
   - `DRAW_ENCRYPTION_KEY` (recomendado)
   - `TURSO_DATABASE_URL`
   - `TURSO_AUTH_TOKEN`
   - `WHATSAPP_PROVIDER=manual` (ou outro provedor)
4. Faa o deploy.

Notas:
- Sem `TURSO_DATABASE_URL`, a aplicao usa SQLite local (`DATABASE_PATH`). Isso  timo para desenvolvimento, mas **no  persistente** no filesystem serverless da Vercel.
- O Turso usa SQLite/libSQL remoto, ento o schema/migrations existentes funcionam sem trocar a lgica de negcio.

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


## Baileys (QR Code) — opção de teste

Esta opção permite conectar o WhatsApp do **criador da conta** escaneando um QR Code (1 sessão por usuário/criador).

> Importante: Baileys **não é API oficial** do WhatsApp e não deve rodar na Vercel (precisa de processo sempre ligado). Use como teste.

### Como testar localmente
1. Em um terminal, suba o worker:
   ```bash
   cd baileys-worker
   npm install
   # opcional: BAILEYS_WORKER_SECRET=uma-senha-longa
   npm start
   ```
2. No app (`.env`):
   ```env
   BAILEYS_WORKER_URL=http://localhost:3333
   BAILEYS_WORKER_SECRET=uma-senha-longa   # se definiu no worker
   ```
3. No painel, vá em **Envio** e selecione o provedor **WhatsApp conectado (Baileys / QR Code)**.
4. Clique em **Gerar / conectar QR**, escaneie no WhatsApp (Aparelhos conectados) e envie.

### Hospedagem grátis (worker)
- **Recomendado (grátis 24/7): Oracle Cloud Always Free (VM)** — roda Node + Baileys continuamente.
- Render/Fly/Railway podem servir para testes, mas podem dormir/ter limites no plano grátis.

> 📖 Passo a passo completo de deploy (Oracle Cloud Always Free + systemd + HTTPS opcional): [`baileys-worker/README.md`](baileys-worker/README.md).

O worker guarda a sessão em `baileys-worker/data/` (uma pasta por usuário).
