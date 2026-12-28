import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  FolderPlus,
  Play,
  Power,
  PowerOff,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Upload,
  X,
} from "lucide-react";
import type {
  GameEnvironment,
  ModInfo,
  ModScanResult,
  ModUpdateInfo,
  ModUserMeta,
} from "../types/mod";
import { ModCard } from "./ModCard";
import { BatchTagModal, ModMetaModal } from "./ModMetaModal";
import { JunimoIcon, ShedIcon, StardropIcon, WoodenChestIcon } from "./PixelIcons";

type FilterMode = "all" | "enabled" | "disabled" | "issues" | "updates" | "config";
const UNTAGGED_FILTER = "__untagged__";

interface ModListViewProps {
  env: GameEnvironment | null;
  scan: ModScanResult;
  modMeta: Record<string, ModUserMeta>;
  updatesMap: Record<string, ModUpdateInfo>;
  loading: boolean;
  busyFolder: string | null;
  batchBusy: boolean;
  showBeginnerGuide: boolean;
  onDismissBeginnerGuide: () => void;
  onRefresh: () => void;
  onToggleMod: (mod: ModInfo) => void;
  onBatchToggleMods: (relativePaths: string[], enable: boolean) => Promise<void>;
  onSaveModMeta: (uniqueId: string, meta: ModUserMeta) => Promise<void>;
  onBatchEditTags: (uniqueIds: string[], tag: string, mode: "add" | "remove") => Promise<void>;
  onEnableByUniqueId: (uniqueId: string) => void;
  onOpenConfig: (mod: ModInfo) => void;
  onOpenFolder: (path: string) => void;
  onDeleteMod: (mod: ModInfo) => void;
  onPickArchives: () => void;
  onPickFolders: () => void;
  onPickGamePath: () => void;
  onLaunchGame: () => void;
  onGoBackups: () => void;
  onOpenExternalUrl: (url: string) => void;
}

const STARTER_RECOMMENDED_MODS = [
  {
    name: "Content Patcher（内容替换底座）",
    tag: "必装前置",
    desc: "几乎所有画风美化、人物立绘和剧情扩展都依赖它，先装它准没错！",
    url: "https://www.nexusmods.com/stardewvalley/mods/1915",
  },
  {
    name: "Generic Mod Config Menu（游戏内设置菜单）",
    tag: "必装前置",
    desc: "让你直接在游戏标题页用鼠标开关各个 Mod 的功能，再也不用改代码文件。",
    url: "https://www.nexusmods.com/stardewvalley/mods/5098",
  },
  {
    name: "NPC Map Locations（地图显示村民位置）",
    tag: "体验增强",
    desc: "在大地图实时显示每个村民的头像位置，找人送礼和交任务超方便，完全保留原版乐趣。",
    url: "https://www.nexusmods.com/stardewvalley/mods/239",
  },
  {
    name: "Lookup Anything（万物百科 F1 查攻略）",
    tag: "体验增强",
    desc: "鼠标指着 NPC、作物或鱼按 F1，立刻查看喜好礼物、生长周期与出没时间，免去反复切百科。",
    url: "https://www.nexusmods.com/stardewvalley/mods/541",
  },
  {
    name: "UI Info Suite 2（界面实用信息提示）",
    tag: "体验增强",
    desc: "在画面角落贴心提醒当日运势、村民生日、猪车到来以及洒水器/稻草人覆盖范围。",
    url: "https://github.com/Annosz/UIInfoSuite2/releases",
  },
  {
    name: "DaisyNiko's Earthy Recolour（温柔大地色美化）",
    tag: "护眼美化",
    desc: "把原版高饱和草地换成柔和舒适的水彩绘本配色，需要配合 Content Patcher。",
    url: "https://www.nexusmods.com/stardewvalley/mods/5255",
  },
];

