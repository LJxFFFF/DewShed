export interface ModProfile {
  id: string;
  name: string;
  folderName: string;
  icon: string;
  description: string;
  isDefault: boolean;
}

export interface AppSettings {
  gamePath: string | null;
  activeProfileId: string;
  profiles: ModProfile[];
  theme: "day" | "night";
  backupDir: string | null;
  maxLogSizeMb: number;
  logRotationMode: "rotate" | "truncate";
  maxRotatedLogs: number;
  autoManageLogs: boolean;
  showBeginnerGuide: boolean;
  hiddenSaves: string[];
}

export interface GameEnvironment {
  gamePath: string | null;
  platform: "windows" | "macos" | "linux";
  smapiInstalled: boolean;
  smapiVersion: string | null;
  smapiExecutable: string | null;
  modsPath: string | null;
  savesPath: string | null;
  logPath: string | null;
  detectedCandidates: string[];
}

export interface ModDependency {
  uniqueId: string;
  minimumVersion: string | null;
  isRequired: boolean;
}

export interface ContentPackTarget {
  uniqueId: string;
  minimumVersion: string | null;
}

export interface ModIssue {
  severity: "error" | "warning";
  code: string;
  message: string;
  relatedUniqueId: string | null;
}

export interface ModInfo {
  uniqueId: string;
  name: string;
  author: string;
  version: string;
  description: string;
  minimumApiVersion: string | null;
  entryDll: string | null;
  contentPackFor: ContentPackTarget | null;
  dependencies: ModDependency[];
  updateKeys: string[];
  folderPath: string;
  relativePath: string;
  groupName: string | null;
  enabled: boolean;
  hasConfig: boolean;
  configPath: string | null;
  modType: "csharp" | "content_pack" | "framework" | "unknown";
  issues: ModIssue[];
}

export interface ModScanResult {
  mods: ModInfo[];
  totalCount: number;
  enabledCount: number;
  issueCount: number;
  parseErrors: string[];
}

export interface InstalledModEntry {
  name: string;
  uniqueId: string;
  version: string;
  targetPath: string;
  updatedExisting: boolean;
  preservedConfig: boolean;
}

export interface InstallSummary {
  installed: InstalledModEntry[];
  warnings: string[];
  errors: string[];
}

export interface ModUpdateInfo {
  uniqueId: string;
  installedVersion: string;
  latestVersion: string | null;
  hasUpdate: boolean;
  updateUrl: string | null;
  status: "ok" | "update_available" | "unknown" | "error";
  message: string | null;
}

export interface LogEntry {
  lineNumber: number;
  timestamp: string;
  level: "ERROR" | "WARN" | "INFO" | "ALERT" | "TRACE" | "DEBUG";
  source: string;
  message: string;
}

export interface LogReport {
  logPath: string | null;
  exists: boolean;
  fileSizeBytes: number;
  maxSizeBytes: number;
  rotatedCount: number;
  rotatedTotalBytes: number;
  autoActionNote: string | null;
  errorCount: number;
  warnCount: number;
  totalLines: number;
  entries: LogEntry[];
}

export interface LogMaintenanceResult {
  actionTaken: string;
  message: string;
}

export interface SaveModDependency {
  name: string;
  uniqueIdHint: string;
  riskLevel: "high" | "medium" | "low";
  reason: string;
  activeInCurrentProfile: boolean;
}

export interface FarmerAvatar {
  isMale: boolean;
  skin: number;
  hair: number;
  accessory: number;
  hairColor: string;
  eyeColor: string;
  shirtColor: string;
  shirtIndex: number | null;
  shirtDyeable: boolean;
  hasHat: boolean;
  hatIndex: number | null;
  hatHidesHair: boolean;
  hatName: string | null;
  portraitDataUrl: string | null;
}

export interface SaveFolderInfo {
  name: string;
  path: string;
  modifiedAt: string;
  modifiedTimestamp: number;
  sizeBytes: number;
  farmerName: string | null;
  farmName: string | null;
  farmTypeId: string | null;
  farmTypeLabel: string | null;
  farmerAvatar: FarmerAvatar | null;
  season: string | null;
  day: number | null;
  year: number | null;
  money: number | null;
  playTimeMinutes: number | null;
  gameVersion: string | null;
  hasMainFile: boolean;
  hasSaveGameInfo: boolean;
  hasOldBackup: boolean;
  xmlValid: boolean;
  integrityIssues: string[];
  modRiskLevel: "safe" | "caution" | "danger";
  detectedMods: SaveModDependency[];
  customLocations: string[];
  modDataPrefixes: string[];
}

export interface BackupFileInfo {
  fileName: string;
  path: string;
  saveName: string;
  createdAt: string;
  sizeBytes: number;
}

export interface PerfectionCategory {
  id: string;
  title: string;
  weightPercent: number;
  earnedPercent: number;
  current: number;
  target: number;
  completed: boolean;
  detailText: string;
}

export interface NamedCheckItem {
  id: string;
  label: string;
  hint: string;
  completed: boolean;
}

export interface MonsterSlayerProgress {
  id: string;
  label: string;
  killed: number;
  target: number;
  completed: boolean;
}

export interface VillagerFriendStatus {
  id: string;
  nameZh: string;
  hearts: number;
  targetHearts: number;
  points: number;
  maxed: boolean;
}

export interface SkillLevelInfo {
  id: string;
  label: string;
  level: number;
  mastered: boolean;
}

export interface SavePerfectionReport {
  totalPercent: number;
  rawPercent: number;
  farmPerfect: boolean;
  perfectionWaivers: number;
  totalMoneyEarned: number;
  daysPlayed: number;
  categories: PerfectionCategory[];
  obelisks: NamedCheckItem[];
  stardrops: NamedCheckItem[];
  monsterGoals: MonsterSlayerProgress[];
  skills: SkillLevelInfo[];
  masteryCount: number;
  unmaxedFriends: VillagerFriendStatus[];
  maxedFriendsCount: number;
  totalFriendsCount: number;
}

export type NavTab = "mods" | "profiles" | "logs" | "backups" | "settings" | "guide";

export interface ToastItem {
  id: string;
  type: "success" | "error" | "info" | "warning";
  title: string;
  detail?: string;
}
