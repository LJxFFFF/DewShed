import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import type {
  AppSettings,
  BackupFileInfo,
  BatchToggleResult,
  GameEnvironment,
  InstallSummary,
  LogMaintenanceResult,
  LogReport,
  ModProfile,
  ModScanResult,
  ModUpdateInfo,
  ProfileCloneResult,
  ProfileShareList,
  SaveFolderInfo,
  SavePerfectionReport,
  ShareListApplyResult,
  ShareListImportPreview,
} from "../types/mod";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

const DEMO_SETTINGS: AppSettings = {
  gamePath: "D:\\SteamLibrary\\steamapps\\common\\Stardew Valley",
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
    {
      id: "sve",
      name: "SVE 大型扩展档",
      folderName: "Mods-sve",
      icon: "stardrop",
      description: "星露谷物语扩展 + 东斯卡普独立配置，与原版互不冲突",
      isDefault: false,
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
  modMeta: {
    "pathoschild.contentpatcher": {
      aliasZh: "内容替换底座",
      tags: ["必装前置"],
    },
    "bouhm.npcmaplocations": {
      aliasZh: "大地图村民位置",
      tags: ["体验优化", "联机兼容"],
    },
  },
};

const DEMO_ENV: GameEnvironment = {
  gamePath: DEMO_SETTINGS.gamePath,
  platform: "windows",
  smapiInstalled: true,
  smapiVersion: "4.1.10",
  smapiExecutable: "D:\\SteamLibrary\\steamapps\\common\\Stardew Valley\\StardewModdingAPI.exe",
  modsPath: "D:\\SteamLibrary\\steamapps\\common\\Stardew Valley\\Mods",
  savesPath: "C:\\Users\\Farmer\\AppData\\Roaming\\StardewValley\\Saves",
  logPath: "C:\\Users\\Farmer\\AppData\\Roaming\\StardewValley\\ErrorLogs\\SMAPI-latest.txt",
  detectedCandidates: ["D:\\SteamLibrary\\steamapps\\common\\Stardew Valley"],
};

const DEMO_SCAN: ModScanResult = {
  totalCount: 4,
  enabledCount: 3,
  issueCount: 1,
  parseErrors: [],
  mods: [
    {
      uniqueId: "Pathoschild.ContentPatcher",
      name: "Content Patcher",
      author: "Pathoschild",
      version: "2.4.4",
      description: "绝大多数美化包、剧情扩展和地图 Mod 必需的核心内容替换框架。",
      minimumApiVersion: "4.0.0",
      entryDll: "ContentPatcher.dll",
      contentPackFor: null,
      dependencies: [],
      updateKeys: ["Nexus:1915"],
      folderPath: "D:\\SteamLibrary\\steamapps\\common\\Stardew Valley\\Mods\\ContentPatcher",
      relativePath: "ContentPatcher",
      groupName: null,
      enabled: true,
      hasConfig: true,
      configPath: "D:\\SteamLibrary\\steamapps\\common\\Stardew Valley\\Mods\\ContentPatcher\\config.json",
      modType: "framework",
      issues: [],
    },
    {
      uniqueId: "Bouhm.NPCMapLocations",
      name: "NPC Map Locations (村民地图位置)",
      author: "Bouhm",
      version: "3.2.0",
      description: "在大地图上实时显示所有村民头像位置，找人送礼和交任务更省心，完全不破坏原版平衡。",
      minimumApiVersion: "4.0.0",
      entryDll: "NPCMapLocations.dll",
      contentPackFor: null,
      dependencies: [
        { uniqueId: "spacechase0.GenericModConfigMenu", minimumVersion: null, isRequired: false },
      ],
      updateKeys: ["Nexus:239"],
      folderPath: "D:\\SteamLibrary\\steamapps\\common\\Stardew Valley\\Mods\\NPCMapLocations",
      relativePath: "NPCMapLocations",
      groupName: null,
      enabled: true,
      hasConfig: true,
      configPath: "D:\\SteamLibrary\\steamapps\\common\\Stardew Valley\\Mods\\NPCMapLocations\\config.json",
      modType: "csharp",
      issues: [],
    },
    {
      uniqueId: "spacechase0.GenericModConfigMenu",
      name: "Generic Mod Config Menu",
      author: "spacechase0",
      version: "1.14.0",
      description: "在星露谷游戏标题界面和设置菜单中直接可视化调节各个 Mod 的参数。",
      minimumApiVersion: "4.0.0",
      entryDll: "GenericModConfigMenu.dll",
      contentPackFor: null,
      dependencies: [],
      updateKeys: ["Nexus:5098"],
      folderPath: "D:\\SteamLibrary\\steamapps\\common\\Stardew Valley\\Mods\\.GenericModConfigMenu",
      relativePath: ".GenericModConfigMenu",
      groupName: null,
      enabled: false,
      hasConfig: false,
      configPath: null,
      modType: "framework",
      issues: [],
    },
    {
      uniqueId: "Farmer.EarthyRecolour",
      name: "DaisyNiko's Earthy Recolour",
      author: "DaisyNiko",
      version: "1.4.3",
      description: "温柔护眼的柔和大地色调地图美化包，让鹈鹕镇像水彩绘本一样舒适。",
      minimumApiVersion: "4.0.0",
      entryDll: null,
      contentPackFor: { uniqueId: "Pathoschild.ContentPatcher", minimumVersion: "2.0.0" },
      dependencies: [
        { uniqueId: "spacechase0.GenericModConfigMenu", minimumVersion: null, isRequired: true },
      ],
      updateKeys: ["Nexus:5255"],
      folderPath: "D:\\SteamLibrary\\steamapps\\common\\Stardew Valley\\Mods\\EarthyRecolour",
      relativePath: "EarthyRecolour",
      groupName: null,
      enabled: true,
      hasConfig: true,
      configPath: "D:\\SteamLibrary\\steamapps\\common\\Stardew Valley\\Mods\\EarthyRecolour\\config.json",
      modType: "content_pack",
      issues: [
        {
          severity: "error",
          code: "disabled_dependency",
          message: "所需前置 Mod「Generic Mod Config Menu」已安装但未启用",
          relatedUniqueId: "spacechase0.GenericModConfigMenu",
        },
      ],
    },
  ],
};

export const api = {
  async getAppVersion(): Promise<string> {
    if (!isTauriRuntime()) return "0.1.2";
    try {
      return await getVersion();
    } catch {
      return "0.1.2";
    }
  },

  async getSettings(): Promise<AppSettings> {
    if (!isTauriRuntime()) return structuredClone(DEMO_SETTINGS);
    return invoke<AppSettings>("get_settings");
  },

  async saveSettings(settings: AppSettings): Promise<AppSettings> {
    if (!isTauriRuntime()) return settings;
    return invoke<AppSettings>("save_app_settings", { settings });
  },

  async getEnvironment(): Promise<GameEnvironment> {
    if (!isTauriRuntime()) return structuredClone(DEMO_ENV);
    return invoke<GameEnvironment>("get_environment");
  },

  async setGamePath(path: string): Promise<GameEnvironment> {
    if (!isTauriRuntime()) return { ...DEMO_ENV, gamePath: path };
    return invoke<GameEnvironment>("set_game_path", { path });
  },

  async scanActiveMods(): Promise<ModScanResult> {
    if (!isTauriRuntime()) return structuredClone(DEMO_SCAN);
    return invoke<ModScanResult>("scan_active_mods");
  },

  async toggleModEnabled(folderPath: string, enable: boolean): Promise<string> {
    if (!isTauriRuntime()) return folderPath;
    return invoke<string>("toggle_mod_enabled", { folderPath, enable });
  },

  async batchToggleModsEnabled(
    relativePaths: string[],
    enable: boolean,
  ): Promise<BatchToggleResult> {
    if (!isTauriRuntime()) {
      return { changedCount: relativePaths.length, skippedCount: 0, errors: [] };
    }
    return invoke<BatchToggleResult>("batch_toggle_mods_enabled", {
      relativePaths,
      enable,
    });
  },

  async deleteModFolder(folderPath: string): Promise<void> {
    if (!isTauriRuntime()) return;
    return invoke<void>("delete_mod_folder", { folderPath });
  },

  async installMods(paths: string[]): Promise<InstallSummary> {
    if (!isTauriRuntime()) {
      return { installed: [], warnings: ["当前为浏览器预览模式，请在桌面端使用安装功能"], errors: [] };
    }
    return invoke<InstallSummary>("install_mods", { paths });
  },

  async readModConfig(configPath: string): Promise<Record<string, unknown>> {
    if (!isTauriRuntime()) {
      return { ShowMinimap: true, ShowVillagerNames: true, ShowQuests: true, MapScale: 1 };
    }
    return invoke<Record<string, unknown>>("read_mod_config", { configPath });
  },

  async writeModConfig(configPath: string, config: Record<string, unknown>): Promise<void> {
    if (!isTauriRuntime()) return;
    return invoke<void>("write_mod_config", { configPath, config });
  },

  async checkUpdates(): Promise<ModUpdateInfo[]> {
    if (!isTauriRuntime()) {
      return [
        {
          uniqueId: "Bouhm.NPCMapLocations",
          installedVersion: "3.2.0",
          latestVersion: "3.3.1",
          hasUpdate: true,
          updateUrl: "https://www.nexusmods.com/stardewvalley/mods/239",
          status: "update_available",
          message: null,
        },
      ];
    }
    return invoke<ModUpdateInfo[]>("check_updates");
  },

  async switchProfile(profileId: string): Promise<AppSettings> {
    if (!isTauriRuntime()) return { ...DEMO_SETTINGS, activeProfileId: profileId };
    return invoke<AppSettings>("switch_profile", { profileId });
  },

  async createProfile(name: string, description: string, icon: string): Promise<ModProfile> {
    if (!isTauriRuntime()) {
      return {
        id: name.toLowerCase(),
        name,
        folderName: `Mods-${name}`,
        icon,
        description,
        isDefault: false,
      };
    }
    return invoke<ModProfile>("create_new_profile", { name, description, icon });
  },

  async cloneProfile(
    sourceProfileId: string,
    name: string,
    description: string,
    icon: string,
  ): Promise<ProfileCloneResult> {
    if (!isTauriRuntime()) {
      return {
        profile: {
          id: `${sourceProfileId}-copy`,
          name,
          folderName: `Mods-${sourceProfileId}-copy`,
          icon,
          description,
          isDefault: false,
        },
        copiedFiles: 12,
        copiedBytes: 245_760,
      };
    }
    return invoke<ProfileCloneResult>("clone_existing_profile", {
      sourceProfileId,
      name,
      description,
      icon,
    });
  },

  async buildProfileShareList(
    profileId: string,
    includeDisabled: boolean,
  ): Promise<ProfileShareList> {
    if (!isTauriRuntime()) {
      return {
        format: "dewshed-modlist",
        schemaVersion: 1,
        exportedAt: "2026-12-28 15:00",
        appVersion: "0.1.2",
        profileName: "默认农场 (Mods)",
        profileDescription: "预览分享清单",
        profileIcon: "shed",
        mods: DEMO_SCAN.mods
          .filter((m) => includeDisabled || m.enabled)
          .map((m) => ({
            uniqueId: m.uniqueId,
            name: m.name,
            author: m.author,
            version: m.version,
            enabled: m.enabled,
            modType: m.modType,
            updateKeys: m.updateKeys,
            downloadUrl: `https://smapi.io/mods#${m.uniqueId}`,
            aliasZh: DEMO_SETTINGS.modMeta[m.uniqueId.toLowerCase()]?.aliasZh || "",
            tags: DEMO_SETTINGS.modMeta[m.uniqueId.toLowerCase()]?.tags || [],
          })),
      };
    }
    return invoke<ProfileShareList>("build_profile_share_list", {
      profileId,
      includeDisabled,
    });
  },

  async exportProfileShareListFile(
    profileId: string,
    includeDisabled: boolean,
    destPath: string,
  ): Promise<ProfileShareList> {
    if (!isTauriRuntime()) {
      return api.buildProfileShareList(profileId, includeDisabled);
    }
    return invoke<ProfileShareList>("export_profile_share_list_file", {
      profileId,
      includeDisabled,
      destPath,
    });
  },

  async previewShareListImport(
    targetProfileId: string,
    source: { filePath?: string; rawJson?: string },
  ): Promise<ShareListImportPreview> {
    if (!isTauriRuntime()) {
      const list = await api.buildProfileShareList(targetProfileId, true);
      return {
        list,
        targetProfileId,
        targetProfileName: "默认农场 (Mods)",
        matchedCount: list.mods.length,
        mismatchCount: 0,
        copyableCount: 0,
        missingCount: 0,
        extraEnabledCount: 0,
        extraEnabledNames: [],
        items: list.mods.map((entry) => ({
          entry,
          status: "matched",
          installedVersion: entry.version,
          installedEnabled: entry.enabled,
          copySourceProfileName: null,
        })),
      };
    }
    return invoke<ShareListImportPreview>("preview_share_list_import", {
      targetProfileId,
      filePath: source.filePath ?? null,
      rawJson: source.rawJson ?? null,
    });
  },

  async applyShareListImport(params: {
    targetProfileId: string;
    list: ProfileShareList;
    copyFromOtherProfiles: boolean;
    syncStates: boolean;
    disableExtras: boolean;
    importMeta: boolean;
  }): Promise<ShareListApplyResult> {
    if (!isTauriRuntime()) {
      return {
        copiedCount: 0,
        enabledCount: 0,
        disabledCount: 0,
        metaUpdatedCount: 0,
        missingCount: 0,
        warnings: [],
      };
    }
    return invoke<ShareListApplyResult>("apply_share_list_import_to_profile", params);
  },

  async pickSaveShareListPath(defaultFileName: string): Promise<string | null> {
    if (!isTauriRuntime()) return null;
    const selected = await save({
      title: "导出 DewShed Mod 分享清单 (.json)",
      defaultPath: defaultFileName,
      filters: [{ name: "DewShed 分享清单", extensions: ["json"] }],
    });
    return typeof selected === "string" ? selected : null;
  },

  async pickOpenShareListPath(): Promise<string | null> {
    if (!isTauriRuntime()) return null;
    const selected = await open({
      multiple: false,
      title: "选择要导入的 DewShed Mod 分享清单 (.json)",
      filters: [{ name: "DewShed 分享清单", extensions: ["json"] }],
    });
    return typeof selected === "string" ? selected : null;
  },

  async removeProfile(profileId: string, deleteFiles: boolean): Promise<AppSettings> {
    if (!isTauriRuntime()) return DEMO_SETTINGS;
    return invoke<AppSettings>("remove_profile", { profileId, deleteFiles });
  },

  async launchGame(): Promise<string> {
    if (!isTauriRuntime()) return "预览模式：将通过 SMAPI 启动星露谷物语";
    return invoke<string>("launch_game");
  },

  async openFolder(path: string): Promise<void> {
    if (!isTauriRuntime()) return;
    return invoke<void>("open_folder", { path });
  },

  async openExternalUrl(url: string): Promise<void> {
    if (!isTauriRuntime()) {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    await openUrl(url);
  },

  async pickDirectory(title: string): Promise<string | null> {
    if (!isTauriRuntime()) return null;
    const selected = await open({ directory: true, multiple: false, title });
    return typeof selected === "string" ? selected : null;
  },

  async pickModArchives(): Promise<string[]> {
    if (!isTauriRuntime()) return [];
    const selected = await open({
      multiple: true,
      title: "选择要安装的 Mod 压缩包 (.zip / .7z / .rar)",
      filters: [{ name: "Mod 压缩包", extensions: ["zip", "7z", "rar"] }],
    });
    if (!selected) return [];
    return Array.isArray(selected) ? selected : [selected];
  },

  async pickModFolder(): Promise<string[]> {
    if (!isTauriRuntime()) return [];
    const selected = await open({
      directory: true,
      multiple: true,
      title: "选择已解压的 Mod 文件夹",
    });
    if (!selected) return [];
    return Array.isArray(selected) ? selected : [selected];
  },

  async getSmapiLog(): Promise<LogReport> {
    if (!isTauriRuntime()) {
      return {
        logPath: DEMO_ENV.logPath,
        exists: true,
        fileSizeBytes: 145_200,
        maxSizeBytes: 5 * 1024 * 1024,
        rotatedCount: 1,
        rotatedTotalBytes: 2_310_000,
        autoActionNote: null,
        errorCount: 1,
        warnCount: 1,
        totalLines: 3,
        entries: [
          {
            lineNumber: 1,
            timestamp: "19:45:01",
            level: "INFO",
            source: "SMAPI",
            message: "SMAPI 4.1.10 with Stardew Valley 1.6.15 on Microsoft Windows 11",
          },
          {
            lineNumber: 2,
            timestamp: "19:45:03",
            level: "WARN",
            source: "Content Patcher",
            message: "Some mod uses an older format version.",
          },
          {
            lineNumber: 3,
            timestamp: "19:45:04",
            level: "ERROR",
            source: "SMAPI",
            message: "Skipped mod 'Earthy Recolour' because required dependency 'Generic Mod Config Menu' is disabled.",
          },
        ],
      };
    }
    return invoke<LogReport>("get_smapi_log");
  },

  async clearSmapiLog(): Promise<LogMaintenanceResult> {
    if (!isTauriRuntime()) {
      return { actionTaken: "cleared", message: "预览模式：已清空日志" };
    }
    return invoke<LogMaintenanceResult>("clear_smapi_log");
  },

  async cleanupRotatedLogs(): Promise<LogMaintenanceResult> {
    if (!isTauriRuntime()) {
      return { actionTaken: "cleaned_archives", message: "预览模式：已清理旧归档日志" };
    }
    return invoke<LogMaintenanceResult>("cleanup_rotated_logs");
  },

  async listSaveFolders(): Promise<SaveFolderInfo[]> {
    if (!isTauriRuntime()) {
      return [
        {
          name: "StarlightFarm_382910412",
          path: "C:\\Users\\Farmer\\AppData\\Roaming\\StardewValley\\Saves\\StarlightFarm_382910412",
          modifiedAt: "2026-12-27 18:20",
          modifiedTimestamp: 1798366800,
          sizeBytes: 3_420_192,
          farmerName: "阿星",
          farmName: "星光",
          farmTypeId: "MeadowlandsFarm",
          farmTypeLabel: "草原农场",
          farmerAvatar: {
            isMale: false,
            skin: 1,
            hair: 18,
            accessory: -1,
            hairColor: "#B85C38",
            eyeColor: "#3D7A5A",
            shirtColor: "#5A86C8",
            shirtIndex: 0,
            shirtDyeable: false,
            hasHat: true,
            hatIndex: 0,
            hatHidesHair: false,
            hatName: "Straw Hat",
            portraitDataUrl: null,
          },
          season: "秋季",
          day: 14,
          year: 3,
          money: 285400,
          playTimeMinutes: 4920,
          gameVersion: "1.6.15",
          hasMainFile: true,
          hasSaveGameInfo: true,
          hasOldBackup: true,
          xmlValid: true,
          integrityIssues: [],
          modRiskLevel: "danger",
          detectedMods: [
            {
              name: "Stardew Valley Expanded (SVE 扩展)",
              uniqueIdHint: "FlashShifter.StardewValleyExpandedCP",
              riskLevel: "high",
              reason: "存档中包含 SVE 专属地图和剧情数据，用无 Mod 或不含 SVE 的方案打开极易闪退或损坏存档！",
              activeInCurrentProfile: false,
            },
          ],
          customLocations: ["Custom_BlueMoonVineyard", "Custom_GrandpasShed"],
          modDataPrefixes: ["FlashShifter.StardewValleyExpandedCP"],
        },
      ];
    }
    return invoke<SaveFolderInfo[]>("list_save_folders");
  },

  async getSavePerfection(savePath: string): Promise<SavePerfectionReport> {
    if (!isTauriRuntime()) {
      return {
        totalPercent: 86.4,
        rawPercent: 86.4,
        farmPerfect: false,
        perfectionWaivers: 0,
        totalMoneyEarned: 12_540_000,
        daysPlayed: 320,
        categories: [
          {
            id: "shipped",
            title: "售出农作物与采集物",
            weightPercent: 15,
            earnedPercent: 14.2,
            current: 146,
            target: 154,
            completed: false,
            detailText: "146 / 154 种（1.6 原版出货图鉴）",
          },
          {
            id: "obelisks",
            title: "农场方尖碑",
            weightPercent: 4,
            earnedPercent: 4,
            current: 4,
            target: 4,
            completed: true,
            detailText: "4 / 4 座（每座占 1%）",
          },
          {
            id: "gold_clock",
            title: "黄金时钟",
            weightPercent: 10,
            earnedPercent: 10,
            current: 1,
            target: 1,
            completed: true,
            detailText: "已建造（价值 10,000,000g）",
          },
        ],
        obelisks: [
          { id: "Earth Obelisk", label: "土之方尖碑", hint: "传送至深山", completed: true },
          { id: "Water Obelisk", label: "水之方尖碑", hint: "传送至沙滩", completed: true },
          { id: "Desert Obelisk", label: "沙漠方尖碑", hint: "传送至卡利科沙漠", completed: true },
          { id: "Island Obelisk", label: "姜岛方尖碑", hint: "传送至姜岛", completed: true },
        ],
        stardrops: [
          { id: "CF_Fair", label: "星露谷展览会", hint: "秋季 16 日用 2,000 星币兑换", completed: true },
          { id: "CF_Mines", label: "矿井 100 层", hint: "普通矿井第 100 层宝箱获得", completed: true },
        ],
        monsterGoals: [
          { id: "slimes", label: "史莱姆", killed: 1000, target: 1000, completed: true },
          { id: "pepper_rex", label: "霸王喷火龙", killed: 32, target: 50, completed: false },
        ],
        skills: [
          { id: "farming", label: "耕种", level: 10, mastered: true },
          { id: "fishing", label: "钓鱼", level: 10, mastered: true },
          { id: "foraging", label: "采集", level: 10, mastered: true },
          { id: "mining", label: "采矿", level: 10, mastered: false },
          { id: "combat", label: "战斗", level: 10, mastered: false },
        ],
        masteryCount: 3,
        unmaxedFriends: [
          { id: "Kent", nameZh: "肯特", hearts: 7, targetHearts: 10, points: 1850, maxed: false },
        ],
        maxedFriendsCount: 33,
        totalFriendsCount: 34,
      };
    }
    return invoke<SavePerfectionReport>("get_save_perfection", { savePath });
  },

  async listSaveBackups(): Promise<BackupFileInfo[]> {
    if (!isTauriRuntime()) return [];
    return invoke<BackupFileInfo[]>("list_save_backups");
  },

  async createSaveBackup(savePath: string): Promise<BackupFileInfo> {
    if (!isTauriRuntime()) {
      return {
        fileName: "StarlightFarm_20261227.zip",
        path: "backup.zip",
        saveName: "StarlightFarm",
        createdAt: "2026-12-27 20:00:00",
        sizeBytes: 980_000,
      };
    }
    return invoke<BackupFileInfo>("create_save_backup", { savePath });
  },

  async restoreSaveBackup(backupPath: string): Promise<string> {
    if (!isTauriRuntime()) return "预览模式：已模拟恢复";
    return invoke<string>("restore_save_backup", { backupPath });
  },

  async getBackupDir(): Promise<string> {
    if (!isTauriRuntime()) return "C:\\Users\\Farmer\\AppData\\Local\\DewShed\\SaveBackups";
    return invoke<string>("get_backup_dir");
  },
};
