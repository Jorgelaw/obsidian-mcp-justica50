# MCP Justiça50

Plugin para Obsidian que conecta o **Claude** (Desktop e Code) ao seu vault, por um servidor MCP local.

---

## Instalação

### Via BRAT (recomendado)
1. Instale o plugin **BRAT** (Obsidian42 - BRAT) pela comunidade.
2. **Configurações → BRAT → Add Beta Plugin** → cole: `https://github.com/Jorgelaw/obsidian-mcp-justica50`
3. Ative o **"MCP Justiça50"** em Plugins da comunidade.

### Manual
Baixe `main.js`, `manifest.json` e `styles.css` da release e coloque em `.obsidian/plugins/obsidian-mcp-justica50/`. Em seguida, ative o plugin.

### Desenvolvimento
```bash
git clone https://github.com/Jorgelaw/obsidian-mcp-justica50
cd obsidian-mcp-justica50
npm install
npm run build
```

---

## Conectar ao Claude

Em **Configurações → MCP Justiça50**, clique em **Conectar automaticamente** e reinicie o Claude. O botão grava a entrada `obsidian-mcp-justica50` no `claude_desktop_config.json` (com backup `.bak`, preservando os outros servidores) e no Claude Code (escopo user).

A opção **Conectar ao abrir o Obsidian** (ligada por padrão) mantém a entrada do Claude Desktop em dia.

### Indicador de conexão

Aparece no topo das configurações e na barra de status:

| Estado | Significado |
|--------|-------------|
| 🔴 parado | O servidor local não está no ar |
| ⚪ não configurado | Servidor ativo, Claude ainda sem a entrada |
| 🟠 desatualizado | A entrada usa porta ou token antigos |
| 🟡 aguardando | Claude configurado, mas sem sessão aberta |
| 🟢 conectado | Há uma sessão do Claude aberta agora |

Manualmente, o equivalente para o Claude Desktop é:

```json
{
  "mcpServers": {
    "obsidian-mcp-justica50": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://localhost:27125/sse"]
    }
  }
}
```

---

## Ferramentas (26)

**Notas e vault**

| Tool | Descrição |
|------|-----------|
| `read_note` / `get_vault_file` | Lê o conteúdo de uma nota |
| `write_note` / `create_vault_file` | Cria ou sobrescreve uma nota |
| `append_note` / `append_to_vault_file` | Adiciona texto ao final de uma nota |
| `patch_vault_file` | Insere/substitui relativo a heading, bloco (^id) ou frontmatter |
| `delete_vault_file` | Move um arquivo para a lixeira (ou exclui) |
| `list_files` / `list_vault_files` | Lista arquivos/pastas do vault |
| `get_metadata` | Retorna frontmatter e metadados |
| `open_note` / `show_file_in_obsidian` | Abre uma nota no editor |
| `run_command` / `list_commands` | Executa/lista comandos do Obsidian |

**Busca**

| Tool | Descrição |
|------|-----------|
| `search_vault` / `search_vault_simple` | Busca textual no vault |
| `search_vault_smart` | Busca semântica (via Smart Connections) |

**Nota ativa (editor)**

| Tool | Descrição |
|------|-----------|
| `get_active_file` | Lê a nota aberta no editor |
| `update_active_file` | Sobrescreve a nota ativa |
| `append_to_active_file` | Adiciona ao final da nota ativa |
| `patch_active_file` | Patch na nota ativa (heading/bloco/frontmatter) |
| `delete_active_file` | Move a nota ativa para a lixeira |

**Outras**

| Tool | Descrição |
|------|-----------|
| `get_server_info` | Informações do servidor (vault, tools, porta) |
| `fetch` | Busca o conteúdo de uma URL na web |
| `execute_template` | Executa um template do Templater |

---

## Endpoints HTTP

| Endpoint | Método | Descrição |
|----------|--------|-----------|
| `/health` | GET | Status do servidor |
| `/sse` | GET | Transporte SSE para clientes MCP |
| `/mcp` | POST | JSON-RPC (com `?sessionId=` no transporte SSE) |

---

## Segurança

- O servidor escuta apenas em `127.0.0.1` (loopback) — não exposto à rede
- Token Bearer opcional para autenticação
- Sem token, pedidos vindos de sites (outra origem ou outro Host) são recusados
- Para uso remoto, configure um túnel seguro (ex: Cloudflare Tunnel)

---

## Licença

MIT — Justiça50
