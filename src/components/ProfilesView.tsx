import React, { useState } from "react";
import { Check, Copy, FileDown, FolderOpen, Plus, Share2, Trash2 } from "lucide-react";
import type {
  AppSettings,
  GameEnvironment,
  ModProfile,
  ShareListApplyResult,
} from "../types/mod";
import { ProfileBadgeIcon } from "./PixelIcons";
import { ExportShareListModal, ImportShareListModal } from "./ShareListModal";

interface ProfilesViewProps {
  settings: AppSettings;
  env: GameEnvironment | null;
  onSwitchProfile: (profileId: string) => void;
  onCreateProfile: (name: string, description: string, icon: string) => Promise<void>;
  onCloneProfile: (
    sourceProfileId: string,
    name: string,
    description: string,
    icon: string,
    switchAfter: boolean,
  ) => Promise<void>;
  onDeleteProfile: (profileId: string, deleteFiles: boolean) => Promise<void>;
  onShareListApplied: (res: ShareListApplyResult, targetProfileName: string) => Promise<void>;
  onOpenFolder: (path: string) => void;
  onOpenExternalUrl: (url: string) => void;
  onNotify: (type: "success" | "error" | "info" | "warning", title: string, detail?: string) => void;
}

const ICON_CHOICES = [
  { id: "shed", label: "星露木屋" },
  { id: "stardrop", label: "星之果实" },
  { id: "parsnip", label: "防风草" },
  { id: "chicken", label: "农场小鸡" },
  { id: "chest", label: "木宝箱" },
  { id: "junimo", label: "绿祝尼魔" },
  { id: "junimo-gold", label: "金祝尼魔" },
  { id: "junimo-pink", label: "粉祝尼魔" },
];

