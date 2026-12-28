import React from "react";
import {
  BookOpen,
  FileWarning,
  FolderArchive,
  Layers,
  Moon,
  Package,
  Settings,
  Sun,
} from "lucide-react";
import type { NavTab } from "../types/mod";
import { JunimoIcon, ShedIcon } from "./PixelIcons";

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  modCount: number;
  issueCount: number;
  logErrorCount: number;
  saveRiskCount: number;
  theme: "day" | "night";
  onToggleTheme: () => void;
  platform: string;
  appVersion: string;
}

const NAV_ITEMS: { id: NavTab; label: string; hint: string; icon: React.ReactNode }[] = [
  { id: "mods", label: "我的 Mod 库", hint: "拖入即装 · 开关管理", icon: <Package size={18} /> },
  { id: "profiles", label: "玩法方案", hint: "多套 Mod 隔离切换", icon: <Layers size={18} /> },
  { id: "backups", label: "存档管理", hint: "存档体检 · Mod 预警 · 备份", icon: <FolderArchive size={18} /> },
  { id: "logs", label: "日志诊断", hint: "闪退红字排错与清理", icon: <FileWarning size={18} /> },
  { id: "settings", label: "环境与设置", hint: "目录、底座与常用站点", icon: <Settings size={18} /> },
  { id: "guide", label: "使用说明", hint: "小白图文上手手册", icon: <BookOpen size={18} /> },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  modCount,
  issueCount,
  logErrorCount,
  saveRiskCount,
  theme,
  onToggleTheme,
  platform,
  appVersion,
}) => {
  const platformLabel =
    platform === "macos" ? "macOS" : platform === "linux" ? "Linux" : "Windows";

  return (
    <aside
      className="flex h-full w-60 shrink-0 flex-col justify-between select-none"
      style={{
        backgroundColor: "var(--wood-sidebar)",
        borderRight: "4px solid var(--wood-border-dark)",
        boxShadow: "inset -3px 0 0 rgba(255,205,130,0.12)",
      }}
    >
      {/* Top Mascot Header */}
      <div>
        <div
          className="flex items-center gap-3 px-4 py-5"
          style={{
            backgroundColor: "var(--wood-sidebar-dark)",
            borderBottom: "3px solid var(--wood-border-dark)",
          }}
        >
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md"
            style={{
              backgroundColor: "#34568A",
              border: "3px solid var(--wood-highlight)",
              boxShadow: "0 3px 0 #2b1307",
            }}
          >
            <ShedIcon size={36} />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-extrabold tracking-wide text-[#FFF4DC]">
              DewShed
            </h1>
            <p className="text-xs font-medium text-[#E5B87B]">
              星露木屋 · Mod 工坊
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex flex-col gap-1.5 p-3">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className="flex w-full cursor-pointer items-center justify-between rounded-md px-3 py-2.5 text-left transition-all"
                style={
                  isActive
                    ? {
                        backgroundColor: "var(--parchment)",
                        color: "var(--ink-primary)",
                        border: "2px solid var(--wood-highlight)",
                        boxShadow: "0 3px 0 var(--wood-sidebar-dark)",
                      }
                    : {
                        backgroundColor: "transparent",
                        color: "#F6DFC0",
                        border: "2px solid transparent",
                      }
                }
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="shrink-0" style={{ opacity: isActive ? 1 : 0.88 }}>
                    {item.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-extrabold leading-tight">
                      {item.label}
                    </span>
                    <span
                      className="block truncate text-[10px] font-medium mt-0.5"
                      style={{
                        color: isActive ? "var(--ink-muted)" : "rgba(246,223,192,0.68)",
                      }}
                    >
                      {item.hint}
                    </span>
                  </span>
                </span>

                {item.id === "mods" && (
                  <span className="flex shrink-0 items-center gap-1">
                    {issueCount > 0 && (
                      <span
                        className="pixel-mono rounded bg-[#D94B43] px-1.5 py-0.5 text-[11px] font-bold text-white"
                        title={`${issueCount} 个 Mod 有待处理异常`}
                      >
                        {issueCount}
                      </span>
                    )}
                    <span
                      className="pixel-mono rounded px-1.5 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: isActive
                          ? "var(--parchment-soft)"
                          : "rgba(255,255,255,0.12)",
                        color: isActive ? "var(--ink-secondary)" : "#FFE5BD",
                      }}
                    >
                      {modCount}
                    </span>
                  </span>
                )}

                {item.id === "backups" && saveRiskCount > 0 && (
                  <span
                    className="pixel-mono shrink-0 rounded bg-[#D94B43] px-1.5 py-0.5 text-[11px] font-bold text-white"
                    title={`有 ${saveRiskCount} 个存档与当前 Mod 方案存在兼容预警`}
                  >
                    !{saveRiskCount}
                  </span>
                )}

                {item.id === "logs" && logErrorCount > 0 && (
                  <span className="pixel-mono shrink-0 rounded bg-[#D94B43] px-1.5 py-0.5 text-[11px] font-bold text-white">
                    {logErrorCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Theme Toggle & Cute Beginner Tip */}
      <div className="p-3 space-y-2.5">
        <div
          className="rounded-md p-3 text-xs leading-relaxed"
          style={{
            backgroundColor: "rgba(0, 0, 0, 0.22)",
            border: "2px solid rgba(227, 167, 91, 0.28)",
            color: "#F4DEC0",
          }}
        >
          <div className="mb-1 flex items-center gap-1.5 font-bold text-[#FFD580]">
            <JunimoIcon size={16} color="gold" />
            <span>小白零门槛提示</span>
          </div>
          <p className="opacity-90">
            下载好的 <span className="pixel-mono font-bold">.zip / .7z</span>{" "}
            不用解压，直接拖进窗口就能自动装好，玩的时候点右上角绿色启动按钮即可！
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-bold transition-colors"
            style={{
              backgroundColor: "var(--wood-sidebar-light)",
              color: "#FFF3DC",
              border: "2px solid var(--wood-sidebar-dark)",
            }}
            title="切换日间/夜间暖木主题"
          >
            {theme === "day" ? <Moon size={14} /> : <Sun size={14} />}
            <span>{theme === "day" ? "萤火夏夜" : "晴日牧场"}</span>
          </button>
          <span
            className="pixel-mono rounded-md px-2 py-2 text-[10px] font-bold"
            style={{
              backgroundColor: "var(--wood-sidebar-dark)",
              color: "#E8BC7C",
            }}
            title={`DewShed v${appVersion} (${platformLabel})`}
          >
            v{appVersion} · {platformLabel === "Windows" ? "Win" : platformLabel}
          </span>
        </div>
      </div>
    </aside>
  );
};
