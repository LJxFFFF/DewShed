import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCopy,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  RefreshCw,
  Share2,
  Upload,
  X,
} from "lucide-react";
import { api } from "../api/tauri";
import type {
  ModProfile,
  ProfileShareList,
  ShareImportItemAnalysis,
  ShareListApplyResult,
  ShareListImportPreview,
} from "../types/mod";
import { WoodDropdown } from "./WoodDropdown";

interface ExportShareListModalProps {
  profile: ModProfile;
  onClose: () => void;
  onNotify: (type: "success" | "error" | "info" | "warning", title: string, detail?: string) => void;
}

function buildReadableText(list: ProfileShareList): string {
  const lines: string[] = [
    `🏡 DewShed 星露木屋 · Mod 分享清单`,
    `方案：${list.profileName}${list.profileDescription ? `（${list.profileDescription}）` : ""}`,
    `导出时间：${list.exportedAt} · 共 ${list.mods.length} 个 Mod`,
    ``,
  ];
  list.mods.forEach((m, i) => {
    const title = m.aliasZh ? `${m.aliasZh} (${m.name})` : m.name;
    const status = m.enabled ? "" : " [已停用]";
    const tagsStr = m.tags.length > 0 ? ` [${m.tags.map((t) => `#${t}`).join(" ")}]` : "";
    lines.push(`${i + 1}. ${title} v${m.version}${status}${tagsStr}`);
    lines.push(`   下载：${m.downloadUrl}`);
  });
  return lines.join("\n");
}

function sanitizeFileName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "modlist";
}

