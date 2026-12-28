import React from "react";
import {
  ArrowUpCircle,
  Check,
  ExternalLink,
  FolderOpen,
  Settings2,
  Tag,
  Trash2,
  Wrench,
} from "lucide-react";
import type { ModInfo, ModUpdateInfo, ModUserMeta } from "../types/mod";
import { SlimeWarningIcon } from "./PixelIcons";

interface ModCardProps {
  mod: ModInfo;
  meta?: ModUserMeta;
  updateInfo?: ModUpdateInfo;
  busy: boolean;
  batchMode: boolean;
  selected: boolean;
  onToggleSelect: (mod: ModInfo) => void;
  onToggle: (mod: ModInfo) => void;
  onEditMeta: (mod: ModInfo) => void;
  onTagClick: (tag: string) => void;
  onOpenConfig: (mod: ModInfo) => void;
  onOpenFolder: (path: string) => void;
  onDeleteRequest: (mod: ModInfo) => void;
  onEnableDependency: (uniqueId: string) => void;
  onOpenUpdateUrl: (url: string) => void;
}

const TYPE_META: Record<
  ModInfo["modType"],
  { label: string; bg: string; color: string; tip: string }
> = {
  framework: {
    label: "🧩 基础底座",
    bg: "rgba(132, 84, 199, 0.18)",
    color: "var(--stardrop-purple)",
    tip: "核心前置框架，其他 Mod 会依赖它运行，建议保持开启",
  },
  csharp: {
    label: "⚡ 玩法功能",
    bg: "rgba(75, 142, 199, 0.18)",
    color: "var(--sky-blue)",
    tip: "提供新玩法、工具或界面增强的功能型 Mod",
  },
  content_pack: {
    label: "🎨 美化/内容包",
    bg: "rgba(88, 166, 56, 0.18)",
    color: "var(--grass-green)",
    tip: "画风美化、新剧情、新服饰或地图扩展内容包",
  },
  unknown: {
    label: "Mod",
    bg: "rgba(154, 110, 74, 0.18)",
    color: "var(--ink-secondary)",
    tip: "星露谷 Mod",
  },
};

