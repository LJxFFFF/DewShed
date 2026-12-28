import React, { useMemo, useState } from "react";
import { Plus, Tag, X } from "lucide-react";
import type { ModInfo, ModUserMeta } from "../types/mod";

export const PRESET_MOD_TAGS = [
  "必装前置",
  "画风美化",
  "人物立绘",
  "体验优化",
  "剧情扩展",
  "实用工具",
  "联机兼容",
  "测试中",
];

interface ModMetaModalProps {
  mod: ModInfo;
  initialMeta: ModUserMeta;
  existingTags: string[];
  onSave: (uniqueId: string, meta: ModUserMeta) => Promise<void>;
  onClose: () => void;
}

export const ModMetaModal: React.FC<ModMetaModalProps> = ({
  mod,
  initialMeta,
  existingTags,
  onSave,
  onClose,
}) => {
  const [aliasZh, setAliasZh] = useState(initialMeta.aliasZh || "");
  const [tags, setTags] = useState<string[]>(initialMeta.tags || []);
  const [tagInput, setTagInput] = useState("");
  const [saving, setSaving] = useState(false);

  const suggestedTags = useMemo(() => {
    const merged = new Set<string>([...PRESET_MOD_TAGS, ...existingTags]);
    return Array.from(merged);
  }, [existingTags]);

  const toggleTag = (tag: string) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleAddCustomTag = () => {
    const clean = tagInput.trim().replace(/^#+/, "");
    if (!clean) return;
    if (!tags.includes(clean)) {
      setTags((prev) => [...prev, clean]);
    }
    setTagInput("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const pending = tagInput.trim().replace(/^#+/, "");
      const finalTags =
        pending && !tags.includes(pending) ? [...tags, pending] : tags;
      await onSave(mod.uniqueId, {
        aliasZh: aliasZh.trim(),
        tags: finalTags,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <form
        onSubmit={handleSubmit}
        className="wood-panel flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden"
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3.5"
          style={{
            backgroundColor: "var(--parchment-soft)",
            borderBottom: "2px solid var(--wood-border)",
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Tag size={17} style={{ color: "var(--wood-highlight)" }} />
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold">
                编辑中文备注与自定义标签
              </h3>
              <p
                className="pixel-mono truncate text-[11px]"
                style={{ color: "var(--ink-muted)" }}
              >
                {mod.name} · {mod.uniqueId}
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

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Chinese Alias */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold">中文备注名（可选）</label>
              {aliasZh && (
                <button
                  type="button"
                  onClick={() => setAliasZh("")}
                  className="cursor-pointer text-[11px] font-semibold underline opacity-70 hover:opacity-100"
                >
                  清空备注
                </button>
              )}
            </div>
            <input
              type="text"
              value={aliasZh}
              onChange={(e) => setAliasZh(e.target.value)}
              placeholder="例如：大地图显示村民 / 温柔大地色护眼美化"
              maxLength={60}
              className="w-full rounded-md px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: "var(--parchment-soft)",
                border: "2px solid var(--wood-border)",
                color: "var(--ink-primary)",
              }}
            />
            <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
              设置后卡片会优先显示中文备注，并在搜索、导出分享清单及跨玩法方案间自动同步。
            </p>
          </div>

          {/* Selected Tags */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold">
                已选标签（{tags.length}）
              </label>
              {tags.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTags([])}
                  className="cursor-pointer text-[11px] font-semibold underline opacity-70 hover:opacity-100"
                >
                  清空标签
                </button>
              )}
            </div>

            {tags.length === 0 ? (
              <div
                className="rounded-md px-3 py-2 text-xs"
                style={{
                  backgroundColor: "var(--parchment-soft)",
                  border: "1.5px dashed var(--wood-border)",
                  color: "var(--ink-muted)",
                }}
              >
                暂未打标签，可点下方快捷标签或在输入框新建自定义标签
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold"
                    style={{
                      backgroundColor: "var(--honey-gold)",
                      color: "#3d1f0a",
                      border: "1.5px solid var(--honey-gold-dark)",
                    }}
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className="cursor-pointer rounded-full p-0.5 hover:bg-black/15"
                      title={`移除标签 ${tag}`}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Add new custom tag input */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomTag();
                  }
                }}
                placeholder="输入新标签名后按回车添加（如：动物美化 / 家具）"
                maxLength={20}
                className="flex-1 rounded-md px-3 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: "var(--parchment-soft)",
                  border: "2px solid var(--wood-border)",
                  color: "var(--ink-primary)",
                }}
              />
              <button
                type="button"
                onClick={handleAddCustomTag}
                className="pixel-btn pixel-btn-wood px-3 py-1.5 text-xs"
              >
                <Plus size={13} />
                <span>添加</span>
              </button>
            </div>
          </div>

          {/* Preset & Existing Tag Quick Picks */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold" style={{ color: "var(--ink-secondary)" }}>
              点击快速选用（常用预设 &amp; 你已建过的标签）：
            </div>
            <div className="flex flex-wrap gap-1.5">
              {suggestedTags.map((tag) => {
                const selected = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className="cursor-pointer rounded-md px-2.5 py-1 text-xs font-bold transition-colors"
                    style={
                      selected
                        ? {
                            backgroundColor: "var(--grass-green)",
                            color: "#fff",
                            border: "1.5px solid var(--grass-green-dark)",
                          }
                        : {
                            backgroundColor: "var(--parchment-soft)",
                            color: "var(--ink-secondary)",
                            border: "1.5px solid var(--wood-border)",
                          }
                    }
                  >
                    {selected ? "✓ " : "+ "}#{tag}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-end gap-2 px-5 py-3"
          style={{
            backgroundColor: "var(--parchment-soft)",
            borderTop: "2px solid var(--wood-border)",
          }}
        >
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn pixel-btn-wood px-4 py-1.5 text-xs"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={saving}
            className="pixel-btn pixel-btn-green px-4 py-1.5 text-xs"
          >
            {saving ? "保存中..." : "保存备注与标签"}
          </button>
        </div>
      </form>
    </div>
  );
};

interface BatchTagModalProps {
  selectedCount: number;
  existingTags: string[];
  onApply: (tag: string, mode: "add" | "remove") => Promise<void>;
  onClose: () => void;
}

export const BatchTagModal: React.FC<BatchTagModalProps> = ({
  selectedCount,
  existingTags,
  onApply,
  onClose,
}) => {
  const [tagInput, setTagInput] = useState("");
  const [busy, setBusy] = useState(false);

  const suggestedTags = useMemo(() => {
    const merged = new Set<string>([...PRESET_MOD_TAGS, ...existingTags]);
    return Array.from(merged);
  }, [existingTags]);

  const handleRun = async (tag: string, mode: "add" | "remove") => {
    const clean = tag.trim().replace(/^#+/, "");
    if (!clean) return;
    setBusy(true);
    try {
      await onApply(clean, mode);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="wood-panel w-full max-w-md space-y-4 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Tag size={16} style={{ color: "var(--wood-highlight)" }} />
            <h3 className="text-sm font-extrabold">
              为已选的 {selectedCount} 个 Mod 批量打标签
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded p-1 hover:bg-black/10"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleRun(tagInput, "add");
              }
            }}
            placeholder="输入标签名（如：画风美化 / 联机可用）"
            maxLength={20}
            className="flex-1 rounded-md px-3 py-1.5 text-xs outline-none"
            style={{
              backgroundColor: "var(--parchment-soft)",
              border: "2px solid var(--wood-border)",
              color: "var(--ink-primary)",
            }}
          />
          <button
            type="button"
            disabled={busy || !tagInput.trim()}
            onClick={() => handleRun(tagInput, "add")}
            className="pixel-btn pixel-btn-green px-3 py-1.5 text-xs"
          >
            添加
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-bold" style={{ color: "var(--ink-secondary)" }}>
            点选标签直接批量加上：
          </div>
          <div className="flex flex-wrap gap-1.5">
            {suggestedTags.map((tag) => (
              <button
                key={tag}
                type="button"
                disabled={busy}
                onClick={() => handleRun(tag, "add")}
                className="cursor-pointer rounded-md px-2.5 py-1 text-xs font-bold transition-colors hover:brightness-95"
                style={{
                  backgroundColor: "var(--parchment-soft)",
                  color: "var(--ink-primary)",
                  border: "1.5px solid var(--wood-border)",
                }}
              >
                + #{tag}
              </button>
            ))}
          </div>
        </div>

        {existingTags.length > 0 && (
          <div className="space-y-1.5 border-t pt-3" style={{ borderColor: "rgba(122, 65, 31, 0.2)" }}>
            <div className="text-[11px] font-bold" style={{ color: "var(--ink-muted)" }}>
              或从已选 Mod 中批量移除某个标签：
            </div>
            <div className="flex flex-wrap gap-1.5">
              {existingTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  disabled={busy}
                  onClick={() => handleRun(tag, "remove")}
                  className="cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: "rgba(217, 75, 67, 0.12)",
                    color: "var(--berry-red)",
                    border: "1px solid rgba(217, 75, 67, 0.35)",
                  }}
                >
                  − #{tag}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
