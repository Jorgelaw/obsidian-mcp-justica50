import { Plugin, Notice, TFile, TFolder, normalizePath } from "obsidian";
import { McpServer } from "../server/McpServer";
import { MpcBridgeSettingTab } from "../settings/SettingTab";
import { codeConfigured, connectDesktop, desktopStatus } from "../settings/ClaudeConfig";

export interface ConnectionState {
  level: "off" | "unconfigured" | "outdated" | "waiting" | "connected";
  text: string;
}

export interface McpBridgeSettings {
  serverPort: number;
  serverEnabled: boolean;
  serverAuthToken: string;
  autoConnectClaudeDesktop: boolean;
  allowedOrigins: string;
  debugMode: boolean;
}

const DEFAULT_SETTINGS: McpBridgeSettings = {
  serverPort: 27125,
  serverEnabled: true,
  serverAuthToken: "",
  autoConnectClaudeDesktop: true,
  allowedOrigins: "http://localhost:*,app://obsidian.md",
  debugMode: false,
};

const STATE_ICON: Record<ConnectionState["level"], string> = {
  off: "🔴", unconfigured: "⚪", outdated: "🟠", waiting: "🟡", connected: "🟢",
};
const STATE_SHORT: Record<ConnectionState["level"], string> = {
  off: "parado", unconfigured: "não configurado", outdated: "desatualizado", waiting: "aguardando", connected: "conectado",
};

export default class McpBridgePlugin extends Plugin {
  settings: McpBridgeSettings;
  mcpServer: McpServer;

  async onload() {
    await this.loadSettings();

    this.mcpServer = new McpServer(this);

    // Indicador na barra de status, atualizado a cada mudança e a cada 5 s
    const statusBar = this.addStatusBarItem();
    const paint = () => {
      const st = this.connectionState();
      statusBar.setText(`${STATE_ICON[st.level]} MCP Justiça50: ${STATE_SHORT[st.level]}`);
      statusBar.setAttr("title", st.text);
      this.onStateChange?.();
    };
    this.mcpServer.onChange = paint;
    this.registerInterval(window.setInterval(paint, 5000));

    // Start MCP server if enabled
    if (this.settings.serverEnabled) {
      await this.startServer();
    }
    paint();

    // Mantém o Claude Desktop apontando para este servidor (opt-in)
    this.syncClaudeDesktop(false);

    // Settings tab
    this.addSettingTab(new MpcBridgeSettingTab(this.app, this));

    // Ribbon icon
    const ribbonIcon = this.addRibbonIcon(
      "network",
      "MCP Justiça50",
      () => this.showStatusModal()
    );
    ribbonIcon.addClass("mcp-bridge-ribbon");

    // Commands
    this.addCommand({
      id: "mcp-bridge-status",
      name: "Mostrar status do MCP Justiça50",
      callback: () => this.showStatusModal(),
    });

    this.addCommand({
      id: "mcp-bridge-restart-server",
      name: "Reiniciar servidor MCP",
      callback: async () => {
        await this.restartServer();
        if (this.mcpServer.isRunning()) new Notice("Servidor MCP reiniciado na porta " + this.settings.serverPort);
      },
    });

    this.addCommand({
      id: "mcp-bridge-connect-claude-desktop",
      name: "Conectar ao Claude Desktop (grava a configuração)",
      callback: () => this.syncClaudeDesktop(true, true),
    });

    this.log("MCP Justiça50 carregado.");
  }

  /** Definido pela tela de configurações enquanto ela está aberta. */
  onStateChange: (() => void) | null = null;

  async startServer() {
    try {
      await this.mcpServer.start();
    } catch (e) {
      // o aviso já foi exibido pelo servidor (ex.: porta em uso)
      this.log(`Falha ao iniciar: ${(e as Error).message}`);
    }
  }

  async restartServer() {
    await this.mcpServer.stop();
    if (this.settings.serverEnabled) await this.startServer();
  }

  /** "conectado" só quando há uma sessão do Claude aberta de fato. */
  connectionState(): ConnectionState {
    if (!this.mcpServer?.isRunning()) {
      return { level: "off", text: "Servidor parado." };
    }
    const claude = this.mcpServer.getClients().filter((n) => /claude/i.test(n));
    if (claude.length) {
      return { level: "connected", text: `Claude conectado: ${[...new Set(claude)].join(", ")}.` };
    }
    const { serverPort: port, serverAuthToken: token } = this.settings;
    const desktop = desktopStatus(port, token).state;
    if (desktop === "connected" || codeConfigured(port, token)) {
      return { level: "waiting", text: "Claude configurado. Aguardando ele abrir a conexão (abra ou reinicie o Claude)." };
    }
    if (desktop === "outdated") {
      return { level: "outdated", text: "Configurado com porta ou token antigos. Clique em Conectar automaticamente." };
    }
    return { level: "unconfigured", text: "Servidor ativo, mas o Claude ainda não foi configurado." };
  }

  /**
   * Grava/atualiza a entrada do plugin no claude_desktop_config.json.
   * force=false: só age se "conectar automaticamente" estiver ligado e a
   * configuração estiver ausente/desatualizada.
   */
  syncClaudeDesktop(notifyAlways: boolean, force = false) {
    if (!force && !this.settings.autoConnectClaudeDesktop) return;
    const { serverPort: port, serverAuthToken: token } = this.settings;
    try {
      if (!force && desktopStatus(port, token).state === "connected") return;
      const res = connectDesktop(port, token);
      if (res.changed || notifyAlways || !res.ok) {
        new Notice(`MCP Justiça50: ${res.message}`, res.ok ? 6000 : 10000);
      }
    } catch (e) {
      new Notice(`MCP Justiça50: falha ao configurar o Claude Desktop — ${(e as Error).message}`, 10000);
    }
  }

  async onunload() {
    await this.mcpServer.stop();
    this.log("MCP Justiça50 descarregado.");
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  log(msg: string, ...args: unknown[]) {
    if (this.settings.debugMode) {
      console.log(`[MCP Justiça50] ${msg}`, ...args);
    }
  }

  showStatusModal() {
    new Notice(`MCP Justiça50\n${this.connectionState().text}\nPorta ${this.settings.serverPort}`, 8000);
  }
}
