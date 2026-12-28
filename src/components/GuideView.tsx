import React, { useState } from "react";
import {
  ArrowRight,
  ArrowUpCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FolderOpen,
  HelpCircle,
  Play,
  Settings2,
  ShieldCheck,
  Sparkles,
  Upload,
  Wrench,
} from "lucide-react";
import type { NavTab } from "../types/mod";
import {
  ChickenIcon,
  JunimoIcon,
  ParsnipIcon,
  ShedIcon,
  SlimeWarningIcon,
  StardropIcon,
  WoodenChestIcon,
} from "./PixelIcons";

interface GuideViewProps {
  onNavigateTab: (tab: NavTab) => void;
  onOpenExternalUrl: (url: string) => void;
  onPickArchives: () => void;
}

const FAQ_ITEMS = [
  {
    q: "以后玩 Mod 版，是从 Steam 点开始，还是从 DewShed 点开始？",
    a: "直接点 DewShed 右上角的绿色「启动星露谷」按钮就行！DewShed 会自动带好你当前选中的玩法方案启动 SMAPI，不需要手动折腾 Steam 启动参数；正常情况下 Steam 成就和云存档也会照常生效。",
  },
  {
    q: "下载的 Mod 压缩包需要我自己先解压吗？",
    a: "完全不用！.zip 和 .7z 格式直接拖进 DewShed 窗口就会自动解包，还会智能剥离多余的嵌套文件夹。只有少数 .rar 格式如果在当前系统无法自动解压，再手动解压出文件夹后把整个文件夹拖进来即可。",
  },
  {
    q: "更新旧版 Mod 时，我之前调好的配置会丢吗？",
    a: "不会！当你把新版 Mod 拖进窗口覆盖旧版时，DewShed 会根据 UniqueID 自动识别旧目录，提前把里面的 config.json 保护起来，装完新版后再原样放回。",
  },
  {
    q: "想暂时关掉某个 Mod 测试一下，需要删掉重装吗？",
    a: "不需要删除！只要把卡片右上角的绿色开关拨到关闭（灰色），DewShed 会用 SMAPI 原生规则在文件夹名前加一个英文句点 . 让游戏临时忽略它，设置和文件都完整保留，随时一键再开启。",
  },
  {
    q: "游戏闪退、黑框报红字，或者新装的 Mod 进游戏没变化怎么办？",
    a: "先看「我的 Mod 库」里有没有红色异常提示（通常是缺少前置 Mod 或前置未启用，按卡片提示一键修复即可）；如果还有问题，点左侧「日志诊断」筛选「报错」，点「复制报错摘要」就能快速定位或发给社区求助。",
  },
];

