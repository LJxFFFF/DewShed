import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { api, isTauriRuntime } from "./api/tauri";
import type {
  AppSettings,
  BackupFileInfo,
  GameEnvironment,
  LogReport,
  ModInfo,
  ModScanResult,
  ModUpdateInfo,
  NavTab,
  SaveFolderInfo,
  ToastItem,
} from "./types/mod";
import { Sidebar } from "./components/Sidebar";
import { HeaderBanner } from "./components/HeaderBanner";
import { ModListView } from "./components/ModListView";
import { ConfigEditorModal } from "./components/ConfigEditorModal";
import { ProfilesView } from "./components/ProfilesView";
import { LogsView } from "./components/LogsView";
import { BackupsView } from "./components/BackupsView";
import { SettingsView } from "./components/SettingsView";
import { GuideView } from "./components/GuideView";
import { DropOverlay } from "./components/DropOverlay";
import { ToastContainer } from "./components/ToastContainer";

const INITIAL_SETTINGS: AppSettings = {
  gamePath: null,
  activeProfileId: "default",
  profiles: [
    {
      id: "default",
      name: "默认农场 (Mods)",
      folderName: "Mods",
      icon: "shed",
      description: "星露谷游戏默认的 Mods 目录，开箱即用",
      isDefault: true,
    },
  ],
  theme: "day",
  backupDir: null,
  maxLogSizeMb: 5,
  logRotationMode: "rotate",
  maxRotatedLogs: 3,
  autoManageLogs: true,
  showBeginnerGuide: true,
  hiddenSaves: [],
};

