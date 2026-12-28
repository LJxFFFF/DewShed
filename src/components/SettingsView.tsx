import React from "react";
import {
  Copy,
  ExternalLink,
  FolderOpen,
  FolderSearch,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react";
import type { AppSettings, GameEnvironment, ModScanResult } from "../types/mod";
import { ShedIcon, StardropIcon } from "./PixelIcons";

interface SettingsViewProps {
  env: GameEnvironment | null;
  settings: AppSettings;
  scan: ModScanResult;
  appVersion: string;
  onPickGamePath: () => void;
  onSelectCandidate: (path: string) => void;
  onRefreshEnv: () => void;
  onToggleTheme: () => void;
  onOpenFolder: (path: string) => void;
  onOpenExternalUrl: (url: string) => void;
  onDiagnosticsCopied: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  env,
  settings,
  scan,
  appVersion,
  onPickGamePath,
  onSelectCandidate,
  onRefreshEnv,
  onToggleTheme,
  onOpenFolder,
  onOpenExternalUrl,
  onDiagnosticsCopied,
}) => {
  const platformName =
    env?.platform === "macos"
      ? "macOS (Apple Silicon / Intel)"
      : env?.platform === "linux"
        ? "Linux / Steam Deck"
        : "Windows";

  const openFolderLabel =
    env?.platform === "macos" ? "在访达中查看" : "打开所在文件夹";

  const handleCopyDiagnostics = async () => {
    // Strictly privacy-safe summary: no local file paths, usernames, or save names
    const summary = [
      `DewShed: v${appVersion}`,
      `Platform: ${platformName}`,
      `SMAPI: ${env?.smapiInstalled ? (env.smapiVersion ? `v${env.smapiVersion}` : "Installed") : "Not installed"}`,
      `Active Mods: ${scan.enabledCount} enabled / ${scan.totalCount} total (${scan.issueCount} issues)`,
      `Profiles: ${settings.profiles.length}`,
      `Theme: ${settings.theme}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(summary);
      onDiagnosticsCopied();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      {/* Game Installation & SMAPI Card */}
      <div className="wood-panel space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ShedIcon size={30} />
            <div>
              <h2 className="text-base font-extrabold">游戏目录与 SMAPI 环境</h2>
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                当前运行平台: <span className="pixel-mono font-bold">{platformName}</span>
                {" · "}点击「更换目录」可重选位置，「{openFolderLabel}」可在系统窗口中浏览文件
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefreshEnv}
            className="pixel-btn pixel-btn-wood px-3 py-1.5 text-xs"
            title="重新自动扫描本机 Steam / GOG / Xbox 游戏目录与 SMAPI 状态"
          >
            <RefreshCw size={13} />
            <span>重新自动扫描</span>
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          <PathRow
            label="星露谷游戏安装目录"
            hint="存放游戏本体（Stardew Valley）与 SMAPI 底座的位置"
            path={env?.gamePath || "尚未自动检测到，请点击右侧「更换目录」手动定位"}
            primaryAction={{
              label: env?.gamePath ? "更换目录" : "手动选择目录",
              icon: <FolderSearch size={13} />,
              onClick: onPickGamePath,
            }}
            secondaryAction={
              env?.gamePath
                ? {
                    label: openFolderLabel,
                    icon: <FolderOpen size={13} />,
                    onClick: () => onOpenFolder(env.gamePath!),
                  }
                : undefined
            }
          />

          <PathRow
            label="SMAPI Mod 底座状态"
            hint="绝大多数星露谷 Mod 都需要它才能加载运行"
            path={
              env?.smapiInstalled
                ? `✅ 已就绪 · SMAPI ${env.smapiVersion ? `v${env.smapiVersion}` : ""} (${env.smapiExecutable})`
                : "⚠️ 尚未检测到 SMAPI，请先前往官网下载并运行安装脚本"
            }
            primaryAction={
              !env?.smapiInstalled
                ? {
                    label: "前往 SMAPI 官网",
                    icon: <ExternalLink size={13} />,
                    onClick: () => onOpenExternalUrl("https://smapi.io/"),
                  }
                : undefined
            }
          />

          <PathRow
            label="当前方案 Mods 目录"
            hint="你拖拽或添加的 Mod 都会自动整理到这个文件夹里"
            path={env?.modsPath || "配置游戏目录后自动就绪"}
            secondaryAction={
              env?.modsPath
                ? {
                    label: openFolderLabel,
                    icon: <FolderOpen size={13} />,
                    onClick: () => onOpenFolder(env.modsPath!),
                  }
                : undefined
            }
          />

          <PathRow
            label="星露谷默认存档目录"
            hint="系统存放你各个农场存档（Saves）的位置"
            path={env?.savesPath || "未找到默认存档路径"}
            secondaryAction={
              env?.savesPath
                ? {
                    label: openFolderLabel,
                    icon: <FolderOpen size={13} />,
                    onClick: () => onOpenFolder(env.savesPath!),
                  }
                : undefined
            }
          />
        </div>

        {/* Auto-detected candidates */}
        {env && env.detectedCandidates.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="text-xs font-bold" style={{ color: "var(--ink-secondary)" }}>
              自动发现的星露谷安装位置（点击可快速切换）：
            </div>
            <div className="flex flex-wrap gap-2">
              {env.detectedCandidates.map((cand) => (
                <button
                  key={cand}
                  type="button"
                  onClick={() => onSelectCandidate(cand)}
                  className="pixel-mono cursor-pointer rounded-md px-2.5 py-1.5 text-[11px] font-bold"
                  style={{
                    backgroundColor:
                      cand === env.gamePath
                        ? "rgba(88, 166, 56, 0.2)"
                        : "var(--parchment-soft)",
                    border: `2px solid ${
                      cand === env.gamePath ? "var(--grass-green)" : "var(--wood-border)"
                    }`,
                    color: "var(--ink-primary)",
                  }}
                >
                  {cand === env.gamePath ? "✓ " : ""}
                  {cand}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Useful Stardew Modding Links */}
      <div className="wood-panel space-y-3 p-5">
        <div className="flex items-center gap-2">
          <StardropIcon size={22} />
          <h3 className="text-base font-extrabold">新手必装常用站点与推荐前置</h3>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
          大多数星露谷 Mod 都需要先装好 <strong>SMAPI</strong>、<strong>Content Patcher</strong> 和{" "}
          <strong>Generic Mod Config Menu</strong>。把下载到的压缩包直接拖进 DewShed 窗口即可一键整理安装！
        </p>
        <div className="flex flex-wrap gap-2.5">
          {[
            { label: "SMAPI 官网下载", url: "https://smapi.io/" },
            { label: "Nexus Mods 星露谷专区", url: "https://www.nexusmods.com/stardewvalley" },
            { label: "Content Patcher", url: "https://www.nexusmods.com/stardewvalley/mods/1915" },
            { label: "Generic Mod Config Menu", url: "https://www.nexusmods.com/stardewvalley/mods/5098" },
            { label: "SMAPI 兼容性查询表", url: "https://smapi.io/mods" },
          ].map((link) => (
            <button
              key={link.url}
              type="button"
              onClick={() => onOpenExternalUrl(link.url)}
              className="pixel-btn pixel-btn-wood px-3 py-1.5 text-xs"
            >
              <ExternalLink size={13} />
              <span>{link.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Appearance */}
      <div className="wood-panel flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h3 className="text-base font-extrabold">界面主题风格</h3>
          <p className="mt-0.5 text-xs" style={{ color: "var(--ink-secondary)" }}>
            切换温暖明亮的「晴日牧场」或护眼舒适的「萤火夏夜」木屋主题
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="pixel-btn pixel-btn-gold px-4 py-2 text-xs"
        >
          {settings.theme === "day" ? <Moon size={14} /> : <Sun size={14} />}
          <span>
            当前：{settings.theme === "day" ? "晴日牧场" : "萤火夏夜"}（点击切换）
          </span>
        </button>
      </div>

      {/* About DewShed & Privacy-Safe Diagnostics */}
      <div className="wood-panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md"
            style={{
              backgroundColor: "#34568A",
              border: "2.5px solid var(--wood-highlight)",
            }}
          >
            <ShedIcon size={30} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-extrabold">关于 DewShed · 星露木屋</h3>
              <span
                className="pixel-mono rounded px-2 py-0.5 text-[11px] font-extrabold"
                style={{
                  backgroundColor: "var(--parchment-soft)",
                  border: "1px solid var(--wood-border)",
                  color: "var(--ink-primary)",
                }}
              >
                v{appVersion}
              </span>
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                style={{
                  backgroundColor: "rgba(88, 166, 56, 0.16)",
                  color: "var(--grass-green)",
                }}
              >
                MIT 开源
              </span>
            </div>
            <p className="mt-0.5 text-xs" style={{ color: "var(--ink-muted)" }}>
              遇到问题排查或反馈 Bug 时，可复制下方脱敏环境信息（不含本地路径与隐私）
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyDiagnostics}
            className="pixel-btn pixel-btn-wood px-3 py-1.5 text-xs"
          >
            <Copy size={13} />
            <span>复制诊断信息</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onOpenExternalUrl("https://github.com/LJxFFFF/DewShed/releases")
            }
            className="pixel-btn pixel-btn-wood px-3 py-1.5 text-xs"
          >
            <ExternalLink size={13} />
            <span>检查软件新版</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenExternalUrl("https://github.com/LJxFFFF/DewShed")}
            className="pixel-btn pixel-btn-wood px-3 py-1.5 text-xs"
          >
            <ExternalLink size={13} />
            <span>GitHub</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface RowAction {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}

const PathRow: React.FC<{
  label: string;
  hint: string;
  path: string;
  primaryAction?: RowAction;
  secondaryAction?: RowAction;
}> = ({ label, hint, path, primaryAction, secondaryAction }) => (
  <div className="wood-panel-soft flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5">
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-extrabold" style={{ color: "var(--ink-primary)" }}>
          {label}
        </span>
        <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
          {hint}
        </span>
      </div>
      <div
        className="pixel-mono mt-1 truncate text-xs font-semibold"
        style={{ color: "var(--ink-secondary)" }}
        title={path}
      >
        {path}
      </div>
    </div>
    <div className="flex shrink-0 items-center gap-2">
      {primaryAction && (
        <button
          type="button"
          onClick={primaryAction.onClick}
          className="pixel-btn pixel-btn-green px-2.5 py-1.5 text-[11px]"
        >
          {primaryAction.icon}
          <span>{primaryAction.label}</span>
        </button>
      )}
      {secondaryAction && (
        <button
          type="button"
          onClick={secondaryAction.onClick}
          className="pixel-btn pixel-btn-wood px-2.5 py-1.5 text-[11px]"
          title="在系统文件夹窗口中浏览此位置"
        >
          {secondaryAction.icon}
          <span>{secondaryAction.label}</span>
        </button>
      )}
    </div>
  </div>
);
