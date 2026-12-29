/**
 * SettingTab.ts
 *
 * Configurações do plugin MCP Justiça50: servidor local e conexão com o Claude.
 */

import { App, PluginSettingTab, Setting, Notice } from "obsidian";
import McpBridgePlugin from "../src/main";
import {
  claudeCodeCommand,
  connectClaudeCode,
  connectDesktop,
  desktopEntry,
} from "./ClaudeConfig";

export class MpcBridgeSettingTab extends PluginSettingTab {
  plugin: McpBridgePlugin;

  constructor(app: App, plugin: McpBridgePlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  private syncTimer: number | null = null;

  /** Depois que a digitação para: reinicia o servidor e reaplica a configuração. */
  private scheduleSync() {
    if (this.syncTimer !== null) window.clearTimeout(this.syncTimer);
    this.syncTimer = window.setTimeout(async () => {
      this.syncTimer = null;
      await this.plugin.restartServer();
      this.plugin.syncClaudeDesktop(false);
    }, 1000);
  }

  hide(): void {
    this.plugin.onStateChange = null;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    // ── Header ────────────────────────────────────────────────────────────────
    containerEl.createEl("h1", { text: "MCP Justiça50" });
    containerEl.createEl("p", {
      text: "Conecta o Claude ao seu vault do Obsidian.",
      cls: "setting-item-description",
    });

    const state = new Setting(containerEl).setName("Estado da conexão");
    const refreshStatus = () => {
      const st = this.plugin.connectionState();
      const icon = { off: "🔴", unconfigured: "⚪", outdated: "🟠", waiting: "🟡", connected: "🟢" }[st.level];
      state.setDesc(`${icon} ${st.text}`);
    };
    this.plugin.onStateChange = refreshStatus;
    refreshStatus();

    // ── Servidor Local ────────────────────────────────────────────────────────
    containerEl.createEl("h2", { text: "🖥️ Servidor MCP Local" });

    new Setting(containerEl)
      .setName("Servidor ativo")
      .setDesc("Expõe o vault como servidor MCP.")
      .addToggle(toggle =>
        toggle
          .setValue(this.plugin.settings.serverEnabled)
          .onChange(async v => {
            this.plugin.settings.serverEnabled = v;
            await this.plugin.saveSettings();
            await this.plugin.restartServer();
          })
      );

    new Setting(containerEl)
      .setName("Porta")
      .setDesc("Porta HTTP do servidor MCP local. Padrão: 27125.")
      .addText(text =>
        text
          .setPlaceholder("27125")
          .setValue(String(this.plugin.settings.serverPort))
          .onChange(async v => {
            const port = parseInt(v);
            if (port > 1024 && port < 65535) {
              this.plugin.settings.serverPort = port;
              await this.plugin.saveSettings();
              this.scheduleSync();
            }
          })
      );

    new Setting(containerEl)
      .setName("Token de autenticação")
      .setDesc("Token Bearer para proteger o servidor. Deixe vazio para acesso local sem autenticação.")
      .addText(text =>
        text
          .setPlaceholder("Deixe vazio para sem autenticação")
          .setValue(this.plugin.settings.serverAuthToken)
          .onChange(async v => {
            this.plugin.settings.serverAuthToken = v;
            await this.plugin.saveSettings();
            this.scheduleSync();
          })
      );

    new Setting(containerEl)
      .setName("Testar servidor")
      .setDesc("Verifique se o servidor está respondendo.")
      .addButton(btn =>
        btn
          .setButtonText("Testar")
          .setCta()
          .onClick(async () => {
            try {
              const port = this.plugin.settings.serverPort;
              const token = encodeURIComponent(this.plugin.settings.serverAuthToken);
              const resp = await fetch(`http://localhost:${port}/health?token=${token}`);
              if (!resp.ok) throw new Error(String(resp.status));
              const data = await resp.json();
              new Notice(`✅ Servidor OK\nVault: ${data.vault}\nTools: ${data.tools}`, 5000);
            } catch {
              new Notice("❌ Servidor não está respondendo.", 5000);
            }
          })
      );

    // ── Conexão com o Claude ──────────────────────────────────────────────────
    containerEl.createEl("h2", { text: "🔗 Conectar ao Claude" });

    new Setting(containerEl)
      .setName("Claude Desktop e Claude Code")
      .setDesc("Registra este vault nos dois. Depois, reinicie o Claude. O Claude Desktop requer Node/npx.")
      .addButton(btn =>
        btn
          .setButtonText("Conectar automaticamente")
          .setCta()
          .onClick(async () => {
            const { serverPort, serverAuthToken } = this.plugin.settings;
            btn.setDisabled(true);
            const desktop = connectDesktop(serverPort, serverAuthToken);
            const code = await connectClaudeCode(serverPort, serverAuthToken);
            if (!code.ok) {
              await navigator.clipboard.writeText(claudeCodeCommand(serverPort, serverAuthToken));
            }
            new Notice(`${desktop.ok ? "✅" : "❌"} ${desktop.message}\n${code.ok ? "✅" : "❌"} ${code.message}`, 10000);
            btn.setDisabled(false);
            refreshStatus();
          })
      )
      .addExtraButton(btn =>
        btn
          .setIcon("copy")
          .setTooltip("Copiar JSON (modo manual)")
          .onClick(async () => {
            const { serverPort, serverAuthToken } = this.plugin.settings;
            const cfg = { mcpServers: { "obsidian-mcp-justica50": desktopEntry(serverPort, serverAuthToken) } };
            await navigator.clipboard.writeText(JSON.stringify(cfg, null, 2));
            new Notice("JSON copiado.", 3000);
          })
      );

    new Setting(containerEl)
      .setName("Conectar ao abrir o Obsidian")
      .setDesc("Mantém o Claude Desktop apontando para este servidor: ao iniciar o plugin, ou ao mudar porta/token, grava a entrada se estiver ausente ou desatualizada.")
      .addToggle(toggle =>
        toggle
          .setValue(this.plugin.settings.autoConnectClaudeDesktop)
          .onChange(async v => {
            this.plugin.settings.autoConnectClaudeDesktop = v;
            await this.plugin.saveSettings();
            if (v) {
              this.plugin.syncClaudeDesktop(true);
              refreshStatus();
            }
          })
      );

    // ── Debug ─────────────────────────────────────────────────────────────────
    containerEl.createEl("h2", { text: "⚙️ Avançado" });

    new Setting(containerEl)
      .setName("Modo debug")
      .setDesc("Exibe logs detalhados no console do desenvolvedor.")
      .addToggle(toggle =>
        toggle
          .setValue(this.plugin.settings.debugMode)
          .onChange(async v => {
            this.plugin.settings.debugMode = v;
            await this.plugin.saveSettings();
          })
      );
  }
}