const EMPTY_SCAN: ModScanResult = {
  mods: [],
  totalCount: 0,
  enabledCount: 0,
  issueCount: 0,
  parseErrors: [],
};

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>("mods");
  const [settings, setSettings] = useState<AppSettings>(INITIAL_SETTINGS);
  const [env, setEnv] = useState<GameEnvironment | null>(null);
  const [scan, setScan] = useState<ModScanResult>(EMPTY_SCAN);
  const [updatesMap, setUpdatesMap] = useState<Record<string, ModUpdateInfo>>({});
  const [logReport, setLogReport] = useState<LogReport | null>(null);
  const [saves, setSaves] = useState<SaveFolderInfo[]>([]);
  const [backups, setBackups] = useState<BackupFileInfo[]>([]);
  const [backupDir, setBackupDir] = useState<string>("");
  const [appVersion, setAppVersion] = useState<string>("0.1.1");

  const [loadingMods, setLoadingMods] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [lastSavesCheckedAt, setLastSavesCheckedAt] = useState<string | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [busyFolder, setBusyFolder] = useState<string | null>(null);
  const [draggingOver, setDraggingOver] = useState(false);
  const [editingConfigMod, setEditingConfigMod] = useState<ModInfo | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (type: ToastItem["type"], title: string, detail?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, detail }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4800);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", settings.theme);
  }, [settings.theme]);

  const refreshBackups = useCallback(
    async (manual = false) => {
      setLoadingBackups(true);
      const started = Date.now();
      try {
        const [s, b, dir] = await Promise.all([
          api.listSaveFolders(),
          api.listSaveBackups(),
          api.getBackupDir(),
        ]);
        // Keep spinner visibly smooth on manual click so user gets unmistakable feedback
        if (manual) {
          const elapsed = Date.now() - started;
          if (elapsed < 420) {
            await new Promise((r) => window.setTimeout(r, 420 - elapsed));
          }
        }
        setSaves(s);
        setBackups(b);
        setBackupDir(dir);
        const nowStr = new Date().toLocaleTimeString("zh-CN", { hour12: false });
        setLastSavesCheckedAt(nowStr);
        if (manual) {
          pushToast(
            "success",
            "存档体检完成",
            `已重新扫描 ${s.length} 个存档，并比对当前方案 Mod 兼容性`,
          );
        }
      } catch (e) {
        if (manual) {
          pushToast("error", "存档体检失败", String(e));
        }
      } finally {
        setLoadingBackups(false);
      }
    },
    [pushToast],
  );

  const refreshCore = useCallback(async () => {
    setLoadingMods(true);
    try {
      const [loadedSettings, loadedEnv] = await Promise.all([
        api.getSettings(),
        api.getEnvironment(),
      ]);
      setSettings(loadedSettings);
      setEnv(loadedEnv);
      const scanned = await api.scanActiveMods();
      setScan(scanned);
      // Keep save Mod-compatibility badges synced with active profile mods
      refreshBackups();
    } catch (e) {
      pushToast("error", "扫描 Mod 失败", String(e));
    } finally {
      setLoadingMods(false);
    }
  }, [pushToast, refreshBackups]);

  const refreshLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const report = await api.getSmapiLog();
      setLogReport(report);
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    refreshCore();
    refreshLogs();
    api.getAppVersion().then(setAppVersion).catch(() => {});
  }, [refreshCore, refreshLogs]);

  // Real-time refresh when switching to Save Management or Logs tabs
  const lastLiveRefreshRef = useRef<number>(0);
  useEffect(() => {
    if (activeTab === "backups") {
      refreshBackups();
    } else if (activeTab === "logs") {
      refreshLogs();
    }
  }, [activeTab, refreshBackups, refreshLogs]);

  // Real-time refresh when window regains focus (e.g. right after exiting Stardew Valley)
  useEffect(() => {
    const handleFocus = () => {
      const now = Date.now();
      if (now - lastLiveRefreshRef.current < 2500) return;
      lastLiveRefreshRef.current = now;
      refreshBackups();
      refreshLogs();
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [refreshBackups, refreshLogs]);

  const updateSettingsPatch = useCallback(
    async (patch: Partial<AppSettings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      try {
        await api.saveSettings(next);
      } catch (e) {
        pushToast("error", "保存设置失败", String(e));
      }
    },
    [settings, pushToast],
  );

  const installPaths = useCallback(
    async (paths: string[]) => {
      if (paths.length === 0) return;
      try {
        const res = await api.installMods(paths);
        if (res.installed.length > 0) {
          const updatedCount = res.installed.filter((m) => m.updatedExisting).length;
          const preservedCount = res.installed.filter((m) => m.preservedConfig).length;
          const names = res.installed.map((m) => m.name).slice(0, 3).join("、");
          const suffix = res.installed.length > 3 ? ` 等 ${res.installed.length} 个 Mod` : "";
          const extra =
            updatedCount > 0
              ? `（含 ${updatedCount} 个覆盖更新${preservedCount > 0 ? `，已保留 ${preservedCount} 份 config.json` : ""}）`
              : "";
          pushToast("success", `成功收纳进星露木屋！`, `${names}${suffix}${extra}`);
          setActiveTab("mods");
        }
        for (const warn of res.warnings) {
          pushToast("warning", "安装提醒", warn);
        }
        for (const err of res.errors) {
          pushToast("error", "安装未完成", err);
        }
        await refreshCore();
      } catch (e) {
        pushToast("error", "安装失败", String(e));
      }
    },
    [pushToast, refreshCore],
  );

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | null = null;
    getCurrentWebview()
      .onDragDropEvent((event) => {
        if (event.payload.type === "over" || event.payload.type === "enter") {
          setDraggingOver(true);
        } else if (event.payload.type === "leave") {
          setDraggingOver(false);
        } else if (event.payload.type === "drop") {
          setDraggingOver(false);
          installPaths(event.payload.paths);
        }
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, [installPaths]);

  const handleToggleTheme = async () => {
    const nextTheme: "day" | "night" = settings.theme === "day" ? "night" : "day";
    await updateSettingsPatch({ theme: nextTheme });
  };

  const handleToggleBeginnerGuide = async () => {
    const next = !settings.showBeginnerGuide;
    await updateSettingsPatch({ showBeginnerGuide: next });
    if (next) setActiveTab("mods");
  };

  const handleUpdateLogSettings = async (
    patch: Partial<
      Pick<
        AppSettings,
        "maxLogSizeMb" | "logRotationMode" | "maxRotatedLogs" | "autoManageLogs"
      >
    >,
  ) => {
    await updateSettingsPatch(patch);
    await refreshLogs();
    pushToast("success", "日志维护策略已更新");
  };

  const handleClearLog = async () => {
    try {
      const res = await api.clearSmapiLog();
      await refreshLogs();
      pushToast("success", "日志已清空", res.message);
    } catch (e) {
      pushToast("error", "清空日志失败", String(e));
    }
  };

  const handleCleanupRotated = async () => {
    try {
      const res = await api.cleanupRotatedLogs();
      await refreshLogs();
      pushToast("success", "归档清理完成", res.message);
    } catch (e) {
      pushToast("error", "清理归档失败", String(e));
    }
  };

  const handleToggleMod = async (mod: ModInfo) => {
    setBusyFolder(mod.folderPath);
    try {
      await api.toggleModEnabled(mod.folderPath, !mod.enabled);
      await refreshCore();
    } catch (e) {
      pushToast("error", "切换状态失败", String(e));
    } finally {
      setBusyFolder(null);
    }
  };

  const handleEnableByUniqueId = async (uniqueId: string) => {
    const target = scan.mods.find(
      (m) => m.uniqueId.toLowerCase() === uniqueId.toLowerCase() && !m.enabled,
    );
    if (!target) {
      pushToast("warning", "未找到对应前置 Mod", uniqueId);
      return;
    }
    await handleToggleMod(target);
    pushToast("success", `已启用前置 Mod`, target.name);
  };

  const handleDeleteMod = async (mod: ModInfo) => {
    setBusyFolder(mod.folderPath);
    try {
      await api.deleteModFolder(mod.folderPath);
      pushToast("info", "已移除 Mod", mod.name);
      await refreshCore();
    } catch (e) {
      pushToast("error", "删除失败", String(e));
    } finally {
      setBusyFolder(null);
    }
  };

  const handleCheckUpdates = async () => {
    setCheckingUpdates(true);
    try {
      const results = await api.checkUpdates();
      const map: Record<string, ModUpdateInfo> = {};
      for (const item of results) {
        map[item.uniqueId.toLowerCase()] = item;
      }
      setUpdatesMap(map);
      const count = results.filter((r) => r.hasUpdate).length;
      if (count > 0) {
        pushToast("warning", `发现 ${count} 个 Mod 有新版本`, "点击卡片上的金色版本徽章可直达下载页");
      } else {
        pushToast("success", "全部 Mod 都是最新版本！", `已检查 ${results.length} 个 Mod`);
      }
    } catch (e) {
      pushToast("error", "检查更新失败", String(e));
    } finally {
      setCheckingUpdates(false);
    }
  };

  const handleLaunchGame = async () => {
    setLaunching(true);
    try {
      const msg = await api.launchGame();
      pushToast("success", "正在启动星露谷物语...", msg);
    } catch (e) {
      pushToast("error", "启动游戏失败", String(e));
    } finally {
      setLaunching(false);
    }
  };

  const handleSwitchProfile = async (profileId: string) => {
    try {
      const updated = await api.switchProfile(profileId);
      setSettings(updated);
      setUpdatesMap({});
      await refreshCore();
      const chosen = updated.profiles.find((p) => p.id === profileId);
      pushToast("success", "已切换玩法方案", chosen?.name || profileId);
    } catch (e) {
      pushToast("error", "切换方案失败", String(e));
    }
  };

  const handleCreateProfile = async (name: string, description: string, icon: string) => {
    try {
      const created = await api.createProfile(name, description, icon);
      await refreshCore();
      pushToast("success", "已创建新玩法方案", `${created.name} (${created.folderName})`);
    } catch (e) {
      pushToast("error", "创建方案失败", String(e));
    }
  };

  const handleDeleteProfile = async (profileId: string, deleteFiles: boolean) => {
    try {
      const updated = await api.removeProfile(profileId, deleteFiles);
      setSettings(updated);
      await refreshCore();
      pushToast("info", "已删除玩法方案");
    } catch (e) {
      pushToast("error", "删除方案失败", String(e));
    }
  };

  const handlePickGamePath = async () => {
    const dir = await api.pickDirectory("选择星露谷物语 (Stardew Valley) 安装目录");
    if (!dir) return;
    try {
      const nextEnv = await api.setGamePath(dir);
      setEnv(nextEnv);
      await refreshCore();
      pushToast("success", "游戏目录已更新", nextEnv.gamePath || dir);
    } catch (e) {
      pushToast("error", "设置目录失败", String(e));
    }
  };

  const handleSelectCandidate = async (path: string) => {
    try {
      const nextEnv = await api.setGamePath(path);
      setEnv(nextEnv);
      await refreshCore();
      pushToast("success", "已切换游戏目录", path);
    } catch (e) {
      pushToast("error", "切换目录失败", String(e));
    }
  };

  const handlePickArchives = async () => {
    const paths = await api.pickModArchives();
    await installPaths(paths);
  };

  const handlePickFolders = async () => {
    const paths = await api.pickModFolder();
    await installPaths(paths);
  };

  const handleOpenFolder = async (path: string) => {
    try {
      await api.openFolder(path);
    } catch (e) {
      pushToast("error", "无法打开文件夹", String(e));
    }
  };

  const handleOpenExternalUrl = async (url: string) => {
    try {
      await api.openExternalUrl(url);
    } catch (e) {
      pushToast("error", "无法打开链接", String(e));
    }
  };

  const handleToggleHideSave = async (saveName: string, hide: boolean) => {
    const current = settings.hiddenSaves ?? [];
    const next = hide
      ? Array.from(new Set([...current, saveName]))
      : current.filter((n) => n !== saveName);
    await updateSettingsPatch({ hiddenSaves: next });
    pushToast(
      "info",
      hide ? "已隐藏该存档" : "已恢复显示该存档",
      hide
        ? "原存档文件未被修改，已静音其错误提示（可在底部折叠栏随时恢复显示）"
        : saveName,
    );
  };

  const handleCreateBackup = async (savePath: string) => {
    try {
      const info = await api.createSaveBackup(savePath);
      await refreshBackups();
      pushToast("success", "存档备份成功", info.fileName);
    } catch (e) {
      pushToast("error", "存档备份失败", String(e));
    }
  };

  const handleRestoreBackup = async (backupPath: string) => {
    try {
      const msg = await api.restoreSaveBackup(backupPath);
      await refreshBackups();
      pushToast("success", "恢复完成", msg);
    } catch (e) {
      pushToast("error", "恢复失败", String(e));
    }
  };

  const updateCount = useMemo(
    () => Object.values(updatesMap).filter((u) => u.hasUpdate).length,
    [updatesMap],
  );

  const saveRiskCount = useMemo(() => {
    const hidden = new Set(settings.hiddenSaves ?? []);
    return saves.filter((s) => !hidden.has(s.name) && s.modRiskLevel === "danger")
      .length;
  }, [saves, settings.hiddenSaves]);

  const activeProfileName = useMemo(
    () =>
      settings.profiles.find((p) => p.id === settings.activeProfileId)?.name ||
      "默认农场",
    [settings.profiles, settings.activeProfileId],
  );

  return (
    <div className="stardew-backdrop flex h-screen w-screen overflow-hidden">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        modCount={scan.totalCount}
        issueCount={scan.issueCount}
        logErrorCount={logReport?.errorCount ?? 0}
        saveRiskCount={saveRiskCount}
        theme={settings.theme}
        onToggleTheme={handleToggleTheme}
        platform={env?.platform ?? "windows"}
        appVersion={appVersion}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <HeaderBanner
          env={env}
          settings={settings}
          checkingUpdates={checkingUpdates}
          launching={launching}
          updateCount={updateCount}
          onSwitchProfile={handleSwitchProfile}
          onManageProfiles={() => setActiveTab("profiles")}
          onCheckUpdates={handleCheckUpdates}
          onLaunchGame={handleLaunchGame}
          onInstallClick={handlePickArchives}
          onGoSettings={() => setActiveTab("settings")}
          onToggleBeginnerGuide={handleToggleBeginnerGuide}
        />

        <main className="flex-1 overflow-y-auto p-5">
          {activeTab === "mods" && (
            <ModListView
              env={env}
              scan={scan}
              updatesMap={updatesMap}
              loading={loadingMods}
              busyFolder={busyFolder}
              showBeginnerGuide={settings.showBeginnerGuide}
              onDismissBeginnerGuide={() =>
                updateSettingsPatch({ showBeginnerGuide: false })
              }
              onRefresh={refreshCore}
              onToggleMod={handleToggleMod}
              onEnableByUniqueId={handleEnableByUniqueId}
              onOpenConfig={setEditingConfigMod}
              onOpenFolder={handleOpenFolder}
              onDeleteMod={handleDeleteMod}
              onPickArchives={handlePickArchives}
              onPickFolders={handlePickFolders}
              onPickGamePath={handlePickGamePath}
              onLaunchGame={handleLaunchGame}
              onGoBackups={() => setActiveTab("backups")}
              onOpenExternalUrl={handleOpenExternalUrl}
            />
          )}

          {activeTab === "profiles" && (
            <ProfilesView
              settings={settings}
              env={env}
              onSwitchProfile={handleSwitchProfile}
              onCreateProfile={handleCreateProfile}
              onDeleteProfile={handleDeleteProfile}
              onOpenFolder={handleOpenFolder}
            />
          )}

          {activeTab === "logs" && (
            <LogsView
              report={logReport}
              settings={settings}
              loading={loadingLogs}
              onRefresh={refreshLogs}
              onClearLog={handleClearLog}
              onCleanupRotated={handleCleanupRotated}
              onUpdateLogSettings={handleUpdateLogSettings}
              onCopied={() => pushToast("success", "已复制报错摘要到剪贴板")}
            />
          )}

          {activeTab === "backups" && (
            <BackupsView
              saves={saves}
              hiddenSaves={settings.hiddenSaves ?? []}
              backups={backups}
              backupDir={backupDir}
              activeProfileName={activeProfileName}
              loading={loadingBackups}
              lastCheckedAt={lastSavesCheckedAt}
              onRefresh={refreshBackups}
              onToggleHideSave={handleToggleHideSave}
              onCreateBackup={handleCreateBackup}
              onRestoreBackup={handleRestoreBackup}
              onOpenFolder={handleOpenFolder}
            />
          )}

          {activeTab === "settings" && (
            <SettingsView
              env={env}
              settings={settings}
              scan={scan}
              appVersion={appVersion}
              onPickGamePath={handlePickGamePath}
              onSelectCandidate={handleSelectCandidate}
              onRefreshEnv={refreshCore}
              onToggleTheme={handleToggleTheme}
              onOpenFolder={handleOpenFolder}
              onOpenExternalUrl={handleOpenExternalUrl}
              onDiagnosticsCopied={() =>
                pushToast("success", "已复制脱敏诊断信息", "不含本地路径与隐私，可直接用于问题反馈")
              }
            />
          )}

          {activeTab === "guide" && (
            <GuideView
              onNavigateTab={setActiveTab}
              onOpenExternalUrl={handleOpenExternalUrl}
              onPickArchives={handlePickArchives}
            />
          )}
        </main>
      </div>

      {editingConfigMod && (
        <ConfigEditorModal
          mod={editingConfigMod}
          onClose={() => setEditingConfigMod(null)}
          onSaved={(name) =>
            pushToast("success", "配置已保存", `${name} 的 config.json 已更新`)
          }
          onError={(msg) => pushToast("error", "配置出错", msg)}
        />
      )}

      <DropOverlay visible={draggingOver} />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default App;
