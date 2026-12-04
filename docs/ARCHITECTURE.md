# Arquitetura — Amigo Secreto

Plataforma administrativa para organizar amigo secreto com restrições por família, sorteio justo e envio individual por WhatsApp.

## Stack

- **TanStack Start** (React 19 + Vite 8 + Nitro) com rotas de arquivo e server functions.
- **Node.js 24** e `@libsql/client` (libSQL/Turso) (`DatabaseSync`) para persistência local.
- **Tailwind CSS v4** para a interface.
- **Zod** para validação de entrada nas server functions.
- **Vitest** para testes do motor de sorteio e dos serviços.

O projeto não usa ORM. A camada de repositórios isola o SQL e permite trocar SQLite por Postgres/Turso sem alterar as regras de negócio.

## Visão em camadas

```text
src/routes/                 Rotas e telas (React)
src/components/             UI reutilizável, modais, toasts
src/lib/                    Regras puras, tipos compartilhados, telefone, formatação
src/lib/draw/               Motor de sorteio independente da UI
src/server/functions/       Server functions (borda cliente -> servidor)
src/server/handlers/        Autorização, orquestração e erros de domínio
src/server/services/        Casos de uso (sorteio, envio, workspace, seed)
src/server/repositories/    Acesso a dados (SQL)
src/server/whatsapp/        Abstração de provedor (mock / Cloud API / Twilio)
src/server/db.ts            Banco SQLite, schema e transações
```

### Fluxo de uma requisição

1. A tela chama uma **server function** (`createServerFn`) com validação Zod.
2. A function importa dinamicamente o handler no servidor. Nada de `@libsql/client` (libSQL/Turso), cookies ou segredos é importado no bundle do cliente.
3. O handler executa `assertAdmin()`, valida regras de negócio e chama o serviço.
4. O serviço usa repositórios dentro de uma transação quando há escrita múltipla.
5. O retorno é um DTO serializável, sem campos sensíveis.

## Modelo de dados

### `events`

| Coluna                     | Tipo             | Observação        |
| -------------------------- | ---------------- | ----------------- |
| `id`                       | TEXT PK          | UUID              |
| `name`                     | TEXT             | Nome do evento    |
| `description`              | TEXT             | Texto livre       |
| `event_date`               | TEXT nullable    | `YYYY-MM-DD`      |
| `suggested_gift_cents`     | INTEGER nullable | Valor em centavos |
| `created_at`, `updated_at` | TEXT             | ISO 8601          |

### `families`

| Coluna              | Tipo    | Observação                                      |
| ------------------- | ------- | ----------------------------------------------- |
| `id`                | TEXT PK | UUID                                            |
| `event_id`          | TEXT FK | `ON DELETE CASCADE`                             |
| `name`              | TEXT    | Único por evento                                |
| `allow_same_family` | INTEGER | `1` permite sortear entre membros; `0` bloqueia |
| `created_at`        | TEXT    | ISO 8601                                        |

### `participants`

| Coluna       | Tipo    | Observação    |
| ------------ | ------- | ------------- |
| `id`         | TEXT PK | UUID          |
| `event_id`   | TEXT FK | Cascata       |
| `family_id`  | TEXT FK | Cascata       |
| `name`       | TEXT    | Nome exibido  |
| `phone`      | TEXT    | E.164 sem `+` |
| `created_at` | TEXT    | ISO 8601      |

O mesmo número de WhatsApp pode ser compartilhado por mais de um participante no mesmo evento (por exemplo, menor de idade usando o número do responsável). Cada participante continua recebendo a própria mensagem individual.

### `draws`

| Coluna              | Tipo           | Observação                   |
| ------------------- | -------------- | ---------------------------- |
| `id`                | TEXT PK        | UUID                         |
| `event_id`          | TEXT FK UNIQUE | Um sorteio por evento        |
| `algorithm_version` | TEXT           | Ex.: `cycle-cover-v1`        |
| `participant_count` | INTEGER        | Snapshot                     |
| `cycle_count`       | INTEGER        | Quantidade de ciclos gerados |
| `created_at`        | TEXT           | ISO 8601                     |

### `assignments`

| Coluna                | Tipo    | Observação                 |
| --------------------- | ------- | -------------------------- |
| `id`                  | TEXT PK | UUID                       |
| `draw_id`             | TEXT FK | Cascata                    |
| `giver_id`            | TEXT FK | Quem tirou                 |
| `receiver_hash`       | TEXT    | HMAC-SHA256 do ID sorteado |
| `receiver_ciphertext` | TEXT    | AES-256-GCM                |
| `receiver_iv`         | TEXT    | IV do AES-GCM              |
| `receiver_tag`        | TEXT    | Auth tag do AES-GCM        |