export const ExportShareListModal: React.FC<ExportShareListModalProps> = ({
  profile,
  onClose,
  onNotify,
}) => {
  const [includeDisabled, setIncludeDisabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [list, setList] = useState<ProfileShareList | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .buildProfileShareList(profile.id, includeDisabled)
      .then((res) => {
        if (active) setList(res);
      })
      .catch((e) => {
        if (active) setError(String(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile.id, includeDisabled]);

  const handleExportFile = async () => {
    if (!list || list.mods.length === 0) return;
    const defaultName = `DewShed-${sanitizeFileName(profile.name)}-modlist.json`;
    const destPath = await api.pickSaveShareListPath(defaultName);
    if (!destPath) return;

    setExporting(true);
    try {
      const saved = await api.exportProfileShareListFile(
        profile.id,
        includeDisabled,
        destPath,
      );
      onNotify(
        "success",
        "分享清单已导出",
        `已保存 ${saved.mods.length} 个 Mod 到 ${destPath}`,
      );
      onClose();
    } catch (e) {
      onNotify("error", "导出分享清单失败", String(e));
    } finally {
      setExporting(false);
    }
  };

  const handleCopyText = async () => {
    if (!list) return;
    try {
      await navigator.clipboard.writeText(buildReadableText(list));
      onNotify("success", "已复制可读分享清单", "可直接发给群友或联机好友查看与下载");
    } catch {
      onNotify("error", "复制失败", "剪贴板写入未成功");
    }
  };

  const handleCopyJson = async () => {
    if (!list) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(list, null, 2));
      onNotify("success", "已复制 JSON 分享清单", "好友可在「导入分享清单」中直接粘贴使用");
    } catch {
      onNotify("error", "复制失败", "剪贴板写入未成功");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="wood-panel flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden">
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3.5"
          style={{
            backgroundColor: "var(--parchment-soft)",
            borderBottom: "2px solid var(--wood-border)",
          }}
        >
          <div className="flex items-center gap-2">
            <Share2 size={18} style={{ color: "var(--wood-highlight)" }} />
            <div>
              <h3 className="text-base font-extrabold">
                导出 Mod 分享清单 · {profile.name}
              </h3>
              <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                不含任何本地路径或电脑隐私，仅包含 Mod 名称、版本、官方下载链接与备注标签
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded p-1 hover:bg-black/10"
          >
            <X size={18} />
          </button>
        </div>

        {/* Options Strip */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-xs"
          style={{
            backgroundColor: "var(--parchment)",
            borderBottom: "1.5px solid rgba(122, 65, 31, 0.18)",
          }}
        >
          <label className="flex cursor-pointer items-center gap-2 font-bold">
            <input
              type="checkbox"
              checked={includeDisabled}
              onChange={(e) => setIncludeDisabled(e.target.checked)}
            />
            <span>同时包含已停用的 Mod</span>
          </label>
          {list && (
            <span className="pixel-mono font-bold" style={{ color: "var(--ink-secondary)" }}>
              将导出 {list.mods.length} 个 Mod
            </span>
          )}
        </div>

        {/* Preview Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs font-bold">
              <RefreshCw size={15} className="animate-spin" />
              <span>正在扫描该方案的 Mod 列表...</span>
            </div>
          ) : error ? (
            <div className="text-xs font-bold text-[#D94B43]">{error}</div>
          ) : !list || list.mods.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
              该方案目前没有可导出的 Mod（可勾选「同时包含已停用的 Mod」或先安装 Mod）。
            </div>
          ) : (
            <div className="space-y-2">
              {list.mods.map((m) => (
                <div
                  key={m.uniqueId}
                  className="wood-panel-soft flex items-center justify-between gap-3 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold">
                        {m.aliasZh || m.name}
                      </span>
                      {m.aliasZh && (
                        <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                          ({m.name})
                        </span>
                      )}
                      <span className="pixel-mono rounded bg-black/8 px-1.5 py-0.5 text-[10px] font-bold">
                        v{m.version}
                      </span>
                      {!m.enabled && (
                        <span className="rounded bg-black/10 px-1.5 py-0.5 text-[10px] font-bold opacity-75">
                          已停用
                        </span>
                      )}
                      {m.tags.map((t) => (
                        <span
                          key={t}
                          className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: "rgba(230, 162, 53, 0.22)",
                            color: "var(--ink-primary)",
                          }}
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                    <div
                      className="pixel-mono mt-0.5 truncate text-[10px]"
                      style={{ color: "var(--ink-muted)" }}
                    >
                      {m.uniqueId} · {m.downloadUrl}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
          style={{
            backgroundColor: "var(--parchment-soft)",
            borderTop: "2px solid var(--wood-border)",
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!list || list.mods.length === 0}
              onClick={handleCopyText}
              className="pixel-btn pixel-btn-gold px-3 py-1.5 text-xs"
            >
              <ClipboardCopy size={13} />
              <span>复制可读清单（发群/好友）</span>
            </button>
            <button
              type="button"
              disabled={!list || list.mods.length === 0}
              onClick={handleCopyJson}
              className="pixel-btn pixel-btn-wood px-3 py-1.5 text-xs"
            >
              <Copy size={13} />
              <span>复制 JSON</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="pixel-btn pixel-btn-wood px-3.5 py-1.5 text-xs"
            >
              关闭
            </button>
            <button
              type="button"
              disabled={exporting || !list || list.mods.length === 0}
              onClick={handleExportFile}
              className="pixel-btn pixel-btn-green px-4 py-1.5 text-xs"
            >
              <Download size={13} />
              <span>{exporting ? "导出中..." : "导出 .json 文件"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ImportShareListModalProps {
  profiles: ModProfile[];
  initialProfileId: string;
  onClose: () => void;
  onApplied: (res: ShareListApplyResult, targetProfileName: string) => Promise<void>;
  onOpenExternalUrl: (url: string) => void;
  onNotify: (type: "success" | "error" | "info" | "warning", title: string, detail?: string) => void;
}

export const ImportShareListModal: React.FC<ImportShareListModalProps> = ({
  profiles,
  initialProfileId,
  onClose,
  onApplied,
  onOpenExternalUrl,
  onNotify,
}) => {
  const [targetProfileId, setTargetProfileId] = useState(initialProfileId);
  const [pasteMode, setPasteMode] = useState(false);
  const [rawJson, setRawJson] = useState("");
  const [lastSource, setLastSource] = useState<{ filePath?: string; rawJson?: string } | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ShareListImportPreview | null>(null);
  const [itemFilter, setItemFilter] = useState<"all" | "action" | "missing">("all");

  // Apply options
  const [copyFromOtherProfiles, setCopyFromOtherProfiles] = useState(true);
  const [syncStates, setSyncStates] = useState(true);
  const [disableExtras, setDisableExtras] = useState(false);
  const [importMeta, setImportMeta] = useState(true);

  const runPreview = async (
    profId: string,
    source: { filePath?: string; rawJson?: string },
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.previewShareListImport(profId, source);
      setPreview(res);
      setLastSource(source);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  const handlePickFile = async () => {
    const filePath = await api.pickOpenShareListPath();
    if (!filePath) return;
    await runPreview(targetProfileId, { filePath });
  };

  const handleParsePaste = async () => {
    if (!rawJson.trim()) return;
    await runPreview(targetProfileId, { rawJson });
  };

  const handleSwitchTargetProfile = async (nextId: string) => {
    setTargetProfileId(nextId);
    if (lastSource) {
      await runPreview(nextId, lastSource);
    }
  };

  const handleApply = async () => {
    if (!preview) return;
    setApplying(true);
    try {
      const res = await api.applyShareListImport({
        targetProfileId: preview.targetProfileId,
        list: preview.list,
        copyFromOtherProfiles,
        syncStates,
        disableExtras,
        importMeta,
      });
      await onApplied(res, preview.targetProfileName);
      // Re-run preview so the user can still download any remaining missing mods directly
      if (res.missingCount > 0 && lastSource) {
        await runPreview(preview.targetProfileId, lastSource);
      } else {
        onClose();
      }
    } catch (e) {
      onNotify("error", "应用分享清单失败", String(e));
    } finally {
      setApplying(false);
    }
  };

  const visibleItems = useMemo(() => {
    if (!preview) return [];
    if (itemFilter === "missing") {
      return preview.items.filter((i) => i.status === "missing");
    }
    if (itemFilter === "action") {
      return preview.items.filter((i) => i.status !== "matched");
    }
    return preview.items;
  }, [preview, itemFilter]);

  const profileOptions = useMemo(
    () =>
      profiles.map((p) => ({
        value: p.id,
        label: `${p.name} (${p.folderName})`,
      })),
    [profiles],
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="wood-panel flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden">
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3.5"
          style={{
            backgroundColor: "var(--parchment-soft)",
            borderBottom: "2px solid var(--wood-border)",
          }}
        >
          <div className="flex items-center gap-2">
            <FileJson size={18} style={{ color: "var(--wood-highlight)" }} />
            <div>
              <h3 className="text-base font-extrabold">导入 Mod 分享清单</h3>
              <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                导入好友分享的 `.json` 清单：自动比对缺失项、支持从其他方案一键复制、对齐联机启停状态与下载缺失 Mod
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded p-1 hover:bg-black/10"
          >
            <X size={18} />
          </button>
        </div>

        {/* Target Profile Picker & Load Trigger */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
          style={{
            backgroundColor: "var(--parchment)",
            borderBottom: "1.5px solid rgba(122, 65, 31, 0.18)",
          }}
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-extrabold">应用到目标方案：</span>
            <WoodDropdown
              value={targetProfileId}
              options={profileOptions}
              onChange={handleSwitchTargetProfile}
              minWidthClass="min-w-[210px]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePickFile}
              disabled={loading}
              className="pixel-btn pixel-btn-green px-3 py-1.5 text-xs"
            >
              <Upload size={13} />
              <span>选择 .json 文件</span>
            </button>
            <button
              type="button"
              onClick={() => setPasteMode((v) => !v)}
              className="pixel-btn pixel-btn-wood px-3 py-1.5 text-xs"
            >
              <span>{pasteMode ? "收起粘贴框" : "粘贴 JSON 文本"}</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {pasteMode && (
            <div className="wood-panel-soft space-y-2 p-3">
              <textarea
                rows={5}
                value={rawJson}
                onChange={(e) => setRawJson(e.target.value)}
                placeholder='把好友复制的 JSON 文本粘贴在这里（以 {"format": "dewshed-modlist" ...} 开头）'
                className="pixel-mono w-full rounded-md p-2.5 text-xs outline-none"
                style={{
                  backgroundColor: "var(--parchment)",
                  border: "1.5px solid var(--wood-border)",
                  color: "var(--ink-primary)",
                }}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={loading || !rawJson.trim()}
                  onClick={handleParsePaste}
                  className="pixel-btn pixel-btn-gold px-3.5 py-1.5 text-xs"
                >
                  {loading ? "解析中..." : "解析并比对差异"}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div
              className="rounded-md px-3.5 py-2.5 text-xs font-bold"
              style={{
                backgroundColor: "rgba(217, 75, 67, 0.14)",
                border: "1.5px solid var(--berry-red)",
                color: "var(--berry-red)",
              }}
            >
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs font-bold">
              <RefreshCw size={16} className="animate-spin" />
              <span>正在分析分享清单与本机所有方案的差异...</span>
            </div>
          ) : !preview ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-extrabold">先选择一份 `.json` 分享清单或粘贴 JSON 内容</p>
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                导入前会先展示完整对比结果，不会自动改动你的任何文件，确认后再点击「一键应用同步」。
              </p>
            </div>
          ) : (
            <>
              {/* Share List Meta Summary */}
              <div className="wood-panel-soft space-y-2.5 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold">
                      来源方案：{preview.list.profileName}
                    </div>
                    <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                      {preview.list.profileDescription || "Mod 分享清单"} · 导出于{" "}
                      {preview.list.exportedAt} · 共 {preview.list.mods.length} 个 Mod
                    </div>
                  </div>
                </div>

                {/* 4 Status Summary Pills */}
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  <span
                    className="rounded px-2.5 py-1"
                    style={{
                      backgroundColor: "rgba(88, 166, 56, 0.18)",
                      color: "var(--grass-green-dark)",
                    }}
                  >
                    ✓ 已就绪 {preview.matchedCount}
                  </span>
                  <span
                    className="rounded px-2.5 py-1"
                    style={{
                      backgroundColor: "rgba(230, 162, 53, 0.22)",
                      color: "var(--ink-primary)",
                    }}
                  >
                    ↻ 启停待同步 {preview.mismatchCount}
                  </span>
                  <span
                    className="rounded px-2.5 py-1"
                    style={{
                      backgroundColor: "rgba(75, 142, 199, 0.2)",
                      color: "var(--sky-blue)",
                    }}
                  >
                    ⧉ 可从其他方案复制 {preview.copyableCount}
                  </span>
                  <span
                    className="rounded px-2.5 py-1"
                    style={{
                      backgroundColor:
                        preview.missingCount > 0
                          ? "rgba(217, 75, 67, 0.16)"
                          : "var(--parchment)",
                      color:
                        preview.missingCount > 0 ? "var(--berry-red)" : "var(--ink-muted)",
                    }}
                  >
                    ↓ 尚未安装 {preview.missingCount}
                  </span>
                </div>
              </div>

              {/* Sync Checkboxes */}
              <div className="wood-panel-soft space-y-2 p-3.5 text-xs">
                <div className="font-extrabold">一键同步选项（应用于「{preview.targetProfileName}」）：</div>
                {preview.copyableCount > 0 && (
                  <label className="flex cursor-pointer items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={copyFromOtherProfiles}
                      onChange={(e) => setCopyFromOtherProfiles(e.target.checked)}
                    />
                    <span>
                      自动从本机其他方案复制已有的{" "}
                      <strong>{preview.copyableCount}</strong> 个 Mod（免重复下载）
                    </span>
                  </label>
                )}
                <label className="flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={syncStates}
                    onChange={(e) => setSyncStates(e.target.checked)}
                  />
                  <span>将已安装 Mod 的启停状态对齐为与清单一致</span>
                </label>
                {preview.extraEnabledCount > 0 && (
                  <label className="flex cursor-pointer items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={disableExtras}
                      onChange={(e) => setDisableExtras(e.target.checked)}
                    />
                    <span>
                      联机严格对齐：同时停用清单之外多余的{" "}
                      <strong>{preview.extraEnabledCount}</strong> 个已启用 Mod
                    </span>
                  </label>
                )}
                <label className="flex cursor-pointer items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={importMeta}
                    onChange={(e) => setImportMeta(e.target.checked)}
                  />
                  <span>导入清单附带的中文备注与自定义标签（不覆盖你已写的备注）</span>
                </label>
              </div>

              {/* Filter Tabs + Item Diff List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs">
                    {(
                      [
                        ["all", `全部 (${preview.items.length})`],
                        [
                          "action",
                          `待处理 (${preview.mismatchCount + preview.copyableCount + preview.missingCount})`,
                        ],
                        ["missing", `需下载 (${preview.missingCount})`],
                      ] as const
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setItemFilter(k)}
                        className="cursor-pointer rounded px-2.5 py-1 font-bold"
                        style={
                          itemFilter === k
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
                  </div>
                </div>

                <div className="space-y-2">
                  {visibleItems.map((item) => (
                    <ImportItemRow
                      key={item.entry.uniqueId}
                      item={item}
                      onOpenExternalUrl={onOpenExternalUrl}
                    />
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
          style={{
            backgroundColor: "var(--parchment-soft)",
            borderTop: "2px solid var(--wood-border)",
          }}
        >
          <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            {preview && preview.missingCount > 0
              ? "提示：未安装的 Mod 可直接点每行右侧「去下载」，下好压缩包拖进窗口即装"
              : "支持无损同步，不会删除你现有的任何 Mod 文件"}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="pixel-btn pixel-btn-wood px-4 py-1.5 text-xs"
            >
              关闭
            </button>
            {preview && (
              <button
                type="button"
                disabled={applying}
                onClick={handleApply}
                className="pixel-btn pixel-btn-green px-4 py-1.5 text-xs"
              >
                <CheckCircle2 size={14} />
                <span>{applying ? "同步中..." : "一键应用同步"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const ImportItemRow: React.FC<{
  item: ShareImportItemAnalysis;
  onOpenExternalUrl: (url: string) => void;
}> = ({ item, onOpenExternalUrl }) => {
  const { entry } = item;
  const badge = (() => {
    switch (item.status) {
      case "matched":
        return {
          label: "✓ 已就绪",
          bg: "rgba(88, 166, 56, 0.18)",
          color: "var(--grass-green-dark)",
        };
      case "state_mismatch":
        return {
          label: entry.enabled ? "当前已停用 → 将启用" : "当前已启用 → 将停用",
          bg: "rgba(230, 162, 53, 0.24)",
          color: "var(--ink-primary)",
        };
      case "copyable":
        return {
          label: `可从「${item.copySourceProfileName}」复制`,
          bg: "rgba(75, 142, 199, 0.2)",
          color: "var(--sky-blue)",
        };
      default:
        return {
          label: "尚未安装",
          bg: "rgba(217, 75, 67, 0.16)",
          color: "var(--berry-red)",
        };
    }
  })();

  return (
    <div className="wood-panel-soft flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 text-xs">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-extrabold">{entry.aliasZh || entry.name}</span>
          {entry.aliasZh && (
            <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
              ({entry.name})
            </span>
          )}
          <span className="pixel-mono rounded bg-black/8 px-1.5 py-0.5 text-[10px] font-bold">
            v{entry.version}
          </span>
          <span
            className="rounded px-2 py-0.5 text-[10px] font-bold"
            style={{ backgroundColor: badge.bg, color: badge.color }}
          >
            {badge.label}
          </span>
        </div>
        <div
          className="pixel-mono mt-0.5 truncate text-[10px]"
          style={{ color: "var(--ink-muted)" }}
        >
          {entry.uniqueId} · 作者: {entry.author}
          {entry.tags.length > 0 && ` · ${entry.tags.map((t) => `#${t}`).join(" ")}`}
        </div>
      </div>

      {item.status === "missing" && entry.downloadUrl && (
        <button
          type="button"
          onClick={() => onOpenExternalUrl(entry.downloadUrl)}
          className="pixel-btn pixel-btn-gold shrink-0 px-2.5 py-1 text-[11px]"
        >
          <ExternalLink size={12} />
          <span>去下载</span>
        </button>
      )}
    </div>
  );
};