export const ProfilesView: React.FC<ProfilesViewProps> = ({
  settings,
  env,
  onSwitchProfile,
  onCreateProfile,
  onCloneProfile,
  onDeleteProfile,
  onShareListApplied,
  onOpenFolder,
  onOpenExternalUrl,
  onNotify,
}) => {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("stardrop");
  const [creating, setCreating] = useState(false);

  // Clone modal state
  const [cloningSource, setCloningSource] = useState<ModProfile | null>(null);
  const [cloneName, setCloneName] = useState("");
  const [cloneDesc, setCloneDesc] = useState("");
  const [cloneIcon, setCloneIcon] = useState("stardrop");
  const [switchAfterClone, setSwitchAfterClone] = useState(true);
  const [cloning, setCloning] = useState(false);

  // Share list export / import modals
  const [exportingProfile, setExportingProfile] = useState<ModProfile | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<ModProfile | null>(null);
  const [deleteFiles, setDeleteFiles] = useState(false);

  const openCloneModal = (source: ModProfile) => {
    setCloningSource(source);
    setCloneName(`${source.name} - 副本`);
    setCloneDesc(`克隆自「${source.name}」`);
    setCloneIcon(source.icon || "stardrop");
    setSwitchAfterClone(true);
  };

  const handleSubmitClone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloningSource || !cloneName.trim()) return;
    setCloning(true);
    try {
      await onCloneProfile(
        cloningSource.id,
        cloneName.trim(),
        cloneDesc.trim(),
        cloneIcon,
        switchAfterClone,
      );
      setCloningSource(null);
    } finally {
      setCloning(false);
    }
  };

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await onCreateProfile(name.trim(), description.trim(), icon);
      setName("");
      setDescription("");
      setShowCreate(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="wood-panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-lg font-extrabold">玩法方案（多套 Mod 隔离切换）</h2>
          <p className="mt-0.5 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            想同时玩「原版微美化」和「SVE 大型扩展」又怕存档冲突？在这里建多个方案，基于 SMAPI 原生{" "}
            <span className="pixel-mono font-bold">--mods-path</span> 参数彻底隔离，秒切换不打架！
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="pixel-btn pixel-btn-gold px-3.5 py-2 text-xs"
            title="导入好友分享的 .json Mod 清单并自动比对同步"
          >
            <FileDown size={15} />
            <span>导入分享清单</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="pixel-btn pixel-btn-green px-4 py-2 text-xs"
          >
            <Plus size={15} />
            <span>新建预设方案</span>
          </button>
        </div>
      </div>

      {/* Profiles Grid */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {settings.profiles.map((profile) => {
          const isActive = profile.id === settings.activeProfileId;
          const folderFull = env?.gamePath
            ? `${env.gamePath}${env.platform === "windows" ? "\\" : "/"}${profile.folderName}`
            : profile.folderName;

          return (
            <div
              key={profile.id}
              className="wood-panel flex flex-col justify-between gap-3 p-4"
              style={{
                borderColor: isActive ? "var(--grass-green)" : "var(--wood-border)",
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md"
                    style={{
                      backgroundColor: "var(--parchment-soft)",
                      border: "2px solid var(--wood-border)",
                    }}
                  >
                    <ProfileBadgeIcon icon={profile.icon} size={30} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-extrabold">{profile.name}</h3>
                      {isActive && (
                        <span
                          className="rounded px-2 py-0.5 text-[11px] font-bold text-white"
                          style={{ backgroundColor: "var(--grass-green)" }}
                        >
                          当前使用中
                        </span>
                      )}
                    </div>
                    <p
                      className="mt-1 text-xs leading-relaxed"
                      style={{ color: "var(--ink-secondary)" }}
                    >
                      {profile.description || "独立的星露谷 Mod 预设组合"}
                    </p>
                  </div>
                </div>
              </div>

              <div
                className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                style={{ borderColor: "rgba(122, 65, 31, 0.2)" }}
              >
                <span
                  className="pixel-mono text-[11px]"
                  style={{ color: "var(--ink-muted)" }}
                >
                  目录: {profile.folderName}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => onSwitchProfile(profile.id)}
                      className="pixel-btn pixel-btn-green px-3 py-1 text-xs"
                    >
                      <Check size={13} />
                      <span>切换</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openCloneModal(profile)}
                    className="pixel-btn pixel-btn-wood px-2.5 py-1 text-xs"
                    title="一键完整复制此方案的所有 Mod 与 config.json 到独立新方案"
                  >
                    <Copy size={13} />
                    <span>克隆</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportingProfile(profile)}
                    className="pixel-btn pixel-btn-wood px-2.5 py-1 text-xs"
                    title="导出此方案的 Mod 分享清单（不含隐私路径）"
                  >
                    <Share2 size={13} />
                    <span>导出清单</span>
                  </button>

                  {env?.gamePath && (
                    <button
                      type="button"
                      onClick={() => onOpenFolder(folderFull)}
                      className="pixel-btn pixel-btn-wood px-2 py-1 text-xs"
                      title="打开该方案的 Mods 文件夹"
                    >
                      <FolderOpen size={13} />
                    </button>
                  )}

                  {!profile.isDefault && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteFiles(false);
                        setPendingDelete(profile);
                      }}
                      className="pixel-btn pixel-btn-wood px-2 py-1 text-xs hover:!text-[#D94B43]"
                      title="删除该方案"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Profile Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSubmitCreate}
            className="wood-panel w-full max-w-md space-y-4 p-5"
          >
            <h3 className="text-base font-extrabold">新建 Mod 预设方案</h3>

            <div className="space-y-1.5">
              <label className="text-xs font-bold">方案名称</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：SVE 扩展档 / 纯美化档 / 联机档"
                className="w-full rounded-md px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--parchment-soft)",
                  border: "2px solid var(--wood-border)",
                  color: "var(--ink-primary)",
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold">简介备注（可选）</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="写一句备注，方便区分这套 Mod 用于哪个存档"
                className="w-full rounded-md px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--parchment-soft)",
                  border: "2px solid var(--wood-border)",
                  color: "var(--ink-primary)",
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold">选择像素图标</label>
              <div className="grid grid-cols-4 gap-2">
                {ICON_CHOICES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setIcon(c.id)}
                    className="flex cursor-pointer flex-col items-center gap-1 rounded-md p-2 text-[11px] font-bold"
                    style={{
                      backgroundColor:
                        icon === c.id
                          ? "var(--parchment-hover)"
                          : "var(--parchment-soft)",
                      border: `2px solid ${
                        icon === c.id ? "var(--grass-green)" : "var(--wood-border)"
                      }`,
                    }}
                  >
                    <ProfileBadgeIcon icon={c.id} size={24} />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="pixel-btn pixel-btn-wood px-4 py-1.5 text-xs"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={creating || !name.trim()}
                className="pixel-btn pixel-btn-green px-4 py-1.5 text-xs"
              >
                {creating ? "创建中..." : "创建方案"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Clone Profile Modal */}
      {cloningSource && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSubmitClone}
            className="wood-panel w-full max-w-md space-y-4 p-5"
          >
            <div>
              <h3 className="text-base font-extrabold">
                一键克隆方案「{cloningSource.name}」
              </h3>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                将完整复制原方案中的所有 Mod 文件、启停状态与{" "}
                <span className="pixel-mono font-bold">config.json</span> 配置到独立新目录，原方案不受任何影响。
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold">新方案名称</label>
              <input
                type="text"
                required
                value={cloneName}
                onChange={(e) => setCloneName(e.target.value)}
                placeholder="例如：好友联机测试档"
                className="w-full rounded-md px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--parchment-soft)",
                  border: "2px solid var(--wood-border)",
                  color: "var(--ink-primary)",
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold">简介备注（可选）</label>
              <input
                type="text"
                value={cloneDesc}
                onChange={(e) => setCloneDesc(e.target.value)}
                className="w-full rounded-md px-3 py-2 text-sm outline-none"
                style={{
                  backgroundColor: "var(--parchment-soft)",
                  border: "2px solid var(--wood-border)",
                  color: "var(--ink-primary)",
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold">选择像素图标</label>
              <div className="grid grid-cols-4 gap-2">
                {ICON_CHOICES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCloneIcon(c.id)}
                    className="flex cursor-pointer flex-col items-center gap-1 rounded-md p-2 text-[11px] font-bold"
                    style={{
                      backgroundColor:
                        cloneIcon === c.id
                          ? "var(--parchment-hover)"
                          : "var(--parchment-soft)",
                      border: `2px solid ${
                        cloneIcon === c.id ? "var(--grass-green)" : "var(--wood-border)"
                      }`,
                    }}
                  >
                    <ProfileBadgeIcon icon={c.id} size={24} />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={switchAfterClone}
                onChange={(e) => setSwitchAfterClone(e.target.checked)}
              />
              <span>克隆完成后立即切换到新方案</span>
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={cloning}
                onClick={() => setCloningSource(null)}
                className="pixel-btn pixel-btn-wood px-4 py-1.5 text-xs"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={cloning || !cloneName.trim()}
                className="pixel-btn pixel-btn-green px-4 py-1.5 text-xs"
              >
                {cloning ? "正在复制文件..." : "开始一键克隆"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Export Mod Share List Modal */}
      {exportingProfile && (
        <ExportShareListModal
          profile={exportingProfile}
          onClose={() => setExportingProfile(null)}
          onNotify={onNotify}
        />
      )}

      {/* Import Mod Share List Modal */}
      {showImportModal && (
        <ImportShareListModal
          profiles={settings.profiles}
          initialProfileId={settings.activeProfileId}
          onClose={() => setShowImportModal(false)}
          onApplied={onShareListApplied}
          onOpenExternalUrl={onOpenExternalUrl}
          onNotify={onNotify}
        />
      )}

      {/* Delete Profile Modal */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="wood-panel w-full max-w-md space-y-4 p-5">
            <h3 className="text-base font-extrabold">删除预设方案「{pendingDelete.name}」？</h3>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={deleteFiles}
                onChange={(e) => setDeleteFiles(e.target.checked)}
              />
              <span>
                同时删除磁盘上的 <span className="pixel-mono">{pendingDelete.folderName}</span>{" "}
                文件夹及里面的所有 Mod
              </span>
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="pixel-btn pixel-btn-wood px-4 py-1.5 text-xs"
              >
                取消
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = pendingDelete;
                  setPendingDelete(null);
                  await onDeleteProfile(target.id, deleteFiles);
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
