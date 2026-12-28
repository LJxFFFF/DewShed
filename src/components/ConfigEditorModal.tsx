import React, { useEffect, useState } from "react";
import { Code2, Save, SlidersHorizontal, X } from "lucide-react";
import type { ModInfo } from "../types/mod";
import { api } from "../api/tauri";

interface ConfigEditorModalProps {
  mod: ModInfo;
  onClose: () => void;
  onSaved: (modName: string) => void;
  onError: (msg: string) => void;
}

export const ConfigEditorModal: React.FC<ConfigEditorModalProps> = ({
  mod,
  onClose,
  onSaved,
  onError,
}) => {
  const [mode, setMode] = useState<"visual" | "raw">("visual");
  const [config, setConfig] = useState<Record<string, unknown>>({});
  const [rawText, setRawText] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!mod.configPath) return;
      try {
        const data = await api.readModConfig(mod.configPath);
        if (!active) return;
        setConfig(data);
        setRawText(JSON.stringify(data, null, 2));
      } catch (e) {
        onError(`读取配置失败: ${String(e)}`);
        onClose();
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [mod.configPath, onClose, onError]);

  const handleFieldChange = (key: string, value: unknown) => {
    setConfig((prev) => {
      const next = { ...prev, [key]: value };
      setRawText(JSON.stringify(next, null, 2));
      return next;
    });
  };

  const handleSave = async () => {
    if (!mod.configPath) return;
    setSaving(true);
    try {
      let payload = config;
      if (mode === "raw") {
        payload = JSON.parse(rawText);
        setConfig(payload);
      }
      await api.writeModConfig(mod.configPath, payload);
      onSaved(mod.name);
      onClose();
    } catch (e) {
      onError(`保存配置失败（请检查 JSON 格式）: ${String(e)}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="wood-panel flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden">
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 px-5 py-3.5"
          style={{
            backgroundColor: "var(--parchment-soft)",
            borderBottom: "2px solid var(--wood-border)",
          }}
        >
          <div className="min-w-0">
            <h3 className="truncate text-base font-extrabold">
              ⚙️ {mod.name} · 配置编辑
            </h3>
            <p className="pixel-mono truncate text-[11px]" style={{ color: "var(--ink-muted)" }}>
              {mod.configPath}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode(mode === "visual" ? "raw" : "visual")}
              className="pixel-btn pixel-btn-wood px-2.5 py-1 text-xs"
            >
              {mode === "visual" ? <Code2 size={14} /> : <SlidersHorizontal size={14} />}
              <span>{mode === "visual" ? "JSON 源码" : "可视化表单"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded p-1 hover:bg-black/10"
              aria-label="关闭"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="py-12 text-center text-sm font-bold" style={{ color: "var(--ink-muted)" }}>
              正在读取 config.json...
            </div>
          ) : mode === "raw" ? (
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              spellCheck={false}
              className="pixel-mono h-96 w-full resize-none rounded-md p-3 text-xs leading-relaxed outline-none"
              style={{
                backgroundColor: "var(--parchment-soft)",
                border: "2px solid var(--wood-border)",
                color: "var(--ink-primary)",
              }}
            />
          ) : (
            <div className="space-y-3">
              {Object.entries(config).map(([key, val]) => (
                <div
                  key={key}
                  className="wood-panel-soft flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <label className="pixel-mono text-xs font-bold" style={{ color: "var(--ink-primary)" }}>
                    {key}
                  </label>

                  {typeof val === "boolean" ? (
                    <button
                      type="button"
                      onClick={() => handleFieldChange(key, !val)}
                      className="pixel-btn px-3 py-1 text-xs"
                      style={{
                        backgroundColor: val ? "var(--grass-green)" : "var(--parchment)",
                        color: val ? "#fff" : "var(--ink-muted)",
                        border: `2px solid ${val ? "var(--grass-green-dark)" : "var(--wood-border)"}`,
                      }}
                    >
                      {val ? "开启 (true)" : "关闭 (false)"}
                    </button>
                  ) : typeof val === "number" ? (
                    <input
                      type="number"
                      step="any"
                      value={val}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        if (!Number.isNaN(n)) handleFieldChange(key, n);
                      }}
                      className="pixel-mono w-36 rounded px-2.5 py-1 text-xs outline-none"
                      style={{
                        backgroundColor: "var(--parchment)",
                        border: "2px solid var(--wood-border)",
                        color: "var(--ink-primary)",
                      }}
                    />
                  ) : typeof val === "string" ? (
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => handleFieldChange(key, e.target.value)}
                      className="pixel-mono min-w-[200px] flex-1 max-w-xs rounded px-2.5 py-1 text-xs outline-none"
                      style={{
                        backgroundColor: "var(--parchment)",
                        border: "2px solid var(--wood-border)",
                        color: "var(--ink-primary)",
                      }}
                    />
                  ) : (
                    <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                      复杂对象/数组（请切到右上角「JSON 源码」编辑）
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-end gap-2.5 px-5 py-3"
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
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="pixel-btn pixel-btn-green px-4 py-1.5 text-xs"
          >
            <Save size={14} />
            <span>{saving ? "保存中..." : "保存配置"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