export const GuideView: React.FC<GuideViewProps> = ({
  onNavigateTab,
  onOpenExternalUrl,
  onPickArchives,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-6">
      {/* Hero Banner */}
      <div className="wood-panel space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md"
              style={{
                backgroundColor: "#34568A",
                border: "3px solid var(--wood-highlight)",
                boxShadow: "0 3px 0 var(--wood-border-dark)",
              }}
            >
              <ShedIcon size={42} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <BookOpen size={18} style={{ color: "var(--wood-highlight)" }} />
                <h2 className="text-xl font-extrabold">DewShed · 星露木屋图文使用说明</h2>
              </div>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                专为第一次给《星露谷物语》装 Mod 的新手准备——不用懂代码，跟着下面 4 张图解一步步来，几分钟就能开启全新的二周目牧场生活！
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab("mods")}
            className="pixel-btn pixel-btn-green px-4 py-2 text-xs"
          >
            <Play size={13} fill="currentColor" />
            <span>回到我的 Mod 库</span>
          </button>
        </div>

        {/* Quick Jump Directory Pills */}
        <div className="flex flex-wrap gap-2 pt-1">
          {[
            ["guide-step-1", "① 安装 SMAPI 底座"],
            ["guide-step-2", "② 拖拽安装 Mod"],
            ["guide-step-3", "③ 看懂 Mod 卡片"],
            ["guide-step-4", "④ 玩法方案与防坏档"],
            ["guide-faq", "⑤ 常见问题 FAQ"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => scrollToSection(id)}
              className="pixel-btn pixel-btn-wood px-3 py-1 text-xs"
            >
              {label}
            </button>
          ))}
        </div>

        {/* 4-Step Visual Overview Strip */}
        <div className="grid grid-cols-2 gap-2.5 pt-1 sm:grid-cols-4">
          {[
            { num: "1", title: "装好底座", sub: "安装一次 SMAPI", icon: <ParsnipIcon size={24} /> },
            { num: "2", title: "拖入压缩包", sub: "无需手动解压", icon: <WoodenChestIcon size={24} /> },
            { num: "3", title: "检查无红字", sub: "一键补齐前置", icon: <JunimoIcon size={24} color="green" /> },
            { num: "4", title: "绿色按钮启动", sub: "直接进游戏开玩", icon: <StardropIcon size={24} /> },
          ].map((item) => (
            <div
              key={item.num}
              className="wood-panel-soft flex items-center gap-2.5 px-3 py-2.5"
            >
              <span className="shrink-0">{item.icon}</span>
              <div className="min-w-0">
                <div className="text-xs font-extrabold">
                  {item.num}. {item.title}
                </div>
                <div className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                  {item.sub}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* STEP 1: Install SMAPI */}
      <section id="guide-step-1" className="wood-panel space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <StepBadge num="1" />
            <div>
              <h3 className="text-base font-extrabold">第一步：安装 Mod 底座（SMAPI）</h3>
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                只需安装一次，它是让星露谷能够加载所有 Mod 的官方社区引擎
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenExternalUrl("https://smapi.io/")}
            className="pixel-btn pixel-btn-gold px-3 py-1.5 text-xs"
          >
            <ExternalLink size={13} />
            <span>前往 SMAPI 官网</span>
          </button>
        </div>

        {/* Visual Flowchart Illustration */}
        <div
          className="rounded-lg p-4"
          style={{
            backgroundColor: "var(--parchment-soft)",
            border: "2px dashed var(--wood-border)",
          }}
        >
          <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <DiagramBox
              title="1. 下载 SMAPI 压缩包"
              desc="打开 smapi.io，点击页面中央的 Download SMAPI 按钮并解压到任意空文件夹。"
              badge="SMAPI-4.x.x.zip"
            />
            <FlowArrow />
            <DiagramBox
              title="2. 运行对应系统脚本"
              desc="Windows 双击 install on Windows.bat；macOS 运行 .command；Linux 运行 .sh。弹窗里按提示输入 1 并回车即可。"
              badge="按两次 1 + 回车"
            />
            <FlowArrow />
            <DiagramBox
              title="3. 回到星露木屋确认"
              desc="回到本软件点「重新检测」，顶部出现绿色状态条即代表底座安装大功告成！"
              badge="● SMAPI 已就绪"
              badgeGreen
            />
          </div>
        </div>

        <p className="text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
          💡 <strong>如果软件没有自动找到游戏目录：</strong>去左侧「环境与设置」，点击游戏安装目录右侧的绿色{" "}
          <strong>「更换目录」</strong> 按钮，选中你的 <span className="pixel-mono font-bold">&lt;Steam库&gt;/steamapps/common/Stardew Valley</span>（macOS 选 <span className="pixel-mono">Stardew Valley.app</span>）即可。
        </p>
      </section>

      {/* STEP 2: Download & Drag-Drop Install Mods */}
      <section id="guide-step-2" className="wood-panel space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <StepBadge num="2" />
            <div>
              <h3 className="text-base font-extrabold">第二步：下载并拖拽安装 Mod（无需手动解压！）</h3>
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                去网站下好压缩包，直接往星露木屋窗口一丢就完事
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onOpenExternalUrl("https://www.nexusmods.com/stardewvalley")
              }
              className="pixel-btn pixel-btn-wood px-3 py-1.5 text-xs"
            >
              <ExternalLink size={13} />
              <span>逛 Nexus Mods</span>
            </button>
            <button
              type="button"
              onClick={onPickArchives}
              className="pixel-btn pixel-btn-green px-3 py-1.5 text-xs"
            >
              <Upload size={13} />
              <span>现在选包安装</span>
            </button>
          </div>
        </div>

        {/* Illustrated Drag-and-Drop Mockup */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Left Mockup: How to Download */}
          <div className="wood-panel-soft space-y-2.5 p-4">
            <div className="text-xs font-extrabold">🌐 在 Mod 网站怎么下载？</div>
            <div
              className="space-y-2 rounded-md p-3 text-xs"
              style={{
                backgroundColor: "var(--parchment)",
                border: "2px solid var(--wood-border)",
              }}
            >
              <div className="flex items-center justify-between border-b pb-1.5" style={{ borderColor: "rgba(122,65,31,0.2)" }}>
                <span className="font-extrabold">示例：NPC Map Locations（村民地图）</span>
                <span className="rounded bg-[#E6A235] px-1.5 py-0.5 text-[10px] font-bold text-[#3d1f0a]">
                  Files 标签页
                </span>
              </div>
              <div className="space-y-1 text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                <div>1. 免费注册登录 Nexus Mods，点进喜欢的 Mod 页面</div>
                <div>
                  2. 切到 <strong>FILES</strong> 页，找到 Main Files 点击{" "}
                  <span
                    className="rounded px-1.5 py-0.5 font-bold"
                    style={{ backgroundColor: "var(--grass-green)", color: "#fff" }}
                  >
                    MANUAL DOWNLOAD
                  </span>
                </div>
                <div>3. 选择 <strong>Slow Download（免费下载）</strong>，拿到 `.zip` 压缩包</div>
                <div>4. 顺手看一眼页面上的 <strong>Requirements</strong>，有标注必需的前置 Mod 也一起下载</div>
              </div>
            </div>
          </div>

          {/* Right Mockup: Drag into DewShed */}
          <div className="wood-panel-soft flex flex-col justify-between space-y-2.5 p-4">
            <div className="text-xs font-extrabold">📦 拖进 DewShed 窗口自动整理</div>
            <div
              className="flex flex-col items-center justify-center gap-2 rounded-md p-4 text-center"
              style={{
                backgroundColor: "var(--parchment)",
                border: "2.5px dashed var(--honey-gold)",
              }}
            >
              <div className="flex items-center gap-3">
                <span
                  className="pixel-mono rounded px-2 py-1 text-[11px] font-bold"
                  style={{
                    backgroundColor: "var(--parchment-soft)",
                    border: "1.5px solid var(--wood-border)",
                  }}
                >
                  NPCMapLocations.zip
                </span>
                <ArrowRight size={16} style={{ color: "var(--honey-gold-dark)" }} />
                <ShedIcon size={34} />
              </div>
              <div className="text-xs font-extrabold">松手自动解包进 &lt;游戏目录&gt;/Mods</div>
              <div className="flex flex-wrap justify-center gap-1.5 text-[10px] font-bold">
                <span className="rounded bg-black/10 px-2 py-0.5">自动去掉多余嵌套层</span>
                <span className="rounded bg-black/10 px-2 py-0.5">支持 SVE 多子包合集</span>
                <span className="rounded bg-black/10 px-2 py-0.5">更新自动保留 config.json</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STEP 3: Anatomy of a Mod Card (Pure Demo Mockup, Zero Local Info!) */}
      <section id="guide-step-3" className="wood-panel space-y-4 p-5">
        <div className="flex items-center gap-2.5">
          <StepBadge num="3" />
          <div>
            <h3 className="text-base font-extrabold">第三步：一张图看懂 Mod 卡片与异常排错</h3>
            <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
              下面是一张示例卡片（不含任何真实本机数据），标出了每个按钮的用法
            </p>
          </div>
        </div>

        {/* Mock Annotated Mod Card */}
        <div
          className="rounded-lg p-4 space-y-3"
          style={{
            backgroundColor: "var(--parchment-soft)",
            border: "2px solid var(--wood-border)",
          }}
        >
          <div
            className="wood-panel space-y-2.5 p-4"
            style={{ borderColor: "var(--berry-red)" }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold">Earthy Recolour（大地色美化示例）</span>
                  <span
                    className="pixel-mono rounded px-1.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: "var(--parchment-soft)",
                      border: "1px solid var(--wood-border)",
                    }}
                  >
                    v1.4.3
                  </span>
                  <span
                    className="rounded px-2 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: "rgba(88, 166, 56, 0.18)",
                      color: "var(--grass-green)",
                    }}
                  >
                    🎨 美化/内容包 <CalloutNum n="1" />
                  </span>
                  <span
                    className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: "var(--honey-gold)",
                      color: "#3d1f0a",
                    }}
                  >
                    <ArrowUpCircle size={11} /> 新版 v1.5.0 <CalloutNum n="2" />
                  </span>
                </div>
                <div className="pixel-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                  作者: ExampleAuthor · Example.EarthyRecolour
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <CalloutNum n="3" />
                <div
                  className="flex h-6 w-11 items-center justify-end rounded-md p-0.5"
                  style={{
                    backgroundColor: "var(--grass-green)",
                    border: "2px solid var(--grass-green-dark)",
                  }}
                >
                  <span
                    className="block h-4 w-4 rounded-sm bg-[#FFFDF6]"
                    style={{ border: "1.5px solid var(--wood-border-dark)" }}
                  />
                </div>
              </div>
            </div>

            {/* Mock Warning Banner */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: "rgba(217, 75, 67, 0.14)",
                border: "1.5px solid var(--berry-red)",
                color: "var(--berry-red)",
              }}
            >
              <span className="flex items-center gap-1.5">
                <SlimeWarningIcon size={16} />
                <span>所需前置 Mod「Content Patcher」已安装但未启用</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="pixel-btn pixel-btn-green pointer-events-none px-2 py-0.5 text-[11px]">
                  <Wrench size={11} /> 一键启用前置
                </span>
                <CalloutNum n="4" />
              </span>
            </div>

            {/* Mock Footer */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-t pt-2"
              style={{ borderColor: "rgba(122, 65, 31, 0.2)" }}
            >
              <span className="pixel-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                📁 EarthyRecolour
              </span>
              <div className="flex items-center gap-1.5">
                <span className="pixel-btn pixel-btn-wood pointer-events-none px-2 py-0.5 text-[11px]">
                  <Settings2 size={12} /> 调参数
                </span>
                <span className="pixel-btn pixel-btn-wood pointer-events-none px-2 py-0.5 text-[11px]">
                  <FolderOpen size={12} /> 文件夹
                </span>
                <CalloutNum n="5" />
              </div>
            </div>
          </div>

          {/* Callout Legend */}
          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            <LegendItem
              n="1"
              title="分类标签"
              desc="「🧩 基础底座」是前置框架建议常开；「⚡ 玩法功能」改玩法；「🎨 美化/内容包」改画面或加剧情。"
            />
            <LegendItem
              n="2"
              title="金色新版徽章"
              desc="点顶部「查更新」后，有新版的 Mod 会亮起金色徽章，点击即可直达官方页面下载新版。"
            />
            <LegendItem
              n="3"
              title="无损启停开关"
              desc="绿色为启用、灰色为停用。不想要某个 Mod 时先关开关测试，不必删文件。"
            />
            <LegendItem
              n="4"
              title="前置报错一键修"
              desc="如果前置装了但没开，点「一键启用前置」秒修；如果没装，点「查找下载前置」直达搜索页。"
            />
            <LegendItem
              n="5"
              title="可视化调参数 & 文件夹"
              desc="进过一次游戏生成 config.json 后，点「调参数」可用可视化开关改数值，不用手改代码。"
            />
          </div>
        </div>
      </section>

      {/* STEP 4: Profiles & Save Safety */}
      <section id="guide-step-4" className="wood-panel space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <StepBadge num="4" />
            <div>
              <h3 className="text-base font-extrabold">第四步：多玩法方案切换 & 存档防坏档指南</h3>
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                通关原版档和大型扩展档分开管理，放心折腾不怕坏档！
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab("profiles")}
              className="pixel-btn pixel-btn-wood px-3 py-1.5 text-xs"
            >
              去配玩法方案
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("backups")}
              className="pixel-btn pixel-btn-green px-3 py-1.5 text-xs"
            >
              <ShieldCheck size={13} />
              <span>去存档管理备份</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {/* Multi-profile illustration */}
          <div className="wood-panel-soft space-y-2.5 p-4 text-xs">
            <div className="flex items-center gap-2 font-extrabold">
              <Sparkles size={15} style={{ color: "var(--honey-gold-dark)" }} />
              <span>为什么推荐建多个「玩法方案」？</span>
            </div>
            <p className="leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              不同方案对应游戏目录下彼此独立的文件夹，互不污染：
            </p>
            <div className="space-y-2">
              <div
                className="flex items-center justify-between rounded px-3 py-2"
                style={{
                  backgroundColor: "var(--parchment)",
                  border: "1.5px solid var(--grass-green)",
                }}
              >
                <span className="flex items-center gap-2 font-bold">
                  <ShedIcon size={18} /> 原版微美化档
                </span>
                <span className="pixel-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                  &lt;游戏目录&gt;/Mods
                </span>
              </div>
              <div
                className="flex items-center justify-between rounded px-3 py-2"
                style={{
                  backgroundColor: "var(--parchment)",
                  border: "1.5px solid var(--stardrop-purple)",
                }}
              >
                <span className="flex items-center gap-2 font-bold">
                  <StardropIcon size={18} /> SVE 大型扩展档
                </span>
                <span className="pixel-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                  &lt;游戏目录&gt;/Mods-sve
                </span>
              </div>
            </div>
            <p className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
              在窗口左上角下拉框一键切换后，直接点「启动星露谷」，SMAPI 会自动只加载该方案里的 Mod！
            </p>
          </div>

          {/* Save protection illustration */}
          <div className="wood-panel-soft space-y-2.5 p-4 text-xs">
            <div className="flex items-center gap-2 font-extrabold">
              <ChickenIcon size={18} />
              <span>保护你珍贵的通关存档（3 条铁律）</span>
            </div>
            <ul className="space-y-2 leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#46962C]" />
                <span>
                  <strong>装大型扩展前先点备份</strong>：去左侧「存档管理」给通关档点一下「立即备份」，随时可一键还原。
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#46962C]" />
                <span>
                  <strong>留意存档红灯预警</strong>：装过 SVE / 里奇赛德村 / 自定义农场地图的存档，请务必在启用对应扩展的方案下打开，切勿无 Mod 强开并睡觉保存。
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#46962C]" />
                <span>
                  <strong>旧坏档可无损隐藏</strong>：如果有 Steam 云同步反复拉回来的废弃坏档，在「存档管理」点「隐藏」即可静音报错且不动原文件。
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* STEP 5: FAQ */}
      <section id="guide-faq" className="wood-panel space-y-3 p-5">
        <div className="flex items-center gap-2.5">
          <HelpCircle size={20} style={{ color: "var(--wood-highlight)" }} />
          <h3 className="text-base font-extrabold">常见问题 FAQ</h3>
        </div>

        <div className="space-y-2">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className="wood-panel-soft overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-extrabold"
                >
                  <span>Q{idx + 1}. {item.q}</span>
                  {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
                {isOpen && (
                  <div
                    className="border-t px-3.5 py-2.5 text-xs leading-relaxed"
                    style={{
                      backgroundColor: "var(--parchment)",
                      borderColor: "rgba(122, 65, 31, 0.2)",
                      color: "var(--ink-secondary)",
                    }}
                  >
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

const StepBadge: React.FC<{ num: string }> = ({ num }) => (
  <span
    className="pixel-mono flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-sm font-extrabold text-white"
    style={{
      backgroundColor: "var(--grass-green)",
      border: "2px solid var(--grass-green-dark)",
      boxShadow: "0 2px 0 var(--grass-green-dark)",
    }}
  >
    {num}
  </span>
);

const FlowArrow: React.FC = () => (
  <div className="hidden justify-center md:flex" style={{ color: "var(--wood-highlight)" }}>
    <ArrowRight size={20} />
  </div>
);

const DiagramBox: React.FC<{
  title: string;
  desc: string;
  badge: string;
  badgeGreen?: boolean;
}> = ({ title, desc, badge, badgeGreen }) => (
  <div
    className="flex h-full flex-col justify-between gap-2 rounded-md p-3"
    style={{
      backgroundColor: "var(--parchment)",
      border: "2px solid var(--wood-border)",
    }}
  >
    <div>
      <div className="text-xs font-extrabold">{title}</div>
      <p className="mt-1 text-[11px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
        {desc}
      </p>
    </div>
    <div>
      <span
        className="pixel-mono inline-block rounded px-2 py-0.5 text-[10px] font-bold"
        style={
          badgeGreen
            ? { backgroundColor: "var(--grass-green)", color: "#fff" }
            : {
                backgroundColor: "var(--parchment-soft)",
                border: "1px solid var(--wood-border)",
                color: "var(--ink-primary)",
              }
        }
      >
        {badge}
      </span>
    </div>
  </div>
);

const CalloutNum: React.FC<{ n: string }> = ({ n }) => (
  <span
    className="pixel-mono inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-extrabold"
    style={{
      backgroundColor: "var(--wood-border)",
      color: "#FFF4DC",
    }}
  >
    {n}
  </span>
);

const LegendItem: React.FC<{ n: string; title: string; desc: string }> = ({
  n,
  title,
  desc,
}) => (
  <div className="flex items-start gap-2 rounded p-2" style={{ backgroundColor: "var(--parchment)" }}>
    <span className="mt-0.5 shrink-0">
      <CalloutNum n={n} />
    </span>
    <div>
      <span className="font-extrabold">{title}：</span>
      <span style={{ color: "var(--ink-secondary)" }}>{desc}</span>
    </div>
  </div>
);
