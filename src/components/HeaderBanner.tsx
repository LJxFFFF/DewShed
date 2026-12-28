import React from "react";
import { BookOpen, Play, Plus, RefreshCw, Sparkles } from "lucide-react";
import type { AppSettings, GameEnvironment } from "../types/mod";
import { ProfileBadgeIcon } from "./PixelIcons";
import { WoodDropdown } from "./WoodDropdown";

interface HeaderBannerProps {
  env: GameEnvironment | null;
  settings: AppSettings;
  checkingUpdates: boolean;
  launching: boolean;
  updateCount: number;
  onSwitchProfile: (profileId: string) => void;
  onManageProfiles: () => void;
  onCheckUpdates: () => void;
  onLaunchGame: () => void;
  onInstallClick: () => void;
  onGoSettings: () => void;
  onToggleBeginnerGuide: () => void;
}

export const HeaderBanner: React.FC<HeaderBannerProps> = ({
  env,
  settings,
  checkingUpdates,
  launching,
  updateCount,
  onSwitchProfile,
  onManageProfiles,
  onCheckUpdates,
  onLaunchGame,
  onInstallClick,
  onGoSettings,
  onToggleBeginnerGuide,
}) => {
  const profileOptions = settings.profiles.map((p) => ({
    value: p.id,
    label: p.name,
    subtitle: `目录: ${p.folderName}`,
    icon: <ProfileBadgeIcon icon={p.icon || "shed"} size={20} />,
  }));

  return (
    <header
      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
      style={{
        backgroundColor: "var(--parchment)",
        borderBottom: "3px solid var(--wood-border)",
        boxShadow: "0 3px 0 rgba(84, 42, 18, 0.16)",
      }}
    >
      {/* Left: Custom Pixel-Wood Profile Dropdown & SMAPI Status */}
      <div className="flex flex-wrap items-center gap-3">
        <WoodDropdown
          value={settings.activeProfileId}
          options={profileOptions}
          onChange={onSwitchProfile}
          ariaLabel="切换 Mod 玩法方案"
          minWidthClass="min-w-[200px]"
          footerAction={{
            label: "+ 新建或管理玩法方案",
            onClick: onManageProfiles,
          }}
        />

        {/* SMAPI Status Pill */}
        <button
          type="button"
          onClick={onGoSettings}
          className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-1.5 text-xs font-bold transition-opacity hover:opacity-90"
          style={{
            backgroundColor: env?.smapiInstalled
              ? "rgba(88, 166, 56, 0.16)"
              : "rgba(217, 75, 67, 0.16)",
            border: `2px solid ${
              env?.smapiInstalled ? "var(--grass-green)" : "var(--berry-red)"
            }`,
            color: env?.smapiInstalled
              ? "var(--ink-primary)"
              : "var(--berry-red)",
          }}
          title="点击查看游戏目录和 SMAPI 详情"
        >
          <span
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{
              backgroundColor: env?.smapiInstalled
                ? "var(--grass-green)"
                : "var(--berry-red)",
            }}
          />
          {env?.smapiInstalled ? (
            <span>
              Mod 底座就绪 · SMAPI{" "}
              <span className="pixel-mono font-bold">
                {env.smapiVersion ? `v${env.smapiVersion}` : ""}
              </span>
            </span>
          ) : (
            <span>还未安装 SMAPI 底座 · 点此查看步骤</span>
          )}
        </button>
      </div>

      {/* Right: Beginner-Clear Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleBeginnerGuide}
          className="pixel-btn pixel-btn-wood px-2.5 py-2 text-xs"
          title="显示或收起小白三步上手指南"
        >
          <BookOpen size={14} />
          <span>{settings.showBeginnerGuide ? "收起引导" : "新手引导"}</span>
        </button>

        <button
          type="button"
          onClick={onInstallClick}
          className="pixel-btn pixel-btn-wood px-3 py-2 text-xs"
          title="选择下载好的 Mod 压缩包（也可以直接把压缩包拖进窗口！）"
        >
          <Plus size={15} />
          <span>添加 Mod</span>
        </button>

        <button
          type="button"
          onClick={onCheckUpdates}
          disabled={checkingUpdates || !env?.gamePath}
          className="pixel-btn pixel-btn-gold px-3 py-2 text-xs"
          title="一键检查所有已安装 Mod 是否有新版"
        >
          {checkingUpdates ? (
            <RefreshCw size={15} className="animate-spin" />
          ) : (
            <Sparkles size={15} />
          )}
          <span>
            {checkingUpdates
              ? "检查中..."
              : updateCount > 0
                ? `有 ${updateCount} 个更新`
                : "查更新"}
          </span>
        </button>

        <button
          type="button"
          onClick={onLaunchGame}
          disabled={launching || !env?.smapiInstalled}
          className="pixel-btn pixel-btn-green px-4 py-2 text-sm"
          title="用当前选中的玩法方案直接启动星露谷物语"
        >
          <Play size={16} fill="currentColor" />
          <span>{launching ? "启动中..." : "启动星露谷"}</span>
        </button>
      </div>
    </header>
  );
};
