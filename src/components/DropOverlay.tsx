import React from "react";
import { ShedIcon, WoodenChestIcon } from "./PixelIcons";

interface DropOverlayProps {
  visible: boolean;
}

export const DropOverlay: React.FC<DropOverlayProps> = ({ visible }) => {
  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px]">
      <div
        className="wood-panel flex flex-col items-center gap-4 px-12 py-10 text-center"
        style={{
          borderWidth: "4px",
          borderColor: "var(--honey-gold)",
        }}
      >
        <div className="flex items-end gap-3">
          <WoodenChestIcon size={40} />
          <ShedIcon size={64} className="animate-junimo-hop" />
          <WoodenChestIcon size={40} />
        </div>
        <h2 className="text-xl font-extrabold">松手把 Mod 放进星露木屋！</h2>
        <p className="max-w-sm text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
          自动识别嵌套文件夹与多子 Mod 合集，更新旧 Mod 时自动保留你的{" "}
          <span className="pixel-mono font-bold">config.json</span>
        </p>
      </div>
    </div>
  );
};
