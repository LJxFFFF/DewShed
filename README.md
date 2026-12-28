<p align="center">
  <img src="docs/hero-banner.png" alt="DewShed 星露木屋 Banner" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/LJxFFFF/DewShed/releases">
    <img src="https://img.shields.io/github/v/release/LJxFFFF/DewShed?include_prereleases&style=for-the-badge&color=58A638&label=Release" alt="Release" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-E6A235?style=for-the-badge" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-4B8EC7?style=for-the-badge" alt="Cross Platform" />
  <img src="https://img.shields.io/badge/Built%20With-Tauri%20v2%20%2B%20React%20%2B%20Rust-8454C7?style=for-the-badge" alt="Tauri v2" />
</p>

<p align="center">
  <b>DewShed（星露木屋）</b> 是一款专为《星露谷物语》玩家打造的<b>像素暖木风、跨平台、小白友好</b> Mod 管理工具。<br/>
  基于 <b>Tauri v2 + React + Tailwind CSS + Rust</b> 构建，安装包仅约 <b>3 ~ 5 MB</b>，开箱即用，告别繁琐的手动解压、前缀改名和找报错！
</p>

---

## 🖼️ 界面预览

<p align="center">
  <img src="docs/ui-preview.svg" alt="DewShed 暖木像素界面示意图" width="100%" />
</p>

> 💡 内置 **「晴日牧场」** 与 **「萤火夏夜」** 两套像素暖木主题，左下角一键切换。

---

## ✨ 核心功能亮点

| 功能模块 | 解决的痛点与特性 |
| :--- | :--- |
| **🌱 新手零门槛引导** | 内置「小白 3 步快速上手」进度卡、「新手必装推荐清单」与左侧完整 **图文使用说明**，第一次装 Mod 也能 3 分钟开玩。 |
| **📦 拖拽免解压安装** | 直接把 `.zip` / `.7z` 压缩包或文件夹拖进窗口，自动识别多层嵌套目录与大型多子 Mod 合集（如 SVE）；**覆盖更新旧 Mod 时自动保留你的 `config.json`**。 |
| **🧩 依赖体检与中文标签** | 宽松解析带注释 / 尾逗号 / BOM 头及旧版对象格式的 `manifest.json`；支持给 Mod 添加**中文备注**与**自定义标签分类**，并支持**批量勾选一键启停 / 批量打标签**；缺失前置直达搜索，已停用前置支持 **一键启用**。 |
| **🗂️ 多玩法方案与分享清单** | 基于 SMAPI 原生 `--mods-path` 参数彻底隔离多套方案；支持**方案一键克隆**（完整复制 Mod 与 `config.json`），以及**导入/导出脱敏 Mod 分享清单**（自动生成官方下载链接、跨方案一键复制已有 Mod、联机严格对齐启停状态）。 |
| **🐔 存档管理与完美度追踪** | 实时读取并按最近游玩时间倒序排列，还原**游戏原版像素农夫头像**、**农场类型**、日期、时长、金币与 XML 完整性；内置 **1.6 齐先生完美度详情弹框**（11 项完整进度与未完成清单）；扫描存档扩展依赖并预警，支持 **一键快照备份/恢复** 及 **无损隐藏废弃坏档**。 |
| **📋 日志诊断与自动轮转** | 高亮解析 `SMAPI-latest.txt` 报错与警告；默认仅展示最新 100 条并自动滚动到底部、按需向上加载更早记录；支持 **一键清空** 与按体积上限（默认 5 MB）**自动轮转归档 / 精简**。 |
| **✨ 查更新 & 调参数** | 调用 SMAPI 官方 v3.0 公开接口批量检测 Mod 更新；提供可视化表单 / JSON 源码双模式 `config.json` 编辑器。 |
| **🖥️ 原生三端跨平台** | 完整适配 **Windows**（Steam 注册表 & 多盘符 VDF / GOG / Xbox）、**macOS**（Apple Silicon & Intel）与 **Linux / Steam Deck**（含 Flatpak Steam）。 |

---

## 🚀 新手 4 步快速上手

<p align="center">
  <img src="docs/workflow-diagram.svg" alt="DewShed 新手 4 步上手流程图" width="100%" />
</p>