`UNIQUE (draw_id, giver_id)` garante um presente por pessoa. `UNIQUE (draw_id, receiver_hash)` garante que ninguém seja sorteado duas vezes sem revelar o ID em texto puro.

### `messages`

| Coluna                       | Tipo           | Observação                             |
| ---------------------------- | -------------- | -------------------------------------- |
| `id`                         | TEXT PK        | UUID                                   |
| `draw_id`                    | TEXT FK        | Cascata                                |
| `assignment_id`              | TEXT FK UNIQUE | Uma mensagem por par                   |
| `participant_id`             | TEXT FK        | Quem recebe                            |
| `status`                     | TEXT           | `pending`, `sending`, `sent`, `failed` |
| `provider`                   | TEXT           | `mock` ou `cloud-api`                  |
| `phone_masked`               | TEXT           | Telefone mascarado para exibição       |
| `provider_message_id`        | TEXT nullable  | ID retornado pelo provedor             |
| `error`                      | TEXT nullable  | Última falha                           |
| `attempts`                   | INTEGER        | Contador de tentativas                 |
| `sent_at`, `last_attempt_at` | TEXT nullable  | ISO 8601                               |
| `created_at`, `updated_at`   | TEXT           | ISO 8601                               |

### `message_logs`

Auditoria de tentativas e confirmações: `message_id`, `status` (`attempt`, `sent`, `failed`), `detail` e `created_at`.

## Regras do sorteio

Cada participante é um vértice. Uma aresta `A -> B` significa "A tira B". A matriz de permissões é construída assim:

```text
permitido(A, B) =
  A != B
  E (allowSameFamily(A) OU family(A) != family(B))
```

Como `allowSameFamily` é uma propriedade da família, a restrição é naturalmente simétrica entre membros.

### Validação antes de sortear (`validateDraw`)

1. Mínimo de **3 participantes** (dois não conseguem evitar ciclo de 2).
2. Nenhum participante pode ficar sem opções.
3. Deve existir um emparelhamento perfeito no grafo bipartido (condição necessária).
4. O solver determinístico verifica se existe solução sem ciclos de 2.
5. Problemas são devolvidos como `issues` com código e mensagem explicativa.

Códigos: `TOO_FEW_PARTICIPANTS`, `PARTICIPANT_WITHOUT_OPTIONS`, `NO_PERFECT_MATCHING`, `NO_VALID_SOLUTION`, `SEARCH_LIMIT`.

### Geração (`drawSecretFriends`)

- Backtracking com **MRV** (escolhe primeiro quem tem menos opções).
- **Forward checking** após cada escolha.
- **Poda por emparelhamento bipartido** (algoritmo de augmenting path) quando restam poucos vértices.
- **Poda de ciclo de 2**: se os dois últimos vértices só podem apontar um para o outro, o ramo é descartado.
- Ordem de candidatos embaralhada e desempates aleatórios.
- Até 40 tentativas aleatórias com orçamento de nós; depois um fallback determinístico.
- O resultado passa por uma **validação final independente** (`deliverValidSolution`) antes de ser persistido.
- Toda solução tem tamanho `n`, cada receptor aparece uma vez, sem auto-sorteio, sem violar família e sem ciclos de tamanho 2.

Ciclos maiores são permitidos. O algoritmo não tenta impor um ciclo único — isso é o que permite viabilizar restrições mais rígidas.

### Persistência do sorteio

O sorteio inteiro é gravado em uma transação:

1. Cria `draws`.
2. Para cada par, criptografa o ID do sorteado e grava `assignments` com hash único.
3. Cria uma `messages` `pending` por participante.

Falha em qualquer etapa reverte tudo. Recarregar a página não altera o resultado: ele já está persistido.

## Segurança e privacidade

