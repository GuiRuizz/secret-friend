# Baileys worker (WhatsApp por QR Code)

Worker HTTP independente que conecta o WhatsApp do **criador da conta** via QR Code
(1 sessão por usuário) e envia as mensagens a pedido do app.

> ⚠️ Baileys usa o protocolo não oficial do WhatsApp Web. Existe risco de bloqueio/restrição.
> Use por sua conta e risco. **Não roda na Vercel** — precisa de um processo sempre ligado.

## Endpoints

Todos exigem `Authorization: Bearer <BAILEYS_WORKER_SECRET>` (exceto `/health`).

| Método | Rota             | Descrição                                  |
| ------ | ---------------- | ------------------------------------------ |
| GET    | `/health`        | Health check (sem auth)                    |
| GET    | `/status?userId=`| Status e QR Code da sessão do usuário      |
| POST   | `/session/start` | Inicia/conecta sessão (gera QR se preciso)  |
| POST   | `/session/logout`| Desconecta e apaga a sessão                |
| POST   | `/send`          | Envia `{ userId, to, message }`            |

As sessões ficam em `BAILEYS_DATA_DIR` (uma pasta por `userId`). Ao reiniciar o worker,
as sessões com `creds.json` são restauradas automaticamente.

## Rodar localmente

```bash
cd baileys-worker
npm install
cp .env.example .env      # Windows: copy .env.example .env
npm start
```

No app (`.env`):

```env
BAILEYS_WORKER_URL=http://localhost:3333
BAILEYS_WORKER_SECRET=o-mesmo-segredo-do-worker
```

---

# Deploy na Oracle Cloud Always Free (VM) — recomendado (grátis 24/7)

## 1. Criar a conta e a VM

1. Crie uma conta em <https://cloud.oracle.com> (Always Free).
2. **Compute → Instances → Create Instance**:
   - **Shape**: `VM.Standard.A1.Flex` (ARM Ampere) — 1 OCPU / 6 GB (Always Free), ou
     `VM.Standard.E2.1.Micro` (AMD, 1 GB).
   - **Image**: Canonical Ubuntu 22.04 ou 24.04.
   - **SSH keys**: envie sua chave pública (ou baixe a privada gerada).
   - Anote o **IP público**.
3. Se aparecer "Out of host capacity" no Ampere, tente outra região/zona ou o shape AMD Micro.

## 2. Liberar a porta

**a) Na Oracle (VCN → Security List / NSG):** adicione uma regra de **Ingress**:
- Source `0.0.0.0/0`, IP Protocol `TCP`, Destination Port Range `3333`
- (se usar HTTPS via Caddy: libere também `80` e `443`)

**b) No firewall da VM (imagens Ubuntu da Oracle bloqueiam por padrão):**

```bash
sudo iptables -I INPUT -p tcp --dport 3333 -j ACCEPT
sudo apt-get install -y iptables-persistent
sudo netfilter-persistent save
```

## 3. Conectar via SSH

No Windows (PowerShell) com OpenSSH:

```powershell
ssh -i C:\caminho\chave.key ubuntu@IP_PUBLICO
```

## 4. Instalar Node.js e git

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs git
node -v    # deve ser v22.x
```

## 5. Enviar o worker para a VM

No seu PC (Windows), envie só os arquivos necessários:

```powershell
ssh -i C:\caminho\chave.key ubuntu@IP_PUBLICO "mkdir -p /tmp/baileys-worker"
scp -i C:\caminho\chave.key baileys-worker\package.json baileys-worker\package-lock.json baileys-worker\server.mjs ubuntu@IP_PUBLICO:/tmp/baileys-worker/
scp -r -i C:\caminho\chave.key baileys-worker\deploy ubuntu@IP_PUBLICO:/tmp/baileys-worker/
```

Na VM:

```bash
sudo useradd --system --home /opt/secret-friend/baileys-worker --shell /usr/sbin/nologin baileys
sudo mkdir -p /opt/secret-friend/baileys-worker
sudo mv /tmp/baileys-worker/* /opt/secret-friend/baileys-worker/
sudo chown -R baileys:baileys /opt/secret-friend/baileys-worker
cd /opt/secret-friend/baileys-worker
sudo -u baileys npm ci --omit=dev
```

> Alternativa: se o repositório for acessível, `git clone` dentro de `/opt` e ajuste o dono.

## 6. Configurar variáveis de ambiente

Gere um segredo forte:

```bash
openssl rand -hex 32
```

Crie o arquivo de ambiente:

```bash
sudo mkdir -p /etc/secret-friend
sudo tee /etc/secret-friend/baileys.env >/dev/null <<'EOF'
PORT=3333
BAILEYS_WORKER_SECRET=COLE_O_SEGREDO_AQUI
BAILEYS_DATA_DIR=/opt/secret-friend/baileys-worker/data
LOG_LEVEL=info
EOF
sudo chmod 600 /etc/secret-friend/baileys.env
```

## 7. Serviço systemd (inicia sozinho e reinicia se cair)

Copie o arquivo `deploy/secret-friend-baileys.service` para a VM e instale:

```bash
sudo cp /opt/secret-friend/baileys-worker/deploy/secret-friend-baileys.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now secret-friend-baileys
sudo systemctl status secret-friend-baileys
sudo journalctl -u secret-friend-baileys -f
```

Teste na VM:

```bash
curl http://localhost:3333/health
curl -H "Authorization: Bearer COLE_O_SEGREDO_AQUI" \
  "http://localhost:3333/status?userId=teste"
```

De fora (seu PC): `curl http://IP_PUBLICO:3333/health`

## 8. Configurar o app

No app (local `.env` **e** na Vercel → Settings → Environment Variables):

```env
BAILEYS_WORKER_URL=http://IP_PUBLICO:3333
BAILEYS_WORKER_SECRET=COLE_O_SEGREDO_AQUI
APP_URL=https://seu-app.vercel.app
```

Depois, no painel → **Envio** → selecione **Baileys** → **Gerar/conectar QR** → escaneie.

## 9. (Opcional, recomendado) HTTPS com Caddy + domínio

Assim o segredo e os dados não trafegam em HTTP puro.

1. Aponte um subdomínio (ex.: `baileys.seudominio.com`) para o IP da VM.
2. Libere `80` e `443` (Security List + iptables).
3. Instale o Caddy:

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

4. Edite `/etc/caddy/Caddyfile` (veja `deploy/Caddyfile`):

```
baileys.seudominio.com {
    reverse_proxy 127.0.0.1:3333
}
```

5. `sudo systemctl restart caddy`

6. No app, use `BAILEYS_WORKER_URL=https://baileys.seudominio.com`.

---

## Alternativa: Docker

Se preferir container:

```bash
cd baileys-worker
export BAILEYS_WORKER_SECRET=$(openssl rand -hex 32)
docker compose up -d --build
docker compose logs -f
```

A sessão fica no volume `./data`.

## Atualizar o worker

```bash
# envia o novo server.mjs (scp) e depois:
cd /opt/secret-friend/baileys-worker
sudo -u baileys npm ci --omit=dev
sudo systemctl restart secret-friend-baileys
```

## Backup

As sessões ficam em `BAILEYS_DATA_DIR`. Faça backup dessa pasta para não precisar
escanear o QR de novo em caso de troca de servidor.