### 1. 下载 DewShed
前往 [GitHub Releases](https://github.com/LJxFFFF/DewShed/releases) 下载对应系统的安装包：
- **Windows**：`DewShed_x.x.x_x64-setup.exe` 或 `.msi`
- **macOS**：`DewShed_x.x.x_aarch64.dmg`（M 系列芯片）或 `x64.dmg`（Intel 芯片）
  > 🍎 **macOS 首次打开提示**：因免费开源项目未购买苹果开发者签名，首次打开如提示「Apple 无法验证……」，点「完成」后前往 **系统设置 → 隐私与安全性 → 仍要打开**，或在终端执行一次 `xattr -cr /Applications/DewShed.app` 即可正常使用。
- **Linux / Steam Deck**：`.AppImage` 或 `.deb`

### 2. 装好 Mod 底座（SMAPI）
首次玩 Mod 只需安装一次 [SMAPI](https://smapi.io/)：
- **Windows**：解压后双击 `install on Windows.bat`，按提示输入 `1` 回车两次。
- **macOS**：解压后运行 `install on macOS.command`。
- **Linux / Steam Deck**：解压后运行 `./install on Linux.sh`。

### 3. 拖入 Mod 压缩包
去 [Nexus Mods 星露谷专区](https://www.nexusmods.com/stardewvalley) 下载 `.zip` / `.7z` 压缩包（**不用手动解压**），直接拖进 DewShed 窗口即可自动安装整理。

### 4. 点击右上角绿色「启动星露谷」
确认 Mod 卡片没有红字缺失前置后，直接点击绿色启动按钮开玩！

---

## 🛡️ 存档与 Mod 兼容性速查

装过 Mod 的存档能否用不含 Mod 的方案打开？DewShed 的「存档管理」会自动为你扫描提示，核心规则如下：

| 风险等级 | 典型 Mod 类型 | 不带该 Mod 启动存档的影响 |
| :--- | :--- | :--- |
| **🟢 低风险** | 人物立绘、大地色地图美化、UI 信息提示、移速辅助等 | 通常**安全**，外观或功能恢复原版。 |
| **🟡 中风险** | 新增作物、家具、机器、自定义物品（SpaceCore / Json Assets 等） | 物品可能变成**红叉错误物品**；误进时**切勿睡觉保存**，直接退游戏即可。 |
| **🔴 高风险** | 大型地图 / 新 NPC / 自定义农场地形扩展（如 SVE、RSV、东斯卡普） | **极易闪退或坏档**！务必使用独立「玩法方案」，并在尝试前于「存档管理」点击一键备份。 |

---

## 🛠️ 本地开发与构建

### 环境要求
- [Node.js](https://nodejs.org/) 20+ / 22 LTS
- [Rust](https://rustup.rs/) (`stable`)
- 平台原生依赖：
  - **Windows**：Visual Studio C++ Build Tools + Edge WebView2（Win10/11 已内置）
  - **macOS**：Xcode Command Line Tools (`xcode-select --install`)
  - **Linux (Ubuntu/Debian)**：
    ```bash
    sudo apt-get install -y libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev patchelf
    ```

### 常用命令
```bash
# 1. 安装前端依赖
npm install

# 2. 启动桌面端开发模式（热重载）
npm run tauri dev

# 3. 运行 Rust 后端单元测试（20 项核心覆盖）
cargo test --manifest-path src-tauri/Cargo.toml

# 4. 打包当前平台正式安装包
npm run tauri build

# 5. 发新版时一键同步全项目版本号（如 0.1.1）
npm run bump 0.1.1
```

### 仓库目录结构（源码与依赖分离）
```text
dewshed/
├── src/                     # React + TypeScript + Tailwind v4 前端源码
├── src-tauri/
│   ├── src/                 # Rust 跨平台后端（SMAPI 发现/安装/更新/日志/存档体检）
│   ├── icons/               # Windows / macOS / Linux 像素小屋全套图标
│   ├── capabilities/        # Tauri v2 安全权限声明
│   ├── Cargo.toml           # Rust 依赖清单
│   └── tauri.conf.json      # Tauri 应用与打包配置
├── docs/                    # README 示意图与流程图素材
├── assets/                  # 原始像素图标素材 (1024x1024)
├── .github/workflows/       # GitHub Actions 三端自动发布流水线
├── LICENSE                  # MIT 开源许可证
└── README.md
```

---

## 🗺️ 后续迭代计划（Roadmap）

当前为 **v0.1.1 版本**，后续将持续打磨：
- [x] Mod 中文备注、自定义标签分类与批量启停
- [x] 玩法方案一键克隆与导入/导出 Mod 分享清单
- [ ] Nexus Mods 联动（Mod 封面预览与 `nxm://` 协议一键安装）
- [ ] 多语言支持（简体中文 / 繁體中文 / English）
- [ ] 应用内版本更新提醒

欢迎提 [Issue](https://github.com/LJxFFFF/DewShed/issues) 或 Pull Request 一起把星露木屋做得更好！

---

## 📄 开源协议

本项目基于 **[MIT License](LICENSE)** 开源，你可以自由使用、修改与分发。

> *Stardew Valley is a trademark of ConcernedApe LLC. DewShed is an unofficial community tool and is not affiliated with ConcernedApe.*