- **Admin único** autenticado por senha (`ADMIN_PASSWORD`) e cookie de sessão HMAC assinado, `HttpOnly`, `SameSite=Lax` e `Secure` em produção.
- **Rate limit** de login em memória: 8 tentativas por 10 minutos por IP.
- **Todas as server functions** de dados chamam `assertAdmin()`; não existem endpoints públicos de resultado.
- **Criptografia em repouso** dos IDs sorteados com AES-256-GCM. A chave vem de `DRAW_ENCRYPTION_KEY` ou é derivada de `SESSION_SECRET`.
- **Hash HMAC** do receptor para unicidade sem texto puro.
- **Telefones mascarados** nas listas (`maskPhone`); o número completo só é usado no envio.
- **Revelação explícita**: para ver os ciclos com nomes é necessário chamar `revealDraw` com `confirm: true`. A tela de envio nunca mostra as combinações.
- **Idempotência de envio**: `sent` não é reenviado; `sending` usa claim atômico com expiração; falhas podem ser reenviadas.
- **Bloqueio estrutural**: com sorteio existente, famílias e participantes não podem ser alterados. Refazer o sorteio só é permitido se não houver mensagens `sent`/`sending`.
- **Validação no servidor**, não apenas no formulário. Zod valida formato; handlers validam regras de negócio e vínculo com o evento.

## WhatsApp

Interface `WhatsAppProvider`:

```ts
send({ to, giverName, receiverName }) -> { providerMessageId, messageText }
```

- `mock` (padrão): simula envio, registra no histórico e permite testar todo o fluxo.
- `cloud-api`: usa a WhatsApp Business Cloud API da Meta.
- `twilio`: usa a API do Twilio para WhatsApp.
- `manual`: gera link `wa.me` com uma mensagem contendo um link secreto (`/r/:token`); o destinatário abre o link e vê apenas o próprio resultado, sem o organizador ver. O organizador marca como enviada no painel.

Mensagem individual contém apenas o nome de quem a pessoa tirou. Não há endpoint para consultar o resultado por telefone.

### Variáveis da Cloud API

```env
WHATSAPP_PROVIDER=cloud-api
WHATSAPP_ACCESS_TOKEN=...
WHATSAPP_PHONE_NUMBER_ID=...
WHATSAPP_API_VERSION=v23.0
WHATSAPP_TEMPLATE_NAME=amigo_secreto_resultado
WHATSAPP_TEMPLATE_LANG=pt_BR
```

Sem template, a API tenta enviar texto livre. Fora da janela de 24h, a Meta exige template aprovado — por isso o suporte a template é recomendado em produção.

### Variáveis do Twilio

```env
WHATSAPP_PROVIDER=twilio
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=...
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
TWILIO_CONTENT_SID=HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx # opcional
```

Para testes, use o sandbox do Twilio e faça os participantes entrarem no sandbox. Se o Twilio retornar `ContentSid Required`, crie um Content Template aprovado e configure `TWILIO_CONTENT_SID`; o provedor envia `{{1}}` como nome do participante e `{{2}}` como pessoa sorteada. Em produção, use um remetente WhatsApp aprovado no Twilio e respeite as regras de template/janela da Meta.

## Configuração

```env
ADMIN_PASSWORD=troque-esta-senha
SESSION_SECRET=uma-string-longa-e-aleatoria
DRAW_ENCRYPTION_KEY=base64-ou-hex-de-32-bytes   # opcional se SESSION_SECRET existir
DATABASE_PATH=data/secret-friend.db
```

Em desenvolvimento, sem variáveis, a senha é `amigo-secreto` e o banco fica em `data/secret-friend.db`.

## Limitações e produção

- `@libsql/client` (libSQL/Turso) é experimental no Node 24 e grava em disco local. Em serverless (Vercel, Lambda), o filesystem não é persistente e instâncias não compartilham o banco.
- Para produção real, troque a camada de repositórios por **Postgres**, **Turso/libSQL** ou outro banco gerenciado. A interface dos serviços não muda.
- Sessões e rate limit em memória não são compartilhados entre múltiplas instâncias; use Redis ou um store persistente em escala.
- Faça backup do banco e proteja as chaves de criptografia. Perder a chave torna os sorteios irrecuperáveis.
- A Cloud API exige conta Meta Business, número verificado e templates aprovados.

## Testes

```bash
npm test        # motor + serviços + telefone
npm run typecheck
npm run lint
npm run build
```

O motor de sorteio é testado com cenários de:

- regras básicas e autosorteio;
- restrições por família nos dois sentidos;
- impossibilidade por falta de opções;
- impossibilidade por emparelhamento;
- impossibilidade por ciclo de 2;
- viabilidade com ciclos maiores;
- determinismo do fallback e aleatoriedade com `random` injetado;
- validação de resultados inválidos.

Os serviços cobrem criação de evento, bloqueio após sorteio, persistência criptografada, revelação, reset, envio idempotente e reenvio de falhas.
