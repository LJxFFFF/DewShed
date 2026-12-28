import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUp,
  Copy,
  Eraser,
  RefreshCw,
  RotateCw,
  Search,
  Trash2,
} from "lucide-react";
import type { AppSettings, LogReport } from "../types/mod";
import { JunimoIcon } from "./PixelIcons";
import { WoodDropdown } from "./WoodDropdown";

interface LogsViewProps {
  report: LogReport | null;
  settings: AppSettings;
  loading: boolean;
  onRefresh: () => void;
  onClearLog: () => Promise<void>;
  onCleanupRotated: () => Promise<void>;
  onUpdateLogSettings: (
    patch: Partial<
      Pick<
        AppSettings,
        "maxLogSizeMb" | "logRotationMode" | "maxRotatedLogs" | "autoManageLogs"
      >
    >,
  ) => Promise<void>;
  onCopied: () => void;
}

type LevelFilter = "ALL" | "ERROR" | "WARN";

const LOG_PAGE_SIZE = 100;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const LogsView: React.FC<LogsViewProps> = ({
  report,
  settings,
  loading,
  onRefresh,
  onClearLog,
  onCleanupRotated,
  onUpdateLogSettings,
  onCopied,
}) => {
  const [levelFilter, setLevelFilter] = useState<LevelFilter>("ALL");
  const [query, setQuery] = useState("");
  const [clearing, setClearing] = useState(false);
  const [cleaningArchives, setCleaningArchives] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [visibleCount, setVisibleCount] = useState(LOG_PAGE_SIZE);

  const listRef = useRef<HTMLDivElement | null>(null);
  const shouldScrollBottomRef = useRef(true);
  const pendingScrollAdjustRef = useRef<{ prevHeight: number; prevTop: number } | null>(null);

  const filtered = useMemo(() => {
    if (!report) return [];
    const q = query.trim().toLowerCase();
    return report.entries.filter((entry) => {
      if (
        levelFilter === "ERROR" &&
        entry.level !== "ERROR" &&
        entry.level !== "ALERT"
      ) {
        return false;
      }
      if (levelFilter === "WARN" && entry.level !== "WARN") {
        return false;
      }
      if (!q) return true;
      return (
        entry.source.toLowerCase().includes(q) ||
        entry.message.toLowerCase().includes(q)
      );
    });
  }, [report, levelFilter, query]);

  // Reset to latest 100 entries and jump scrollbar to bottom whenever log refreshes or filters change
  useEffect(() => {
    pendingScrollAdjustRef.current = null;
    shouldScrollBottomRef.current = true;
    setVisibleCount(LOG_PAGE_SIZE);
  }, [report, levelFilter, query]);

  const visibleEntries = useMemo(() => {
    const start = Math.max(0, filtered.length - visibleCount);
    return filtered.slice(start);
  }, [filtered, visibleCount]);

  const remainingOlderCount = Math.max(0, filtered.length - visibleEntries.length);

  // Keep scrollbar pinned to bottom on open/refresh, or preserve reading position when loading older entries
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (pendingScrollAdjustRef.current) {
      const { prevHeight, prevTop } = pendingScrollAdjustRef.current;
      el.scrollTop = prevTop + (el.scrollHeight - prevHeight);
      pendingScrollAdjustRef.current = null;
    } else if (shouldScrollBottomRef.current) {
      el.scrollTop = el.scrollHeight;
      shouldScrollBottomRef.current = false;
    }
  }, [visibleEntries]);

  const handleLoadOlder = (amount: number) => {
    const el = listRef.current;
    if (el) {
      pendingScrollAdjustRef.current = {
        prevHeight: el.scrollHeight,
        prevTop: el.scrollTop,
      };
    }
    setVisibleCount((prev) => prev + amount);
  };

  const handleJumpToBottom = () => {
    const el = listRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  };

  const handleCopySummary = async () => {
    if (!report) return;
    const issues = report.entries.filter(
      (e) => e.level === "ERROR" || e.level === "ALERT" || e.level === "WARN",
    );
    const text =
      issues.length > 0
        ? issues
            .map((e) => `[${e.timestamp} ${e.level} ${e.source}] ${e.message}`)
            .join("\n")
        : "SMAPI 最新日志中没有发现报错或警告！";
    try {
      await navigator.clipboard.writeText(text);
      onCopied();
    } catch {
      // ignore
    }
  };

  const handleConfirmClear = async () => {
    setConfirmClear(false);
    setClearing(true);
    try {
      await onClearLog();
    } finally {
      setClearing(false);
    }
  };

  const handleCleanupArchives = async () => {
    setCleaningArchives(true);
    try {
      await onCleanupRotated();
    } finally {
      setCleaningArchives(false);
    }
  };

  const sizeBytes = report?.fileSizeBytes ?? 0;
  const maxBytes = (settings.maxLogSizeMb || 5) * 1024 * 1024;
  const usagePercent = Math.min(100, Math.round((sizeBytes / maxBytes) * 100));

  return (
    <div className="space-y-4">
      {/* Header & Quick Actions */}
      <div className="wood-panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-extrabold">SMAPI 日志报错诊断</h2>
          <p className="mt-0.5 text-xs" style={{ color: "var(--ink-secondary)" }}>
            游戏闪退或某个 Mod 没生效时来这里看红字提示，点「复制报错摘要」就能快速求助排错。
          </p>
          <p
            className="pixel-mono mt-1 truncate text-[11px]"
            style={{ color: "var(--ink-muted)" }}
            title={report?.logPath || ""}
          >
            日志路径：{report?.logPath || "等待定位 SMAPI-latest.txt"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopySummary}
            disabled={!report?.exists || report.entries.length === 0}
            className="pixel-btn pixel-btn-wood px-3 py-1.5 text-xs"
          >
            <Copy size={14} />
            <span>复制报错摘要</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            disabled={clearing || !report?.exists || sizeBytes === 0}
            className="pixel-btn pixel-btn-red px-3 py-1.5 text-xs"
            title="一键清空当前 SMAPI-latest.txt 日志内容"
          >
            <Eraser size={14} />
            <span>{clearing ? "清空中..." : "一键清空日志"}</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="pixel-btn pixel-btn-gold px-3 py-1.5 text-xs"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>重新读取</span>
          </button>
        </div>
      </div>

      {/* Auto-Rotation & Size Guard Bar */}
      <div className="wood-panel space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <RotateCw size={16} style={{ color: "var(--wood-highlight)" }} />
            <span className="text-sm font-extrabold">日志体积保护与自动轮转</span>
            <span
              className="pixel-mono rounded px-2 py-0.5 text-[11px] font-bold"
              style={{
                backgroundColor: "var(--parchment-soft)",
                border: "1px solid var(--wood-border)",
                color: usagePercent >= 80 ? "var(--berry-red)" : "var(--ink-secondary)",
              }}
            >
              当前 {formatBytes(sizeBytes)} / 上限 {settings.maxLogSizeMb} MB
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              onUpdateLogSettings({ autoManageLogs: !settings.autoManageLogs })
            }
            className="pixel-btn px-3 py-1 text-xs"
            style={{
              backgroundColor: settings.autoManageLogs
                ? "var(--grass-green)"
                : "var(--parchment-soft)",
              color: settings.autoManageLogs ? "#fff" : "var(--ink-muted)",
              border: `2px solid ${
                settings.autoManageLogs
                  ? "var(--grass-green-dark)"
                  : "var(--wood-border)"
              }`,
            }}
          >
            {settings.autoManageLogs ? "自动管理：已开启" : "自动管理：已关闭"}
          </button>
        </div>

        {/* Size Progress Meter */}
        <div
          className="h-2.5 w-full overflow-hidden rounded-sm"
          style={{
            backgroundColor: "var(--parchment-soft)",
            border: "1.5px solid var(--wood-border)",
          }}
        >
          <div
            className="h-full transition-all"
            style={{
              width: `${Math.max(sizeBytes > 0 ? 3 : 0, usagePercent)}%`,
              backgroundColor:
                usagePercent >= 85
                  ? "var(--berry-red)"
                  : usagePercent >= 60
                    ? "var(--honey-gold)"
                    : "var(--grass-green)",
            }}
          />
        </div>

        {/* Controls Row using Custom WoodDropdowns */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-bold">
              <span style={{ color: "var(--ink-secondary)" }}>大小上限：</span>
              <WoodDropdown
                compact
                minWidthClass="min-w-[125px]"
                value={String(settings.maxLogSizeMb)}
                options={[
                  { value: "2", label: "2 MB（紧凑）" },
                  { value: "5", label: "5 MB（推荐）" },
                  { value: "10", label: "10 MB" },
                  { value: "20", label: "20 MB" },
                ]}
                onChange={(val) =>
                  onUpdateLogSettings({ maxLogSizeMb: Number(val) })
                }
                ariaLabel="选择日志文件大小上限"
              />
            </div>

            <div className="flex items-center gap-2 text-xs font-bold">
              <span style={{ color: "var(--ink-secondary)" }}>超限策略：</span>
              <WoodDropdown
                compact
                minWidthClass="min-w-[215px]"
                value={settings.logRotationMode}
                options={[
                  {
                    value: "rotate",
                    label: "自动轮转归档（保留最近 3 份）",
                    subtitle: "超限时备份旧日志并自动删除更早归档",
                  },
                  {
                    value: "truncate",
                    label: "自动精简（仅保留最新 200 行）",
                    subtitle: "直接裁剪头部旧记录，最省磁盘空间",
                  },
                ]}
                onChange={(val) =>
                  onUpdateLogSettings({
                    logRotationMode: val === "truncate" ? "truncate" : "rotate",
                  })
                }
                ariaLabel="选择日志超限清理策略"
              />
            </div>
          </div>

          {report && report.rotatedCount > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
                已归档 {report.rotatedCount} 份 ({formatBytes(report.rotatedTotalBytes)})
              </span>
              <button
                type="button"
                disabled={cleaningArchives}
                onClick={handleCleanupArchives}
                className="pixel-btn pixel-btn-wood px-2.5 py-1 text-xs"
              >
                <Trash2 size={12} />
                <span>{cleaningArchives ? "清理中..." : "清理旧归档"}</span>
              </button>
            </div>
          )}
        </div>

        {report?.autoActionNote && (
          <div
            className="rounded-md px-3 py-2 text-xs font-bold"
            style={{
              backgroundColor: "rgba(88, 166, 56, 0.14)",
              border: "1.5px solid var(--grass-green)",
              color: "var(--ink-primary)",
            }}
          >
            ✨ {report.autoActionNote}
          </div>
        )}
      </div>

      {/* Log Content */}
      {!report?.exists ? (
        <div className="wood-panel flex flex-col items-center gap-3 py-12 text-center">
          <JunimoIcon size={48} color="blue" />
          <h3 className="text-base font-extrabold">尚未找到 SMAPI-latest.txt 日志文件</h3>
          <p
            className="max-w-md text-xs leading-relaxed"
            style={{ color: "var(--ink-secondary)" }}
          >
            点右上角绿色「启动星露谷」运行一次游戏后，日志就会自动生成。平时如果 Mod 报错导致日志暴涨，这里会自动帮你轮转清理。
          </p>
        </div>
      ) : (
        <>
          <div className="wood-panel flex flex-wrap items-center justify-between gap-3 p-3">
            <div
              className="flex min-w-[200px] flex-1 items-center gap-2 rounded-md px-3 py-1.5"
              style={{
                backgroundColor: "var(--parchment-soft)",
                border: "2px solid var(--wood-border)",
              }}
            >
              <Search size={14} style={{ color: "var(--ink-muted)" }} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="筛选 Mod 名称或报错关键词..."
                className="w-full bg-transparent text-xs outline-none"
                style={{ color: "var(--ink-primary)" }}
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  ["ALL", `全部 (${report.entries.length})`],
                  ["ERROR", `报错 (${report.errorCount})`],
                  ["WARN", `警告 (${report.warnCount})`],
                ] as [LevelFilter, string][]
              ).map(([lvl, label]) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className="cursor-pointer rounded-md px-3 py-1.5 text-xs font-bold"
                  style={
                    levelFilter === lvl
                      ? { backgroundColor: "var(--wood-border)", color: "#FFF4DC" }
                      : {
                          backgroundColor: "var(--parchment-soft)",
                          color: "var(--ink-secondary)",
                        }
                  }
                >
                  {label}
                </button>
              ))}

              {filtered.length > 0 && (
                <button
                  type="button"
                  onClick={handleJumpToBottom}
                  className="pixel-btn pixel-btn-wood ml-1 px-2.5 py-1.5 text-xs"
                  title="快速滚回最底部查看最新日志"
                >
                  <ArrowDownToLine size={13} />
                  <span>最新</span>
                </button>
              )}
            </div>
          </div>

          <div
            ref={listRef}
            className="wood-panel max-h-[50vh] overflow-y-auto p-3 space-y-1.5"
          >
            {filtered.length === 0 ? (
              <div
                className="py-10 text-center text-xs font-bold"
                style={{ color: "var(--ink-muted)" }}
              >
                {report.entries.length === 0
                  ? "🧹 日志当前为空，干净整洁！"
                  : "🎉 当前筛选条件下没有报错或匹配记录！"}
              </div>
            ) : (
              <>
                {remainingOlderCount > 0 && (
                  <div
                    className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2 text-xs"
                    style={{
                      backgroundColor: "var(--parchment-soft)",
                      border: "1.5px dashed var(--wood-border)",
                    }}
                  >
                    <span className="font-bold" style={{ color: "var(--ink-secondary)" }}>
                      当前展示最新 {visibleEntries.length} / 共 {filtered.length} 条（上方还有{" "}
                      {remainingOlderCount} 条更早日志）
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleLoadOlder(LOG_PAGE_SIZE)}
                        className="pixel-btn pixel-btn-gold px-2.5 py-1 text-[11px]"
                      >
                        <ArrowUp size={12} />
                        <span>
                          加载更早 {Math.min(LOG_PAGE_SIZE, remainingOlderCount)} 条
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLoadOlder(remainingOlderCount)}
                        className="pixel-btn pixel-btn-wood px-2.5 py-1 text-[11px]"
                      >
                        <span>全部展开</span>
                      </button>
                    </div>
                  </div>
                )}

                {visibleEntries.map((entry) => {
                const isErr = entry.level === "ERROR" || entry.level === "ALERT";
                const isWarn = entry.level === "WARN";
                return (
                  <div
                    key={`${entry.lineNumber}-${entry.timestamp}`}
                    className="rounded px-2.5 py-1.5 text-xs"
                    style={{
                      backgroundColor: isErr
                        ? "rgba(217, 75, 67, 0.14)"
                        : isWarn
                          ? "rgba(230, 162, 53, 0.14)"
                          : "var(--parchment-soft)",
                      borderLeft: `4px solid ${
                        isErr
                          ? "var(--berry-red)"
                          : isWarn
                            ? "var(--honey-gold)"
                            : "var(--wood-border)"
                      }`,
                    }}
                  >
                    <div className="pixel-mono flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span style={{ color: "var(--ink-muted)" }}>{entry.timestamp}</span>
                      <span
                        className="rounded px-1.5 py-0.2"
                        style={{
                          backgroundColor: isErr
                            ? "var(--berry-red)"
                            : isWarn
                              ? "var(--honey-gold)"
                              : "var(--wood-border)",
                          color: isWarn ? "#3d1f0a" : "#fff",
                        }}
                      >
                        {entry.level}
                      </span>
                      <span style={{ color: "var(--ink-primary)" }}>{entry.source}</span>
                    </div>
                    <pre
                      className="pixel-mono mt-1 whitespace-pre-wrap break-words text-[11px] leading-relaxed"
                      style={{ color: "var(--ink-primary)" }}
                    >
                      {entry.message}
                    </pre>
                  </div>
                );
              })}
              </>
            )}
          </div>
        </>
      )}

      {/* Clear Confirmation Modal */}
      {confirmClear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="wood-panel w-full max-w-md space-y-4 p-5">
            <h3 className="text-base font-extrabold">确认清空当前日志文件？</h3>
            <p className="text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              即将清空 <span className="pixel-mono font-bold">SMAPI-latest.txt</span>{" "}
              的全部内容（不会影响你的存档或任何已安装 Mod，下次启动游戏会重新记录）。
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="pixel-btn pixel-btn-wood px-4 py-1.5 text-xs"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmClear}
                className="pixel-btn pixel-btn-red px-4 py-1.5 text-xs"
              >
                确认清空
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
