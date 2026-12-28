import React, { useState } from "react";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FolderOpen,
  Info,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import type { BackupFileInfo, SaveFolderInfo } from "../types/mod";
import { ChickenIcon, FarmerAvatarSprite, WoodenChestIcon } from "./PixelIcons";
import { SaveDetailModal } from "./SaveDetailModal";

interface BackupsViewProps {
  saves: SaveFolderInfo[];
  hiddenSaves: string[];
  backups: BackupFileInfo[];
  backupDir: string;
  activeProfileName: string;
  loading: boolean;
  lastCheckedAt: string | null;
  onRefresh: (manual?: boolean) => void;
  onToggleHideSave: (saveName: string, hide: boolean) => Promise<void>;
  onCreateBackup: (savePath: string) => Promise<void>;
  onRestoreBackup: (backupPath: string) => Promise<void>;
  onOpenFolder: (path: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatPlayTime(minutes: number | null): string {
  if (minutes === null) return "未知时长";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h} 小时 ${m} 分钟` : `${m} 分钟`;
}

function getFarmTypeBadge(farmTypeId: string | null, label: string | null): {
  text: string;
  bg: string;
  border: string;
} | null {
  if (!label) return null;
  switch (farmTypeId) {
    case "0":
      return { text: `🏞️ ${label}`, bg: "rgba(88, 166, 56, 0.18)", border: "#58A638" };
    case "1":
      return { text: `🌊 ${label}`, bg: "rgba(75, 142, 199, 0.18)", border: "#4B8EC7" };
    case "2":
      return { text: `🌲 ${label}`, bg: "rgba(62, 148, 70, 0.2)", border: "#3E9446" };
    case "3":
      return { text: `⛰️ ${label}`, bg: "rgba(180, 128, 76, 0.2)", border: "#B4804C" };
    case "4":
      return { text: `🦇 ${label}`, bg: "rgba(132, 84, 199, 0.2)", border: "#8454C7" };
    case "5":
      return { text: `🏕️ ${label}`, bg: "rgba(230, 162, 53, 0.2)", border: "#E6A235" };
    case "6":
      return { text: `🏖️ ${label}`, bg: "rgba(56, 178, 172, 0.2)", border: "#38B2AC" };
    case "MeadowlandsFarm":
      return { text: `🌾 ${label}`, bg: "rgba(104, 189, 68, 0.2)", border: "#68BD44" };
    default:
      return { text: `🗺️ ${label}`, bg: "rgba(132, 84, 199, 0.2)", border: "var(--stardrop-purple)" };
  }
}

export const BackupsView: React.FC<BackupsViewProps> = ({
  saves,
  hiddenSaves,
  backups,
  backupDir,
  activeProfileName,
  loading,
  lastCheckedAt,
  onRefresh,
  onToggleHideSave,
  onCreateBackup,
  onRestoreBackup,
  onOpenFolder,
}) => {
  const [busyPath, setBusyPath] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<BackupFileInfo | null>(null);
  const [expandedSave, setExpandedSave] = useState<Record<string, boolean>>({});
  const [detailModalSave, setDetailModalSave] = useState<SaveFolderInfo | null>(null);
  const [showModRelationTip, setShowModRelationTip] = useState(false);
  const [showHiddenDrawer, setShowHiddenDrawer] = useState(false);

  const hiddenSet = new Set(hiddenSaves);
  const visibleSaves = saves.filter((s) => !hiddenSet.has(s.name));
  const archivedSaves = saves.filter((s) => hiddenSet.has(s.name));

  const handleBackup = async (savePath: string) => {
    setBusyPath(savePath);
    try {
      await onCreateBackup(savePath);
    } finally {
      setBusyPath(null);
    }
  };

  const toggleExpand = (path: string) => {
    setExpandedSave((prev) => ({ ...prev, [path]: !prev[path] }));
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="wood-panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-lg font-extrabold">存档管理与安全体检</h2>
          <p className="mt-0.5 text-xs" style={{ color: "var(--ink-secondary)" }}>
            实时同步并按<strong>最近游玩时间倒序</strong>展示农场与农夫头像，自动检查{" "}
            <strong>必需扩展 Mod 依赖</strong>并与当前方案「
            <span className="font-bold">{activeProfileName}</span>」比对防坏档。
          </p>
        </div>
        <div className="flex items-center gap-2">
          {backupDir && (
            <button
              type="button"
              onClick={() => onOpenFolder(backupDir)}
              className="pixel-btn pixel-btn-wood px-3 py-1.5 text-xs"
              title="在系统文件管理器中打开本地存档备份文件夹"
            >
              <FolderOpen size={14} />
              <span>打开备份文件夹</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onRefresh(true)}
            disabled={loading}
            className="pixel-btn pixel-btn-gold px-3 py-1.5 text-xs"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>{loading ? "正在体检..." : "重新体检"}</span>
          </button>
        </div>
      </div>

      {/* Live Scan Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-semibold" style={{ color: "var(--ink-muted)" }}>
        <span>
          {loading
            ? "⏳ 正在重新读取本地存档、校验 XML 结构并比对当前方案 Mod..."
            : lastCheckedAt
              ? `✓ 上次实时体检：${lastCheckedAt}（切回窗口或点按钮自动更新）`
              : "切回窗口或点击右上角「重新体检」即可实时刷新"}
        </span>
      </div>

      {/* Beginner Knowledge Card: Save <-> Mod Relationship */}
      <div className="wood-panel overflow-hidden">
        <button
          type="button"
          onClick={() => setShowModRelationTip((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left"
          style={{ backgroundColor: "var(--parchment-soft)" }}
        >
          <span className="flex items-center gap-2 text-xs font-extrabold">
            <Info size={15} style={{ color: "var(--sky-blue)" }} />
            <span>小白防坏档必读：用不带 Mod 的启动项打开装过 Mod 的存档会有影响吗？</span>
          </span>
          {showModRelationTip ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showModRelationTip && (
          <div className="grid grid-cols-1 gap-2.5 p-4 text-xs md:grid-cols-3">
            <div
              className="rounded-md p-3 leading-relaxed"
              style={{
                backgroundColor: "rgba(88, 166, 56, 0.12)",
                border: "1.5px solid var(--grass-green)",
              }}
            >
              <div className="font-extrabold text-[#386E20]">🟢 低风险（纯美化 / UI / 辅助）</div>
              <p className="mt-1" style={{ color: "var(--ink-secondary)" }}>
                如人物立绘、大地色地图配色、UI 提示、移动加速等。不带这些 Mod 打开存档<strong>通常完全安全</strong>，只是外观变回原版。
              </p>
            </div>
            <div
              className="rounded-md p-3 leading-relaxed"
              style={{
                backgroundColor: "rgba(230, 162, 53, 0.14)",
                border: "1.5px solid var(--honey-gold)",
              }}
            >
              <div className="font-extrabold text-[#9A5E0C]">🟡 中风险（新物品 / 作物 / 机器）</div>
              <p className="mt-1" style={{ color: "var(--ink-secondary)" }}>
                缺失时自定义物品会变成<strong>红叉错误物品</strong>。如果误打开了，<strong>直接退游戏别睡觉</strong>就没事；一旦睡觉保存就会永久消失！
              </p>
            </div>
            <div
              className="rounded-md p-3 leading-relaxed"
              style={{
                backgroundColor: "rgba(217, 75, 67, 0.14)",
                border: "1.5px solid var(--berry-red)",
              }}
            >
              <div className="font-extrabold text-[#C2322B]">🔴 高风险（大型地图 / 新农场扩展）</div>
              <p className="mt-1" style={{ color: "var(--ink-secondary)" }}>
                如 <strong>SVE、里奇赛德村、东斯卡普、自定义农场地形</strong>。无 Mod 启动<strong>极易闪退或坏档</strong>！玩这类大扩展请务必用单独「玩法方案」并提前备份。
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Farm Saves with Inspection & Mod Dependency Alerts */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-extrabold">
            <ChickenIcon size={20} />
            <span>你的星露谷农场存档 ({visibleSaves.length})</span>
          </h3>
          {archivedSaves.length > 0 && (
            <span className="text-[11px] font-semibold" style={{ color: "var(--ink-muted)" }}>
              已隐藏 {archivedSaves.length} 个无需关注的存档（原文件未改动，已静音报错）
            </span>
          )}
        </div>

        {visibleSaves.length === 0 ? (
          <div
            className="wood-panel p-8 text-center text-xs"
            style={{ color: "var(--ink-muted)" }}
          >
            {archivedSaves.length > 0
              ? "所有检测到的存档都已隐藏，可以在下方「已隐藏的存档」中随时恢复显示。"
              : "未在系统默认存档目录检测到农场存档（首次开始新游戏睡过第一天后会出现在这里）"}
          </div>
        ) : (
          <div className={`space-y-3 transition-opacity duration-150 ${loading ? "opacity-60" : "opacity-100"}`}>
            {visibleSaves.map((save, idx) => {
              const isExpanded =
                expandedSave[save.path] ?? save.modRiskLevel !== "safe";
              const isDanger = save.modRiskLevel === "danger";
              const isCaution = save.modRiskLevel === "caution";
              const missingMods = save.detectedMods.filter(
                (m) => !m.activeInCurrentProfile,
              );
              const farmTypeBadge = getFarmTypeBadge(
                save.farmTypeId,
                save.farmTypeLabel,
              );

              return (
                <div
                  key={save.path}
                  className="wood-panel overflow-hidden"
                  style={{
                    borderColor: isDanger
                      ? "var(--berry-red)"
                      : isCaution
                        ? "var(--honey-gold)"
                        : "var(--wood-border)",
                  }}
                >
                  {/* Save Summary Row */}
                  <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                    {/* Farmer Pixel Portrait */}
                    <div
                      className="flex h-15 w-15 shrink-0 items-center justify-center rounded-md"
                      style={{
                        backgroundColor: "var(--parchment-soft)",
                        border: "2.5px solid var(--wood-border)",
                        boxShadow: "inset 0 2px 0 rgba(255,255,255,0.35), 0 2px 0 var(--wood-border-dark)",
                      }}
                      title={
                        save.farmerAvatar?.hatName
                          ? `农夫头像（佩戴：${save.farmerAvatar.hatName}）`
                          : "根据存档外貌生成的农夫像素头像"
                      }
                    >
                      <FarmerAvatarSprite avatar={save.farmerAvatar} size={50} />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-extrabold">
                          {save.farmName ? `${save.farmName}农场` : save.name}
                        </h4>
                        {idx === 0 && visibleSaves.length > 1 && (
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-extrabold"
                            style={{
                              backgroundColor: "var(--honey-gold)",
                              color: "#3d1f0a",
                            }}
                          >
                            最近游玩
                          </span>
                        )}
                        {farmTypeBadge && (
                          <span
                            className="rounded px-2 py-0.5 text-[11px] font-extrabold"
                            style={{
                              backgroundColor: farmTypeBadge.bg,
                              border: `1px solid ${farmTypeBadge.border}`,
                              color: "var(--ink-primary)",
                            }}
                          >
                            {farmTypeBadge.text}
                          </span>
                        )}
                        {save.farmerName && (
                          <span
                            className="rounded px-2 py-0.5 text-xs font-bold"
                            style={{
                              backgroundColor: "var(--parchment-soft)",
                              color: "var(--ink-secondary)",
                            }}
                          >
                            农夫：{save.farmerName}
                          </span>
                        )}

                        {/* Compatibility Badge */}
                        {isDanger ? (
                          <span className="flex items-center gap-1 rounded bg-[#D94B43] px-2 py-0.5 text-[11px] font-bold text-white">
                            <ShieldAlert size={13} />
                            <span>
                              {!save.xmlValid
                                ? "存档文件异常"
                                : `高危：缺少 ${missingMods.length} 个必需扩展 Mod`}
                            </span>
                          </span>
                        ) : isCaution ? (
                          <span
                            className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: "var(--honey-gold)",
                              color: "#3d1f0a",
                            }}
                          >
                            <AlertTriangle size={13} />
                            <span>注意：含未启用的数据 Mod</span>
                          </span>
                        ) : (
                          <span
                            className="flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold text-white"
                            style={{ backgroundColor: "var(--grass-green)" }}
                          >
                            <ShieldCheck size={13} />
                            <span>
                              {save.detectedMods.length > 0
                                ? "当前方案已匹配所需 Mod"
                                : "原版/低风险 · 可安全启动"}
                            </span>
                          </span>
                        )}
                      </div>

                      {/* Rich Save Metadata Pills */}
                      <div
                        className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        {save.year && save.season && save.day && (
                          <span>
                            📅 第 {save.year} 年 · {save.season} {save.day} 日
                          </span>
                        )}
                        {save.playTimeMinutes !== null && (
                          <span>⏱ {formatPlayTime(save.playTimeMinutes)}</span>
                        )}
                        {save.money !== null && (
                          <span className="pixel-mono">
                            💰 {save.money.toLocaleString()}g
                          </span>
                        )}
                        {save.gameVersion && (
                          <span className="pixel-mono opacity-80">
                            游戏 v{save.gameVersion}
                          </span>
                        )}
                      </div>

                      <div
                        className="pixel-mono text-[11px]"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        目录: {save.name} · 更新于 {save.modifiedAt} ·{" "}
                        {formatBytes(save.sizeBytes)}
                      </div>
                    </div>

                    {/* Action Buttons: clear primary vs compact icon secondary actions */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDetailModalSave(save)}
                        className="pixel-btn pixel-btn-gold px-3 py-1.5 text-xs"
                        title="查看齐先生核桃房 11 项完美度追踪器与详细收集进度"
                      >
                        <Trophy size={13} />
                        <span>完美度详情</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyPath === save.path}
                        onClick={() => handleBackup(save.path)}
                        className="pixel-btn pixel-btn-green px-3 py-1.5 text-xs"
                      >
                        <Archive size={13} />
                        <span>{busyPath === save.path ? "备份中..." : "立即备份"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleExpand(save.path)}
                        className="pixel-btn pixel-btn-wood px-2.5 py-1.5 text-xs"
                        title={isExpanded ? "收起存档完整性与 Mod 依赖体检" : "展开查看存档完整性与 Mod 依赖体检"}
                      >
                        {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        <span>体检</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenFolder(save.path)}
                        className="pixel-btn pixel-btn-wood p-1.5 text-xs"
                        title="在系统文件管理器中查看该存档文件夹"
                        aria-label="查看存档文件夹"
                      >
                        <FolderOpen size={14} />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleHideSave(save.name, true)}
                        className="pixel-btn pixel-btn-wood p-1.5 text-xs"
                        title="仅在 DewShed 列表中隐藏并静音报错，绝不删改原存档文件"
                        aria-label="隐藏此存档"
                      >
                        <EyeOff size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Expanded Inspection Details */}
                  {isExpanded && (
                    <div
                      className="space-y-3 border-t px-4 py-3.5 text-xs"
                      style={{
                        backgroundColor: "var(--parchment-soft)",
                        borderColor: "rgba(122, 65, 31, 0.22)",
                      }}
                    >
                      {/* Integrity Checklist */}
                      <div className="space-y-1.5">
                        <div className="font-extrabold">1. 存档文件完整性检查</div>
                        <div className="flex flex-wrap gap-2">
                          <CheckChip ok={save.hasMainFile} label="主存档文件" />
                          <CheckChip ok={save.hasSaveGameInfo} label="SaveGameInfo 索引" />
                          <CheckChip ok={save.xmlValid} label="XML 结构完好" />
                          <CheckChip
                            ok={save.hasOldBackup}
                            label={save.hasOldBackup ? "含游戏自动 _old 备份" : "无 _old 备用文件"}
                            soft
                          />
                        </div>
                        {save.integrityIssues.map((issue, idx) => (
                          <div key={idx} className="font-bold text-[#D94B43]">
                            ⚠️ {issue}
                          </div>
                        ))}
                      </div>

                      {/* Mod Dependency Check */}
                      <div className="space-y-2">
                        <div className="font-extrabold">
                          2. 存档必需 Mod 依赖检查（对比当前方案：{activeProfileName}）
                        </div>
                        {save.detectedMods.length === 0 ? (
                          <div
                            className="flex items-center gap-1.5 rounded px-3 py-2 font-semibold"
                            style={{
                              backgroundColor: "rgba(88, 166, 56, 0.14)",
                              color: "var(--ink-primary)",
                            }}
                          >
                            <CheckCircle2 size={15} style={{ color: "var(--grass-green)" }} />
                            <span>
                              未检测到大型地图扩展或持久化数据 Mod 痕迹，属于纯原版或低风险美化存档，切换方案很安全！
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {save.detectedMods.map((dep) => {
                              const missing = !dep.activeInCurrentProfile;
                              const isHigh = dep.riskLevel === "high";
                              return (
                                <div
                                  key={dep.uniqueIdHint}
                                  className="flex flex-wrap items-start justify-between gap-2 rounded-md px-3 py-2"
                                  style={{
                                    backgroundColor: missing
                                      ? isHigh
                                        ? "rgba(217, 75, 67, 0.14)"
                                        : "rgba(230, 162, 53, 0.15)"
                                      : "rgba(88, 166, 56, 0.13)",
                                    border: `1.5px solid ${
                                      missing
                                        ? isHigh
                                          ? "var(--berry-red)"
                                          : "var(--honey-gold)"
                                        : "var(--grass-green)"
                                    }`,
                                  }}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2 font-extrabold">
                                      <span>{dep.name}</span>
                                      <span
                                        className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                                        style={{
                                          backgroundColor: isHigh
                                            ? "var(--berry-red)"
                                            : "var(--honey-gold)",
                                          color: isHigh ? "#fff" : "#3d1f0a",
                                        }}
                                      >
                                        {isHigh ? "必定依赖（高风险）" : "含持久化数据（中风险）"}
                                      </span>
                                    </div>
                                    <p
                                      className="mt-1 leading-relaxed"
                                      style={{ color: "var(--ink-secondary)" }}
                                    >
                                      {dep.reason}
                                    </p>
                                  </div>

                                  <span
                                    className="shrink-0 rounded px-2 py-1 text-[11px] font-extrabold"
                                    style={{
                                      backgroundColor: missing
                                        ? "var(--berry-red)"
                                        : "var(--grass-green)",
                                      color: "#fff",
                                    }}
                                  >
                                    {missing ? "✗ 当前方案未启用" : "✓ 当前方案已启用"}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Collapsed Hidden / Archived Saves Drawer (Zero-noise, non-destructive) */}
        {archivedSaves.length > 0 && (
          <div className="wood-panel overflow-hidden opacity-90">
            <button
              type="button"
              onClick={() => setShowHiddenDrawer((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left"
              style={{ backgroundColor: "var(--parchment-soft)" }}
            >
              <span
                className="flex items-center gap-2 text-xs font-extrabold"
                style={{ color: "var(--ink-secondary)" }}
              >
                <EyeOff size={14} />
                <span>已隐藏 / 忽略的存档 ({archivedSaves.length})</span>
                <span className="font-normal opacity-75">
                  · 不修改原文件，不计入错误提醒
                </span>
              </span>
              {showHiddenDrawer ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showHiddenDrawer && (
              <div className="space-y-2 p-3">
                {archivedSaves.map((save) => (
                  <div
                    key={save.path}
                    className="wood-panel-soft flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded"
                        style={{
                          backgroundColor: "var(--parchment)",
                          border: "1.5px solid var(--wood-border)",
                        }}
                      >
                        <FarmerAvatarSprite avatar={save.farmerAvatar} size={30} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
                          <span>{save.farmName ? `${save.farmName}农场` : save.name}</span>
                          {save.farmTypeLabel && (
                            <span className="text-[10px] font-bold" style={{ color: "var(--ink-secondary)" }}>
                              [{save.farmTypeLabel}]
                            </span>
                          )}
                          {save.farmerName && (
                            <span className="font-normal" style={{ color: "var(--ink-muted)" }}>
                              ({save.farmerName})
                            </span>
                          )}
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                            style={{
                              backgroundColor: "rgba(154, 110, 74, 0.16)",
                              color: "var(--ink-muted)",
                            }}
                          >
                            已忽略报错
                          </span>
                        </div>
                        <div
                          className="pixel-mono mt-0.5 text-[11px]"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          目录: {save.name} · 更新于 {save.modifiedAt} · {formatBytes(save.sizeBytes)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenFolder(save.path)}
                        className="pixel-btn pixel-btn-wood px-2.5 py-1 text-xs"
                      >
                        <FolderOpen size={12} />
                        <span>查看文件</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleHideSave(save.name, false)}
                        className="pixel-btn pixel-btn-gold px-2.5 py-1 text-xs"
                      >
                        <Eye size={12} />
                        <span>恢复显示</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Historical Backup Snapshots */}
      <div className="space-y-2.5 pt-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold">
          <WoodenChestIcon size={20} />
          <span>历史备份快照 ({backups.length})</span>
        </h3>

        {backups.length === 0 ? (
          <div
            className="wood-panel p-6 text-center text-xs"
            style={{ color: "var(--ink-muted)" }}
          >
            还没有创建过存档快照，装大型 Mod 前点上方「立即备份」存一份保险吧！
          </div>
        ) : (
          <div className="space-y-2">
            {backups.map((b) => (
              <div
                key={b.path}
                className="wood-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">{b.saveName}</div>
                  <div
                    className="pixel-mono mt-0.5 text-[11px]"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    {b.fileName} · {b.createdAt} · {formatBytes(b.sizeBytes)}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setPendingRestore(b)}
                  className="pixel-btn pixel-btn-gold px-3 py-1.5 text-xs"
                >
                  <RotateCcw size={13} />
                  <span>恢复此快照</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Restore Confirmation Modal */}
      {pendingRestore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="wood-panel w-full max-w-md space-y-4 p-5">
            <h3 className="text-base font-extrabold">确认恢复存档快照？</h3>
            <p className="text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              即将用快照{" "}
              <span className="pixel-mono font-bold">{pendingRestore.fileName}</span>{" "}
              覆盖星露谷 <span className="pixel-mono">Saves</span> 中的同名存档。请确保星露谷游戏当前已关闭。
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="pixel-btn pixel-btn-wood px-4 py-1.5 text-xs"
              >
                取消
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = pendingRestore;
                  setPendingRestore(null);
                  await onRestoreBackup(target.path);
                }}
                className="pixel-btn pixel-btn-green px-4 py-1.5 text-xs"
              >
                确认恢复
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mr. Qi Perfection Detail Modal */}
      {detailModalSave && (
        <SaveDetailModal
          save={detailModalSave}
          onClose={() => setDetailModalSave(null)}
        />
      )}
    </div>
  );
};

const CheckChip: React.FC<{ ok: boolean; label: string; soft?: boolean }> = ({
  ok,
  label,
  soft = false,
}) => (
  <span
    className="rounded px-2 py-0.5 text-[11px] font-bold"
    style={{
      backgroundColor: ok
        ? "rgba(88, 166, 56, 0.16)"
        : soft
          ? "rgba(154, 110, 74, 0.14)"
          : "rgba(217, 75, 67, 0.16)",
      color: ok
        ? "var(--grass-green-dark)"
        : soft
          ? "var(--ink-muted)"
          : "var(--berry-red)",
    }}
  >
    {ok ? "✓ " : soft ? "• " : "✗ "}
    {label}
  </span>
);