export const ModCard: React.FC<ModCardProps> = ({
  mod,
  meta,
  updateInfo,
  busy,
  batchMode,
  selected,
  onToggleSelect,
  onToggle,
  onEditMeta,
  onTagClick,
  onOpenConfig,
  onOpenFolder,
  onDeleteRequest,
  onEnableDependency,
  onOpenUpdateUrl,
}) => {
  const typeMeta = TYPE_META[mod.modType] || TYPE_META.unknown;
  const hasErrors = mod.issues.some((i) => i.severity === "error");
  const aliasZh = meta?.aliasZh?.trim() || "";
  const tags = meta?.tags ?? [];

  return (
    <div
      className="wood-panel relative flex flex-col gap-2.5 p-4 transition-all"
      style={{
        opacity: mod.enabled ? 1 : 0.72,
        borderColor:
          batchMode && selected
            ? "var(--grass-green)"
            : hasErrors
              ? "var(--berry-red)"
              : updateInfo?.hasUpdate
                ? "var(--honey-gold)"
                : "var(--wood-border)",
        boxShadow:
          batchMode && selected
            ? "0 0 0 2px rgba(88, 166, 56, 0.3), 0 4px 0 var(--wood-border-dark)"
            : undefined,
      }}
    >
      {/* Top Row: Optional Checkbox, Title / Chinese Alias, Badges, Toggle */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          {batchMode && (
            <button
              type="button"
              onClick={() => onToggleSelect(mod)}
              aria-label={selected ? "取消选中此 Mod" : "选中此 Mod"}
              className="mt-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-sm transition-colors"
              style={{
                backgroundColor: selected
                  ? "var(--grass-green)"
                  : "var(--parchment-soft)",
                border: `2px solid ${
                  selected ? "var(--grass-green-dark)" : "var(--wood-border)"
                }`,
                color: "#fff",
              }}
            >
              {selected && <Check size={13} strokeWidth={3} />}
            </button>
          )}

          <div
            className={`min-w-0 flex-1 ${batchMode ? "cursor-pointer" : ""}`}
            onClick={batchMode ? () => onToggleSelect(mod) : undefined}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <h3
                className="truncate text-base font-extrabold"
                style={{ color: "var(--ink-primary)" }}
                title={aliasZh ? `${aliasZh} (${mod.name})` : mod.name}
              >
                {aliasZh || mod.name}
              </h3>

              {aliasZh && (
                <span
                  className="truncate text-xs font-semibold"
                  style={{ color: "var(--ink-muted)" }}
                >
                  ({mod.name})
                </span>
              )}

              <span
                className="pixel-mono rounded px-1.5 py-0.5 text-xs font-bold"
                style={{
                  backgroundColor: "var(--parchment-soft)",
                  border: "1px solid var(--wood-border)",
                  color: "var(--ink-secondary)",
                }}
              >
                v{mod.version}
              </span>

              <span
                className="rounded px-2 py-0.5 text-[11px] font-bold"
                style={{ backgroundColor: typeMeta.bg, color: typeMeta.color }}
                title={typeMeta.tip}
              >
                {typeMeta.label}
              </span>

              {mod.groupName && (
                <span
                  className="rounded px-2 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: "var(--parchment-soft)",
                    color: "var(--ink-secondary)",
                  }}
                >
                  合集: {mod.groupName}
                </span>
              )}

              {!mod.enabled && (
                <span
                  className="rounded px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: "rgba(120, 100, 80, 0.2)",
                    color: "var(--ink-muted)",
                  }}
                >
                  已停用
                </span>
              )}

              {updateInfo?.hasUpdate && updateInfo.latestVersion && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (updateInfo.updateUrl) onOpenUpdateUrl(updateInfo.updateUrl);
                  }}
                  className="flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold transition-transform hover:scale-105"
                  style={{
                    backgroundColor: "var(--honey-gold)",
                    color: "#3d1f0a",
                    border: "1px solid var(--honey-gold-dark)",
                  }}
                  title="点击前往下载页面获取最新版"
                >
                  <ArrowUpCircle size={12} />
                  <span>新版 v{updateInfo.latestVersion}</span>
                </button>
              )}
            </div>

            <div
              className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs"
              style={{ color: "var(--ink-muted)" }}
            >
              <span>作者: {mod.author}</span>
              <span className="pixel-mono opacity-85">{mod.uniqueId}</span>
            </div>

            {tags.length > 0 && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTagClick(tag);
                    }}
                    className="cursor-pointer rounded px-2 py-0.5 text-[11px] font-bold transition-opacity hover:opacity-85"
                    style={{
                      backgroundColor: "rgba(230, 162, 53, 0.22)",
                      color: "var(--ink-primary)",
                      border: "1px solid rgba(196, 134, 34, 0.45)",
                    }}
                    title={`按标签「#${tag}」筛选`}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Pixel Toggle Switch */}
        <button
          type="button"
          role="switch"
          aria-checked={mod.enabled}
          disabled={busy}
          onClick={() => onToggle(mod)}
          className="relative flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-md p-0.5 transition-colors disabled:opacity-50"
          style={{
            backgroundColor: mod.enabled
              ? "var(--grass-green)"
              : "var(--parchment-soft)",
            border: `2px solid ${
              mod.enabled ? "var(--grass-green-dark)" : "var(--wood-border)"
            }`,
            boxShadow: "inset 0 2px 3px rgba(0,0,0,0.2)",
          }}
          title={mod.enabled ? "已开启 · 点击临时停用此 Mod" : "已停用 · 点击重新开启此 Mod"}
        >
          <span
            className="block h-5 w-5 rounded-sm transition-transform"
            style={{
              backgroundColor: "#FFFDF6",
              border: "2px solid var(--wood-border-dark)",
              transform: mod.enabled ? "translateX(24px)" : "translateX(0px)",
            }}
          />
        </button>
      </div>

      {/* Description */}
      {mod.description && (
        <p
          className="line-clamp-2 text-xs leading-relaxed"
          style={{ color: "var(--ink-secondary)" }}
        >
          {mod.description}
        </p>
      )}

      {/* Health / Dependency Warnings with 1-click Novice Helpers */}
      {mod.issues.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-0.5">
          {mod.issues.map((issue, idx) => (
            <div
              key={`${issue.code}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor:
                  issue.severity === "error"
                    ? "rgba(217, 75, 67, 0.14)"
                    : "rgba(230, 162, 53, 0.16)",
                border: `1.5px solid ${
                  issue.severity === "error"
                    ? "var(--berry-red)"
                    : "var(--honey-gold)"
                }`,
                color:
                  issue.severity === "error"
                    ? "var(--berry-red)"
                    : "var(--ink-primary)",
              }}
            >
              <span className="flex items-center gap-1.5">
                <SlimeWarningIcon size={16} />
                <span>{issue.message}</span>
              </span>

              {issue.code === "disabled_dependency" && issue.relatedUniqueId && (
                <button
                  type="button"
                  onClick={() => onEnableDependency(issue.relatedUniqueId!)}
                  className="pixel-btn pixel-btn-green px-2 py-0.5 text-[11px]"
                >
                  <Wrench size={11} />
                  <span>一键启用前置</span>
                </button>
              )}

              {(issue.code === "missing_dependency" ||
                issue.code === "missing_framework") &&
                issue.relatedUniqueId && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenUpdateUrl(
                        `https://smapi.io/mods#${encodeURIComponent(
                          issue.relatedUniqueId!,
                        )}`,
                      )
                    }
                    className="pixel-btn pixel-btn-gold px-2 py-0.5 text-[11px]"
                    title="打开 SMAPI 官方目录查找此缺失前置 Mod 的下载链接"
                  >
                    <ExternalLink size={11} />
                    <span>查找下载前置</span>
                  </button>
                )}
            </div>
          ))}
        </div>
      )}

      {/* Footer Actions */}
      <div
        className="mt-0.5 flex items-center justify-between gap-2 border-t pt-2.5"
        style={{ borderColor: "rgba(122, 65, 31, 0.2)" }}
      >
        <span
          className="pixel-mono truncate text-[11px]"
          style={{ color: "var(--ink-muted)" }}
          title={mod.relativePath}
        >
          📁 {mod.relativePath}
        </span>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEditMeta(mod)}
            className="pixel-btn pixel-btn-wood px-2.5 py-1 text-xs"
            title="给这个 Mod 写中文备注名或添加自定义分类标签"
          >
            <Tag size={12} />
            <span>{aliasZh || tags.length > 0 ? "改备注" : "备注/标签"}</span>
          </button>
          {mod.hasConfig && mod.configPath && (
            <button
              type="button"
              onClick={() => onOpenConfig(mod)}
              className="pixel-btn pixel-btn-wood px-2.5 py-1 text-xs"
              title="用开关和输入框可视化调整此 Mod 的参数"
            >
              <Settings2 size={13} />
              <span>调参数</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenFolder(mod.folderPath)}
            className="pixel-btn pixel-btn-wood px-2.5 py-1 text-xs"
            title="在系统文件夹窗口中查看此 Mod 的文件"
          >
            <FolderOpen size={13} />
            <span>文件夹</span>
          </button>
          <button
            type="button"
            onClick={() => onDeleteRequest(mod)}
            className="pixel-btn pixel-btn-wood px-2 py-1 text-xs hover:!text-[#D94B43]"
            title="彻底删除此 Mod"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};