export const ModListView: React.FC<ModListViewProps> = ({
  env,
  scan,
  modMeta,
  updatesMap,
  loading,
  busyFolder,
  batchBusy,
  showBeginnerGuide,
  onDismissBeginnerGuide,
  onRefresh,
  onToggleMod,
  onBatchToggleMods,
  onSaveModMeta,
  onBatchEditTags,
  onEnableByUniqueId,
  onOpenConfig,
  onOpenFolder,
  onDeleteMod,
  onPickArchives,
  onPickFolders,
  onPickGamePath,
  onLaunchGame,
  onGoBackups,
  onOpenExternalUrl,
}) => {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [batchMode, setBatchMode] = useState(false);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [editingMetaMod, setEditingMetaMod] = useState<ModInfo | null>(null);
  const [showBatchTagModal, setShowBatchTagModal] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ModInfo | null>(null);
  const [showStarterModal, setShowStarterModal] = useState(false);

  const updateCount = useMemo(
    () => Object.values(updatesMap).filter((u) => u.hasUpdate).length,
    [updatesMap],
  );

  // Collect custom tags used in current profile + across all saved meta
  const { profileTagCounts, allExistingTags, untaggedCount } = useMemo(() => {
    const counts = new Map<string, number>();
    let untagged = 0;
    for (const m of scan.mods) {
      const tags = modMeta[m.uniqueId.toLowerCase()]?.tags ?? [];
      if (tags.length === 0) {
        untagged += 1;
      } else {
        for (const t of tags) {
          counts.set(t, (counts.get(t) ?? 0) + 1);
        }
      }
    }
    const allTags = new Set<string>(counts.keys());
    for (const entry of Object.values(modMeta)) {
      for (const t of entry.tags ?? []) {
        if (t.trim()) allTags.add(t.trim());
      }
    }
    const sortedCounts = Array.from(counts.entries()).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"),
    );
    return {
      profileTagCounts: sortedCounts,
      allExistingTags: Array.from(allTags),
      untaggedCount: untagged,
    };
  }, [scan.mods, modMeta]);

  const filteredMods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scan.mods.filter((m) => {
      if (filter === "enabled" && !m.enabled) return false;
      if (filter === "disabled" && m.enabled) return false;
      if (filter === "issues" && m.issues.length === 0) return false;
      if (filter === "config" && !m.hasConfig) return false;
      if (filter === "updates") {
        const up = updatesMap[m.uniqueId.toLowerCase()];
        if (!up?.hasUpdate) return false;
      }

      const meta = modMeta[m.uniqueId.toLowerCase()];
      const tags = meta?.tags ?? [];
      if (selectedTag === UNTAGGED_FILTER) {
        if (tags.length > 0) return false;
      } else if (selectedTag) {
        if (!tags.includes(selectedTag)) return false;
      }

      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.author.toLowerCase().includes(q) ||
        m.uniqueId.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        (m.groupName?.toLowerCase().includes(q) ?? false) ||
        (meta?.aliasZh?.toLowerCase().includes(q) ?? false) ||
        tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [scan.mods, search, filter, selectedTag, updatesMap, modMeta]);

  // Keep selected set scoped to currently existing mods
  const validSelectedMods = useMemo(
    () => scan.mods.filter((m) => selectedPaths.has(m.relativePath)),
    [scan.mods, selectedPaths],
  );

  const toggleSelectMod = (mod: ModInfo) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(mod.relativePath)) {
        next.delete(mod.relativePath);
      } else {
        next.add(mod.relativePath);
      }
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      for (const m of filteredMods) {
        next.add(m.relativePath);
      }
      return next;
    });
  };

  const handleInvertFiltered = () => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      for (const m of filteredMods) {
        if (next.has(m.relativePath)) {
          next.delete(m.relativePath);
        } else {
          next.add(m.relativePath);
        }
      }
      return next;
    });
  };

  const handleExitBatchMode = () => {
    setBatchMode(false);
    setSelectedPaths(new Set());
  };

  const handleRunBatchToggle = async (enable: boolean) => {
    if (validSelectedMods.length === 0) return;
    await onBatchToggleMods(
      validSelectedMods.map((m) => m.relativePath),
      enable,
    );
    setSelectedPaths(new Set());
  };

  const step1Done = Boolean(env?.gamePath && env?.smapiInstalled);
  const step2Done = scan.totalCount > 0;
  const step3Ready = step1Done && scan.issueCount === 0;

  const smapiInstallHint =
    env?.platform === "macos"
      ? "解压后双击运行 install on macOS.command，按提示输入 1 回车"
      : env?.platform === "linux"
        ? "解压后在终端运行 ./install on Linux.sh，按提示输入 1 回车"
        : "解压后双击 install on Windows.bat，黑框里按两次 1 并回车即可";

  // Onboarding when game directory is not found yet
  if (!env?.gamePath) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <div className="wood-panel flex flex-col items-center gap-4 p-8 text-center">
          <ShedIcon size={64} className="animate-junimo-hop" />
          <h2 className="text-xl font-extrabold">欢迎来到星露木屋！先帮我找到游戏位置</h2>
          <p className="max-w-md text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            还没自动扫描到你的星露谷物语文件夹。点下面绿色按钮选中安装目录（里面有{" "}
            <span className="pixel-mono font-bold">Stardew Valley</span> 程序文件），之后就能一键拖拽装 Mod 啦！
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onPickGamePath}
              className="pixel-btn pixel-btn-green px-5 py-2.5 text-sm"
            >
              手动选择星露谷目录
            </button>
            <button
              type="button"
              onClick={onRefresh}
              className="pixel-btn pixel-btn-wood px-4 py-2.5 text-sm"
            >
              <RefreshCw size={15} />
              <span>重新自动扫描</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Beginner 3-Step Visual Quickstart Card */}
      {(showBeginnerGuide || !env.smapiInstalled) && (
        <div
          className="wood-panel space-y-3.5 p-4"
          style={{
            borderColor: step1Done ? "var(--wood-highlight)" : "var(--honey-gold)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShedIcon size={24} />
              <div>
                <h3 className="text-sm font-extrabold">
                  第一次玩 Mod？跟着这 3 步，3 分钟就能进游戏！
                </h3>
                <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                  不用懂代码、不用手动解压、也不用折腾 Steam 启动参数
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowStarterModal(true)}
                className="pixel-btn pixel-btn-gold px-3 py-1 text-xs"
              >
                <Sparkles size={13} />
                <span>新手必装推荐清单</span>
              </button>
              {env.smapiInstalled && (
                <button
                  type="button"
                  onClick={onDismissBeginnerGuide}
                  className="cursor-pointer rounded p-1 opacity-65 hover:opacity-100"
                  title="暂时收起（随时可点右上角「新手引导」再打开）"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {/* Step 1 */}
            <div
              className="wood-panel-soft flex flex-col justify-between gap-2.5 p-3"
              style={{
                borderColor: step1Done ? "var(--grass-green)" : "var(--honey-gold)",
              }}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold">第 1 步：装好 SMAPI 底座</span>
                  {step1Done ? (
                    <span className="flex items-center gap-1 text-[11px] font-bold text-[#46962C]">
                      <CheckCircle2 size={14} /> 已就绪
                    </span>
                  ) : (
                    <span className="rounded bg-[#E6A235] px-1.5 py-0.5 text-[10px] font-bold text-[#3d1f0a]">
                      必做
                    </span>
                  )}
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                  {step1Done
                    ? `已检测到 SMAPI ${env.smapiVersion ? `v${env.smapiVersion}` : ""}，所有 Mod 都可以正常加载！`
                    : `去官网下载 SMAPI，${smapiInstallHint}，装完点刷新即可。`}
                </p>
              </div>
              {!step1Done && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenExternalUrl("https://smapi.io/")}
                    className="pixel-btn pixel-btn-gold px-2.5 py-1 text-[11px]"
                  >
                    <ExternalLink size={12} />
                    <span>下载 SMAPI</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRefresh}
                    className="pixel-btn pixel-btn-wood px-2.5 py-1 text-[11px]"
                  >
                    <RefreshCw size={12} />
                    <span>装完点我刷新</span>
                  </button>
                </div>
              )}
            </div>

            {/* Step 2 */}
            <div
              className="wood-panel-soft flex flex-col justify-between gap-2.5 p-3"
              style={{
                borderColor: step2Done ? "var(--grass-green)" : "var(--wood-border)",
              }}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold">第 2 步：拖入 Mod 压缩包</span>
                  {step2Done ? (
                    <span className="flex items-center gap-1 text-[11px] font-bold text-[#46962C]">
                      <CheckCircle2 size={14} /> 已装 {scan.totalCount} 个
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold" style={{ color: "var(--ink-muted)" }}>
                      无需解压
                    </span>
                  )}
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                  把下载好的 <span className="pixel-mono font-bold">.zip / .7z</span>{" "}
                  直接拖进本窗口即可自动整理安装；如出现红字缺少前置，按卡片按钮一键修复。
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={onPickArchives}
                  className="pixel-btn pixel-btn-wood px-2.5 py-1 text-[11px]"
                >
                  <Upload size={12} />
                  <span>选择压缩包</span>
                </button>
                <button
                  type="button"
                  onClick={onGoBackups}
                  className="pixel-btn pixel-btn-wood px-2.5 py-1 text-[11px]"
                  title="装大型 Mod 前先去备份一份通关存档"
                >
                  先备份通关存档
                </button>
              </div>
            </div>

            {/* Step 3 */}
            <div
              className="wood-panel-soft flex flex-col justify-between gap-2.5 p-3"
              style={{
                borderColor: step3Ready && step2Done ? "var(--grass-green)" : "var(--wood-border)",
              }}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold">第 3 步：一键启动开玩！</span>
                  {scan.issueCount > 0 && (
                    <span className="rounded bg-[#D94B43] px-1.5 py-0.5 text-[10px] font-bold text-white">
                      先修 {scan.issueCount} 处异常
                    </span>
                  )}
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                  以后玩 Mod 版直接点下方或右上角绿色「启动星露谷」，会自动带上你当前选择的玩法方案。
                </p>
              </div>
              <div>
                <button
                  type="button"
                  disabled={!env.smapiInstalled}
                  onClick={onLaunchGame}
                  className="pixel-btn pixel-btn-green px-3 py-1 text-[11px]"
                >
                  <Play size={12} fill="currentColor" />
                  <span>启动星露谷</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter Toolbar (compact, zero duplicate stat cards) */}
      <div className="wood-panel space-y-2.5 p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex min-w-[220px] flex-1 items-center gap-2 rounded-md px-3 py-1.5"
            style={{
              backgroundColor: "var(--parchment-soft)",
              border: "2px solid var(--wood-border)",
            }}
          >
            <Search size={15} style={{ color: "var(--ink-muted)" }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索 Mod 名称、中文备注、自定义标签、作者或 UniqueID..."
              className="w-full bg-transparent text-sm outline-none placeholder:opacity-60"
              style={{ color: "var(--ink-primary)" }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="cursor-pointer opacity-60 hover:opacity-100"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", `全部 (${scan.totalCount})`],
                ["enabled", `已启用 (${scan.enabledCount})`],
                ["disabled", `已停用 (${scan.totalCount - scan.enabledCount})`],
                ["issues", `异常 (${scan.issueCount})`],
                ["updates", `可更新 (${updateCount})`],
                ["config", "可调参数"],
              ] as [FilterMode, string][]
            ).map(([key, label]) => {
              const active = filter === key;
              const highlightIssue = key === "issues" && scan.issueCount > 0 && !active;
              const highlightUpdate = key === "updates" && updateCount > 0 && !active;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className="cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: "var(--wood-border)",
                          color: "#FFF4DC",
                        }
                      : highlightIssue
                        ? {
                            backgroundColor: "rgba(217, 75, 67, 0.15)",
                            color: "var(--berry-red)",
                            border: "1.5px solid var(--berry-red)",
                          }
                        : highlightUpdate
                          ? {
                              backgroundColor: "rgba(230, 162, 53, 0.2)",
                              color: "var(--ink-primary)",
                              border: "1.5px solid var(--honey-gold)",
                            }
                          : {
                              backgroundColor: "var(--parchment-soft)",
                              color: "var(--ink-secondary)",
                            }
                  }
                >
                  {label}
                </button>
              );
            })}

            {scan.mods.length > 0 && (
              <button
                type="button"
                onClick={() => (batchMode ? handleExitBatchMode() : setBatchMode(true))}
                className={`pixel-btn ml-1 px-2.5 py-1.5 text-xs ${
                  batchMode ? "pixel-btn-gold" : "pixel-btn-wood"
                }`}
                title="开启批量勾选模式：一键批量启用、停用或打标签"
              >
                <CheckSquare size={14} />
                <span>{batchMode ? "退出批量" : "批量管理"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="pixel-btn pixel-btn-wood px-2.5 py-1.5 text-xs"
              title="重新扫描当前方案的 Mods 文件夹"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Custom Tag Filter Bar (auto-appears once any custom tag exists) */}
        {(profileTagCounts.length > 0 || selectedTag) && (
          <div
            className="flex flex-wrap items-center gap-1.5 border-t pt-2.5"
            style={{ borderColor: "rgba(122, 65, 31, 0.18)" }}
          >
            <span
              className="mr-0.5 flex items-center gap-1 text-[11px] font-extrabold"
              style={{ color: "var(--ink-muted)" }}
            >
              <Tag size={12} />
              <span>标签分类：</span>
            </span>
            <button
              type="button"
              onClick={() => setSelectedTag(null)}
              className="cursor-pointer rounded px-2 py-0.5 text-[11px] font-bold"
              style={
                selectedTag === null
                  ? { backgroundColor: "var(--wood-border)", color: "#FFF4DC" }
                  : { backgroundColor: "var(--parchment-soft)", color: "var(--ink-secondary)" }
              }
            >
              全部标签
            </button>
            {profileTagCounts.map(([tag, count]) => {
              const active = selectedTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(active ? null : tag)}
                  className="cursor-pointer rounded px-2 py-0.5 text-[11px] font-bold transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: "var(--honey-gold)",
                          color: "#3d1f0a",
                          border: "1px solid var(--honey-gold-dark)",
                        }
                      : {
                          backgroundColor: "rgba(230, 162, 53, 0.15)",
                          color: "var(--ink-primary)",
                          border: "1px solid rgba(196, 134, 34, 0.35)",
                        }
                  }
                >
                  #{tag} ({count})
                </button>
              );
            })}
            {untaggedCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  setSelectedTag(selectedTag === UNTAGGED_FILTER ? null : UNTAGGED_FILTER)
                }
                className="cursor-pointer rounded px-2 py-0.5 text-[11px] font-bold"
                style={
                  selectedTag === UNTAGGED_FILTER
                    ? { backgroundColor: "var(--wood-border)", color: "#FFF4DC" }
                    : { backgroundColor: "var(--parchment-soft)", color: "var(--ink-muted)" }
                }
              >
                未打标签 ({untaggedCount})
              </button>
            )}
          </div>
        )}

        {/* Batch Action Bar (visible only in Batch Mode) */}
        {batchMode && (
          <div
            className="wood-panel-soft flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5"
            style={{ borderColor: "var(--honey-gold)" }}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-extrabold">
                已选{" "}
                <span className="pixel-mono text-sm" style={{ color: "var(--grass-green-dark)" }}>
                  {validSelectedMods.length}
                </span>{" "}
                / 当前筛选 {filteredMods.length} 个
              </span>
              <button
                type="button"
                onClick={handleSelectAllFiltered}
                className="cursor-pointer rounded px-2 py-0.5 text-[11px] font-bold underline"
                style={{ color: "var(--ink-secondary)" }}
              >
                全选当前
              </button>
              <button
                type="button"
                onClick={handleInvertFiltered}
                className="cursor-pointer rounded px-2 py-0.5 text-[11px] font-bold underline"
                style={{ color: "var(--ink-secondary)" }}
              >
                反选
              </button>
              {validSelectedMods.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedPaths(new Set())}
                  className="cursor-pointer rounded px-2 py-0.5 text-[11px] font-bold underline"
                  style={{ color: "var(--ink-muted)" }}
                >
                  清空
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={batchBusy || validSelectedMods.length === 0}
                onClick={() => handleRunBatchToggle(true)}
                className="pixel-btn pixel-btn-green px-3 py-1 text-xs"
              >
                <Power size={13} />
                <span>{batchBusy ? "处理中..." : `批量启用 (${validSelectedMods.length})`}</span>
              </button>
              <button
                type="button"
                disabled={batchBusy || validSelectedMods.length === 0}
                onClick={() => handleRunBatchToggle(false)}
                className="pixel-btn pixel-btn-wood px-3 py-1 text-xs"
              >
                <PowerOff size={13} />
                <span>批量停用 ({validSelectedMods.length})</span>
              </button>
              <button
                type="button"
                disabled={batchBusy || validSelectedMods.length === 0}
                onClick={() => setShowBatchTagModal(true)}
                className="pixel-btn pixel-btn-gold px-3 py-1 text-xs"
              >
                <Tag size={13} />
                <span>批量打标签</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Parse Errors Alert */}
      {scan.parseErrors.length > 0 && (
        <div
          className="wood-panel-soft p-3 text-xs"
          style={{ borderColor: "var(--berry-red)" }}
        >
          <div className="font-bold text-[#D94B43]">
            有 {scan.parseErrors.length} 个文件夹的 manifest.json 解析异常：
          </div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4" style={{ color: "var(--ink-secondary)" }}>
            {scan.parseErrors.map((err, i) => (
              <li key={i} className="pixel-mono">
                {err}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Mod List or Empty Shipping Crate */}
      {scan.mods.length === 0 ? (
        <div className="wood-panel flex flex-col items-center gap-4 px-6 py-10 text-center">
          <WoodenChestIcon size={56} />
          <div>
            <h3 className="text-lg font-extrabold">当前方案里还没有 Mod 哦</h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              把下载好的 <span className="pixel-mono font-bold">.zip / .7z</span>{" "}
              压缩包直接拖进窗口，星露木屋会自动帮你解包整理好！不知道先装什么？点下面看看「新手必装推荐清单」。
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={onPickArchives}
              className="pixel-btn pixel-btn-green px-4 py-2 text-xs"
            >
              <Upload size={14} />
              <span>选择 Mod 压缩包安装</span>
            </button>
            <button
              type="button"
              onClick={onPickFolders}
              className="pixel-btn pixel-btn-wood px-4 py-2 text-xs"
            >
              <FolderPlus size={14} />
              <span>导入已解压文件夹</span>
            </button>
            <button
              type="button"
              onClick={() => setShowStarterModal(true)}
              className="pixel-btn pixel-btn-gold px-4 py-2 text-xs"
            >
              <Sparkles size={14} />
              <span>新手必装推荐清单</span>
            </button>
          </div>
        </div>
      ) : filteredMods.length === 0 ? (
        <div className="wood-panel flex flex-col items-center gap-2 py-10 text-center">
          <JunimoIcon size={40} color="blue" />
          <p className="text-sm font-bold">没有符合当前搜索或筛选条件的 Mod</p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setFilter("all");
              setSelectedTag(null);
            }}
            className="pixel-btn pixel-btn-wood mt-1 px-3 py-1.5 text-xs"
          >
            重置筛选
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
          {filteredMods.map((mod) => (
            <ModCard
              key={mod.folderPath}
              mod={mod}
              meta={modMeta[mod.uniqueId.toLowerCase()]}
              updateInfo={updatesMap[mod.uniqueId.toLowerCase()]}
              busy={busyFolder === mod.folderPath || batchBusy}
              batchMode={batchMode}
              selected={selectedPaths.has(mod.relativePath)}
              onToggleSelect={toggleSelectMod}
              onToggle={onToggleMod}
              onEditMeta={setEditingMetaMod}
              onTagClick={(tag) => setSelectedTag((cur) => (cur === tag ? null : tag))}
              onOpenConfig={onOpenConfig}
              onOpenFolder={onOpenFolder}
              onDeleteRequest={setPendingDelete}
              onEnableDependency={onEnableByUniqueId}
              onOpenUpdateUrl={onOpenExternalUrl}
            />
          ))}
        </div>
      )}

      {/* Single Mod Chinese Note & Tag Editor Modal */}
      {editingMetaMod && (
        <ModMetaModal
          mod={editingMetaMod}
          initialMeta={
            modMeta[editingMetaMod.uniqueId.toLowerCase()] ?? {
              aliasZh: "",
              tags: [],
            }
          }
          existingTags={allExistingTags}
          onSave={onSaveModMeta}
          onClose={() => setEditingMetaMod(null)}
        />
      )}

      {/* Batch Tag Editor Modal */}
      {showBatchTagModal && validSelectedMods.length > 0 && (
        <BatchTagModal
          selectedCount={validSelectedMods.length}
          existingTags={allExistingTags}
          onApply={async (tag, mode) => {
            await onBatchEditTags(
              validSelectedMods.map((m) => m.uniqueId),
              tag,
              mode,
            );
          }}
          onClose={() => setShowBatchTagModal(false)}
        />
      )}

      {/* Starter Recommended Mods Modal for Beginners */}
      {showStarterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="wood-panel flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden">
            <div
              className="flex items-center justify-between px-5 py-3.5"
              style={{
                backgroundColor: "var(--parchment-soft)",
                borderBottom: "2px solid var(--wood-border)",
              }}
            >
              <div className="flex items-center gap-2">
                <StardropIcon size={22} />
                <h3 className="text-base font-extrabold">新手零踩坑 · 通关二周目必装清单</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowStarterModal(false)}
                className="cursor-pointer rounded p-1 hover:bg-black/10"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
              <p className="text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                点击右侧「去下载」前往官方页面，点 <strong>Files → Manual Download</strong>{" "}
                拿到压缩包后，<strong>不用解压</strong>，直接拖进星露木屋窗口就装好了！
              </p>

              {STARTER_RECOMMENDED_MODS.map((item) => (
                <div
                  key={item.url}
                  className="wood-panel-soft flex items-center justify-between gap-3 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold">{item.name}</span>
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor:
                            item.tag === "必装前置"
                              ? "rgba(132, 84, 199, 0.2)"
                              : "rgba(88, 166, 56, 0.2)",
                          color:
                            item.tag === "必装前置"
                              ? "var(--stardrop-purple)"
                              : "var(--grass-green-dark)",
                        }}
                      >
                        {item.tag}
                      </span>
                    </div>
                    <p
                      className="mt-1 text-[11px] leading-relaxed"
                      style={{ color: "var(--ink-secondary)" }}
                    >
                      {item.desc}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenExternalUrl(item.url)}
                    className="pixel-btn pixel-btn-gold shrink-0 px-3 py-1.5 text-xs"
                  >
                    <ExternalLink size={12} />
                    <span>去下载</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Wooden Modal */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="wood-panel w-full max-w-md space-y-4 p-5">
            <h3 className="text-base font-extrabold">确认删除这个 Mod？</h3>
            <p className="text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              即将永久删除{" "}
              <span className="font-bold" style={{ color: "var(--ink-primary)" }}>
                {pendingDelete.name}
              </span>{" "}
              及其所在文件夹（包括它的 config.json）。如果只是暂时不想用，建议关闭右上角开关停用即可。
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="pixel-btn pixel-btn-wood px-4 py-1.5 text-xs"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingDelete;
                  setPendingDelete(null);
                  onDeleteMod(target);
                }}
                className="pixel-btn pixel-btn-red px-4 py-1.5 text-xs"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
