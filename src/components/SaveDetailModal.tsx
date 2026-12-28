import React, { useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  Heart,
  Loader2,
  Sparkles,
  Swords,
  Trophy,
  X,
} from "lucide-react";
import type { SaveFolderInfo, SavePerfectionReport } from "../types/mod";
import { api } from "../api/tauri";
import { FarmerAvatarSprite, StardropIcon } from "./PixelIcons";

interface SaveDetailModalProps {
  save: SaveFolderInfo;
  onClose: () => void;
}

type DetailTab = "special" | "monsters" | "friends" | "skills";

function formatPlayTime(minutes: number | null): string {
  if (minutes === null) return "未知";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h} 小时 ${m} 分钟` : `${m} 分钟`;
}

export const SaveDetailModal: React.FC<SaveDetailModalProps> = ({
  save,
  onClose,
}) => {
  const [report, setReport] = useState<SavePerfectionReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<DetailTab>("special");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await api.getSavePerfection(save.path);
        if (active) setReport(res);
      } catch (e) {
        if (active) setError(String(e));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [save.path]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const isPerfect = Boolean(
    report && (report.farmPerfect || report.totalPercent >= 100),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="wood-panel flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden"
        style={{
          borderColor: isPerfect ? "var(--stardrop-purple)" : "var(--wood-border)",
        }}
      >
        {/* Modal Header */}
        <div
          className="flex items-center justify-between gap-3 px-5 py-3.5"
          style={{
            backgroundColor: "var(--parchment-soft)",
            borderBottom: "2.5px solid var(--wood-border)",
          }}
        >
          <div className="flex items-center gap-2.5">
            <StardropIcon size={24} />
            <div>
              <h3 className="text-base font-extrabold">
                齐先生核桃房 · 完美度追踪器
              </h3>
              <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                按《星露谷物语》1.6 官方完美度权重实时解析（11 大项总计 100%）
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded p-1.5 hover:bg-black/10"
            aria-label="关闭弹框"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Farmer & Perfection Overview Hero */}
          <div
            className="wood-panel-soft flex flex-wrap items-center justify-between gap-4 p-4"
            style={{
              borderColor: isPerfect ? "var(--stardrop-purple)" : "var(--wood-border)",
            }}
          >
            <div className="flex items-center gap-3.5">
              <div
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md"
                style={{
                  backgroundColor: "var(--parchment)",
                  border: "2.5px solid var(--wood-border)",
                  boxShadow: "0 2px 0 var(--wood-border-dark)",
                }}
              >
                <FarmerAvatarSprite avatar={save.farmerAvatar} size={54} />
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-extrabold">
                    {save.farmName ? `${save.farmName}农场` : save.name}
                  </span>
                  {save.farmTypeLabel && (
                    <span
                      className="rounded px-2 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: "var(--parchment)",
                        border: "1px solid var(--wood-border)",
                      }}
                    >
                      {save.farmTypeLabel}
                    </span>
                  )}
                  {save.farmerName && (
                    <span className="text-xs font-bold" style={{ color: "var(--ink-secondary)" }}>
                      农夫：{save.farmerName}
                    </span>
                  )}
                </div>

                <div
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {save.year && save.season && save.day && (
                    <span>📅 第 {save.year} 年 · {save.season} {save.day} 日</span>
                  )}
                  <span>⏱ {formatPlayTime(save.playTimeMinutes)}</span>
                  {report && report.daysPlayed > 0 && (
                    <span>🗓 已度过 {report.daysPlayed} 天</span>
                  )}
                  {report && (
                    <span className="pixel-mono">
                      💰 累计总收入 {report.totalMoneyEarned.toLocaleString()}g
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Total Perfection Score Box */}
            {report && (
              <div
                className="flex min-w-[180px] flex-col items-end rounded-md px-4 py-2.5"
                style={{
                  backgroundColor: isPerfect
                    ? "rgba(132, 84, 199, 0.18)"
                    : "var(--parchment)",
                  border: `2px solid ${
                    isPerfect ? "var(--stardrop-purple)" : "var(--wood-highlight)"
                  }`,
                }}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: "var(--ink-muted)" }}>
                  {isPerfect ? (
                    <>
                      <Trophy size={13} style={{ color: "var(--stardrop-purple)" }} />
                      <span style={{ color: "var(--stardrop-purple)" }}>已达成真·完美！</span>
                    </>
                  ) : (
                    <span>当前总完美度</span>
                  )}
                </div>
                <div
                  className="pixel-mono text-3xl font-black leading-tight"
                  style={{
                    color: isPerfect ? "var(--stardrop-purple)" : "var(--ink-primary)",
                  }}
                >
                  {report.totalPercent.toFixed(report.totalPercent % 1 === 0 ? 0 : 1)}%
                </div>
                {report.perfectionWaivers > 0 && (
                  <div className="text-[10px] font-bold" style={{ color: "var(--ink-muted)" }}>
                    含 {report.perfectionWaivers} 张完美豁免券 (+{report.perfectionWaivers}%)
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Body: Loading / Error / Perfection Report */}
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-14 text-xs font-bold" style={{ color: "var(--ink-muted)" }}>
              <Loader2 size={28} className="animate-spin" style={{ color: "var(--wood-highlight)" }} />
              <span>正在解析存档 XML 中的齐先生完美度数据...</span>
            </div>
          ) : error ? (
            <div
              className="wood-panel-soft p-6 text-center text-xs font-bold"
              style={{ borderColor: "var(--berry-red)", color: "var(--berry-red)" }}
            >
              读取存档完美度失败：{error}
            </div>
          ) : report ? (
            <>
              {/* Master Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span>总体进度条</span>
                  <span className="pixel-mono" style={{ color: "var(--ink-secondary)" }}>
                    {report.categories.filter((c) => c.completed).length} /{" "}
                    {report.categories.length} 项达标
                    {report.masteryCount > 0 ? ` · 1.6 精通 ${report.masteryCount}/5` : ""}
                  </span>
                </div>
                <div
                  className="h-3.5 w-full overflow-hidden rounded-md"
                  style={{
                    backgroundColor: "var(--parchment-soft)",
                    border: "2px solid var(--wood-border)",
                  }}
                >
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, report.totalPercent)}%`,
                      background: isPerfect
                        ? "linear-gradient(90deg, #8454C7 0%, #E6A235 100%)"
                        : "linear-gradient(90deg, #58A638 0%, #81CF57 100%)",
                    }}
                  />
                </div>
              </div>

              {/* 11 Official Categories Grid */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {report.categories.map((cat) => {
                  const pct =
                    cat.target > 0
                      ? Math.min(100, Math.round((cat.current / cat.target) * 100))
                      : 0;
                  return (
                    <div
                      key={cat.id}
                      className="wood-panel-soft space-y-1.5 p-3"
                      style={{
                        borderColor: cat.completed
                          ? "var(--grass-green)"
                          : "var(--wood-border)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {cat.completed ? (
                            <CheckCircle2
                              size={15}
                              className="shrink-0"
                              style={{ color: "var(--grass-green)" }}
                            />
                          ) : (
                            <span
                              className="inline-block h-3.5 w-3.5 shrink-0 rounded-full"
                              style={{
                                border: "2px solid var(--wood-border)",
                                backgroundColor: "var(--parchment)",
                              }}
                            />
                          )}
                          <span className="truncate text-xs font-extrabold">
                            {cat.title}
                          </span>
                        </div>

                        <span
                          className="pixel-mono shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: cat.completed
                              ? "rgba(88, 166, 56, 0.2)"
                              : "var(--parchment)",
                            color: cat.completed
                              ? "var(--grass-green)"
                              : "var(--ink-muted)",
                          }}
                        >
                          {cat.earnedPercent.toFixed(1)}% / {cat.weightPercent}%
                        </span>
                      </div>

                      <div
                        className="h-2 w-full overflow-hidden rounded-sm"
                        style={{
                          backgroundColor: "var(--parchment)",
                          border: "1px solid rgba(122,65,31,0.35)",
                        }}
                      >
                        <div
                          className="h-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: cat.completed
                              ? "var(--grass-green)"
                              : "var(--honey-gold)",
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                        <span>{cat.detailText}</span>
                        <span className="pixel-mono font-bold">{pct}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Detailed Breakdown Sub-Tabs */}
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["special", "星之果实与方尖碑", <Sparkles size={13} />],
                      [
                        "monsters",
                        `怪物杀手 (${report.monsterGoals.filter((m) => m.completed).length}/${report.monsterGoals.length})`,
                        <Swords size={13} />,
                      ],
                      [
                        "friends",
                        `村民好感 (${report.maxedFriendsCount}/${report.totalFriendsCount})`,
                        <Heart size={13} />,
                      ],
                      [
                        "skills",
                        `技能与 1.6 精通 (${report.masteryCount}/5)`,
                        <Award size={13} />,
                      ],
                    ] as [DetailTab, string, React.ReactNode][]
                  ).map(([id, label, icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSubTab(id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-extrabold transition-colors"
                      style={
                        subTab === id
                          ? { backgroundColor: "var(--wood-border)", color: "#FFF4DC" }
                          : {
                              backgroundColor: "var(--parchment-soft)",
                              color: "var(--ink-secondary)",
                              border: "1.5px solid var(--wood-border)",
                            }
                      }
                    >
                      {icon}
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                {/* Sub-tab 1: Stardrops & Obelisks */}
                {subTab === "special" && (
                  <div className="space-y-3">
                    <div>
                      <div className="mb-1.5 text-xs font-extrabold">
                        🍇 全部 7 颗星之果实
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {report.stardrops.map((sd) => (
                          <CheckDetailCard key={sd.id} item={sd} />
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-xs font-extrabold">
                        🗿 全部 4 座农场方尖碑
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {report.obelisks.map((ob) => (
                          <CheckDetailCard key={ob.id} item={ob} />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Sub-tab 2: Monster Slayer 12 Goals */}
                {subTab === "monsters" && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                    {report.monsterGoals.map((mg) => {
                      const pct = Math.min(100, Math.round((mg.killed / mg.target) * 100));
                      return (
                        <div
                          key={mg.id}
                          className="wood-panel-soft space-y-1 p-2.5 text-xs"
                          style={{
                            borderColor: mg.completed
                              ? "var(--grass-green)"
                              : "var(--wood-border)",
                          }}
                        >
                          <div className="flex items-center justify-between font-extrabold">
                            <span>{mg.completed ? "✓ " : ""}{mg.label}</span>
                            <span className="pixel-mono text-[11px]" style={{ color: mg.completed ? "var(--grass-green)" : "var(--ink-secondary)" }}>
                              {mg.killed} / {mg.target}
                            </span>
                          </div>
                          <div
                            className="h-1.5 w-full overflow-hidden rounded-sm"
                            style={{ backgroundColor: "var(--parchment)" }}
                          >
                            <div
                              className="h-full"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: mg.completed
                                  ? "var(--grass-green)"
                                  : "var(--honey-gold)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Sub-tab 3: Unmaxed Friends */}
                {subTab === "friends" && (
                  <div>
                    {report.unmaxedFriends.length === 0 ? (
                      <div
                        className="wood-panel-soft p-5 text-center text-xs font-extrabold"
                        style={{
                          borderColor: "var(--grass-green)",
                          color: "var(--grass-green)",
                        }}
                      >
                        🎉 太棒了！全部 {report.totalFriendsCount} 位星露谷村民均已达成好朋友满心！
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                          以下 {report.unmaxedFriends.length} 位村民尚未达到完美度要求的满心（单身角色需 8 心，其余需 10 心）：
                        </p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                          {report.unmaxedFriends.map((f) => (
                            <div
                              key={f.id}
                              className="wood-panel-soft flex items-center justify-between px-3 py-2 text-xs"
                            >
                              <span className="font-extrabold">{f.nameZh}</span>
                              <span className="pixel-mono text-[11px] font-bold" style={{ color: "var(--berry-red)" }}>
                                {f.hearts}/{f.targetHearts} ♥
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Sub-tab 4: Skills & 1.6 Mastery */}
                {subTab === "skills" && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
                    {report.skills.map((sk) => (
                      <div
                        key={sk.id}
                        className="wood-panel-soft flex flex-col items-center gap-1.5 p-3 text-center"
                        style={{
                          borderColor: sk.mastered
                            ? "var(--stardrop-purple)"
                            : sk.level >= 10
                              ? "var(--grass-green)"
                              : "var(--wood-border)",
                        }}
                      >
                        <span className="text-xs font-extrabold">{sk.label}</span>
                        <span className="pixel-mono text-xl font-black">
                          Lv.{sk.level}
                        </span>
                        <span
                          className="rounded px-2 py-0.5 text-[10px] font-bold"
                          style={
                            sk.mastered
                              ? {
                                  backgroundColor: "var(--stardrop-purple)",
                                  color: "#fff",
                                }
                              : {
                                  backgroundColor: "var(--parchment)",
                                  color: "var(--ink-muted)",
                                }
                          }
                        >
                          {sk.mastered ? "✨ 已精通" : "未精通"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};

const CheckDetailCard: React.FC<{
  item: { label: string; hint: string; completed: boolean };
}> = ({ item }) => (
  <div
    className="wood-panel-soft flex items-start justify-between gap-2 px-3 py-2 text-xs"
    style={{
      borderColor: item.completed ? "var(--grass-green)" : "var(--wood-border)",
      opacity: item.completed ? 1 : 0.82,
    }}
  >
    <div className="min-w-0">
      <div className="font-extrabold">
        {item.completed ? "✓ " : "○ "}
        {item.label}
      </div>
      <div className="mt-0.5 text-[11px]" style={{ color: "var(--ink-muted)" }}>
        {item.hint}
      </div>
    </div>
    <span
      className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold"
      style={
        item.completed
          ? { backgroundColor: "var(--grass-green)", color: "#fff" }
          : { backgroundColor: "var(--parchment)", color: "var(--ink-muted)" }
      }
    >
      {item.completed ? "已完成" : "未获得"}
    </span>
  </div>
);
