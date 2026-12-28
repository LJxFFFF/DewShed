import React from "react";
import appIconUrl from "../assets/app-icon.png";
import type { FarmerAvatar } from "../types/mod";

interface IconProps {
  size?: number;
  className?: string;
}

/**
 * Full layered DewShed brand emblem matching the desktop application icon
 * (carved oak pixel frame, 3-band twilight sky, checkered terracotta roof, glowing 4-pane window).
 */
export const AppLogo: React.FC<IconProps> = ({ size = 48, className = "" }) => (
  <img
    src={appIconUrl}
    alt="DewShed 星露木屋"
    width={size}
    height={size}
    draggable={false}
    className={`select-none ${className}`}
    style={{
      width: size,
      height: size,
      objectFit: "contain",
      filter: "drop-shadow(0 3px 2px rgba(34, 14, 5, 0.45))",
    }}
  />
);

export const ShedIcon: React.FC<IconProps> = ({ size = 28, className = "" }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    {/* Golden pixel star */}
    <rect x="4" y="1" width="1" height="3" fill="#FFE26C" />
    <rect x="3" y="2" width="3" height="1" fill="#FFE26C" />
    <rect x="4" y="2" width="1" height="1" fill="#F5B731" />

    {/* Layered chimney smoke */}
    <rect x="15" y="2" width="1" height="1" fill="#D8D0C5" />
    <rect x="16" y="1" width="2" height="2" fill="#F6F0E4" />
    <rect x="16" y="3" width="1" height="1" fill="#F6F0E4" />

    {/* 2-tone stone chimney */}
    <rect x="18" y="3" width="3" height="6" fill="#8A7A72" />
    <rect x="19" y="4" width="1" height="5" fill="#5C504A" />
    <rect x="18" y="7" width="2" height="2" fill="#5C504A" />

    {/* Terracotta shingled gable roof with checkered depth */}
    <rect x="10" y="4" width="4" height="1" fill="#8B261E" />
    <rect x="8" y="5" width="8" height="1" fill="#8B261E" />
    <rect x="10" y="5" width="4" height="1" fill="#E66A54" />
    <rect x="7" y="6" width="10" height="1" fill="#C44836" />
    <rect x="7" y="6" width="1" height="1" fill="#8B261E" />
    <rect x="16" y="6" width="1" height="1" fill="#8B261E" />
    <rect x="9" y="6" width="2" height="1" fill="#E66A54" />
    <rect x="13" y="6" width="2" height="1" fill="#E66A54" />
    <rect x="5" y="7" width="14" height="1" fill="#C44836" />
    <rect x="5" y="7" width="1" height="1" fill="#8B261E" />
    <rect x="18" y="7" width="1" height="1" fill="#8B261E" />
    <rect x="7" y="7" width="2" height="1" fill="#E66A54" />
    <rect x="11" y="7" width="2" height="1" fill="#E66A54" />
    <rect x="15" y="7" width="2" height="1" fill="#E66A54" />
    <rect x="4" y="8" width="16" height="1" fill="#C44836" />
    <rect x="4" y="8" width="1" height="1" fill="#8B261E" />
    <rect x="19" y="8" width="1" height="1" fill="#8B261E" />
    <rect x="6" y="8" width="2" height="1" fill="#E66A54" />
    <rect x="10" y="8" width="2" height="1" fill="#E66A54" />
    <rect x="14" y="8" width="2" height="1" fill="#E66A54" />
    <rect x="18" y="8" width="1" height="1" fill="#E66A54" />
    <rect x="3" y="9" width="18" height="1" fill="#C44836" />
    <rect x="3" y="9" width="1" height="1" fill="#8B261E" />
    <rect x="20" y="9" width="1" height="1" fill="#8B261E" />
    <rect x="4" y="10" width="16" height="1" fill="#E66A54" />
    <rect x="2" y="10" width="2" height="1" fill="#8B261E" />
    <rect x="20" y="10" width="2" height="1" fill="#8B261E" />
    {/* Deep under-eave shadow */}
    <rect x="1" y="11" width="22" height="1" fill="#8B261E" />
    <rect x="3" y="11" width="18" height="1" fill="#5C1B14" />

    {/* Oak timber cabin walls with dark corner beams */}
    <rect x="2" y="12" width="20" height="9" fill="#804820" />
    <rect x="3" y="13" width="18" height="8" fill="#DFA05B" />

    {/* Planked oak door & brass knob */}
    <rect x="4" y="14" width="6" height="7" fill="#562C12" />
    <rect x="5" y="15" width="4" height="6" fill="#8E4E24" />
    <rect x="6" y="15" width="1" height="6" fill="#7A3F1A" />
    <rect x="8" y="17" width="1" height="1" fill="#F2B430" />

    {/* Glowing 4-pane window & floral window box */}
    <rect x="12" y="14" width="7" height="7" fill="#562C12" />
    <rect x="13" y="15" width="2" height="1" fill="#FFF7B8" />
    <rect x="16" y="15" width="1" height="1" fill="#FFF7B8" />
    <rect x="17" y="15" width="1" height="1" fill="#F8C94D" />
    <rect x="13" y="17" width="1" height="1" fill="#FFF7B8" />
    <rect x="14" y="17" width="1" height="1" fill="#F8C94D" />
    <rect x="16" y="17" width="2" height="1" fill="#FFF7B8" />
    {/* Flower box */}
    <rect x="12" y="19" width="7" height="1" fill="#57AA3A" />
    <rect x="12" y="19" width="1" height="1" fill="#7CE063" />
    <rect x="14" y="19" width="1" height="1" fill="#F47A98" />
    <rect x="16" y="19" width="1" height="1" fill="#7CE063" />
    <rect x="18" y="19" width="1" height="1" fill="#F47A98" />

    {/* Multi-tone grass base & cobblestone path */}
    <rect x="1" y="21" width="22" height="2" fill="#58AD38" />
    <rect x="2" y="21" width="20" height="1" fill="#804820" />
    <rect x="1" y="21" width="1" height="1" fill="#86DA5B" />
    <rect x="22" y="21" width="1" height="1" fill="#86DA5B" />
    <rect x="1" y="22" width="22" height="1" fill="#3F8727" />
    <rect x="5" y="21" width="4" height="2" fill="#D8BE8E" />
  </svg>
);

export const JunimoIcon: React.FC<IconProps & { color?: "green" | "gold" | "pink" | "blue" | "purple" }> = ({
  size = 28,
  className = "",
  color = "green",
}) => {
  const palette = {
    green: { main: "#6BCB3D", dark: "#4A9928", shade: "#36731E", hi: "#A9EE70" },
    gold: { main: "#F4BD3B", dark: "#D28E1C", shade: "#99610B", hi: "#FFE48A" },
    pink: { main: "#F27CA4", dark: "#C9527B", shade: "#943255", hi: "#FFB7D0" },
    blue: { main: "#58B4E8", dark: "#3685B8", shade: "#225B85", hi: "#A2DEFF" },
    purple: { main: "#A274E8", dark: "#7649BD", shade: "#512D8A", hi: "#D1B5FF" },
  }[color];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {/* Leaf stem */}
      <rect x="7" y="1" width="2" height="2" fill={palette.shade} />
      <rect x="9" y="1" width="2" height="1" fill={palette.dark} />
      {/* Body */}
      <rect x="5" y="3" width="6" height="1" fill={palette.dark} />
      <rect x="4" y="4" width="8" height="1" fill={palette.main} />
      <rect x="3" y="5" width="10" height="6" fill={palette.main} />
      <rect x="4" y="11" width="8" height="1" fill={palette.dark} />
      <rect x="5" y="12" width="6" height="1" fill={palette.shade} />
      {/* Shine */}
      <rect x="4" y="5" width="2" height="1" fill={palette.hi} />
      <rect x="4" y="6" width="1" height="1" fill={palette.hi} />
      {/* Eyes */}
      <rect x="5" y="7" width="1" height="2" fill="#2A170D" />
      <rect x="10" y="7" width="1" height="2" fill="#2A170D" />
      {/* Cheeks */}
      <rect x="4" y="9" width="1" height="1" fill="#F59AB2" />
      <rect x="11" y="9" width="1" height="1" fill="#F59AB2" />
      {/* Arms */}
      <rect x="2" y="7" width="1" height="2" fill={palette.shade} />
      <rect x="13" y="7" width="1" height="2" fill={palette.shade} />
      {/* Feet */}
      <rect x="5" y="13" width="1" height="2" fill={palette.shade} />
      <rect x="10" y="13" width="1" height="2" fill={palette.shade} />
    </svg>
  );
};

export const StardropIcon: React.FC<IconProps> = ({ size = 24, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" className={className}>
    <rect x="7" y="1" width="2" height="2" fill="#4E9E35" />
    <rect x="6" y="2" width="1" height="1" fill="#77CC54" />
    <rect x="7" y="3" width="2" height="2" fill="#A566EA" />
    <rect x="5" y="5" width="6" height="2" fill="#8B4AD4" />
    <rect x="2" y="6" width="12" height="3" fill="#8B4AD4" />
    <rect x="4" y="9" width="8" height="2" fill="#7235B8" />
    <rect x="3" y="11" width="4" height="3" fill="#7235B8" />
    <rect x="9" y="11" width="4" height="3" fill="#7235B8" />
    <rect x="6" y="6" width="2" height="2" fill="#D4B0FF" />
    <rect x="7" y="9" width="2" height="2" fill="#5A2496" />
  </svg>
);

export const ParsnipIcon: React.FC<IconProps> = ({ size = 24, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" className={className}>
    <rect x="7" y="1" width="2" height="3" fill="#46962C" />
    <rect x="5" y="2" width="2" height="2" fill="#6AC445" />
    <rect x="9" y="2" width="2" height="2" fill="#6AC445" />
    <rect x="5" y="4" width="6" height="2" fill="#E3C388" />
    <rect x="4" y="6" width="8" height="3" fill="#F5DFB0" />
    <rect x="5" y="9" width="6" height="2" fill="#E3C388" />
    <rect x="6" y="11" width="4" height="2" fill="#CFA665" />
    <rect x="7" y="13" width="2" height="2" fill="#B5894A" />
    <rect x="5" y="6" width="2" height="2" fill="#FFF4D6" />
  </svg>
);

export const ChickenIcon: React.FC<IconProps> = ({ size = 24, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" className={className}>
    {/* Comb */}
    <rect x="6" y="2" width="3" height="2" fill="#DF473E" />
    <rect x="5" y="3" width="1" height="1" fill="#DF473E" />
    {/* Head & Body */}
    <rect x="5" y="4" width="6" height="3" fill="#FFF8EB" />
    <rect x="3" y="7" width="10" height="4" fill="#FFF8EB" />
    <rect x="4" y="11" width="8" height="1" fill="#E6D8C3" />
    {/* Wing */}
    <rect x="5" y="8" width="4" height="2" fill="#E8DCC8" />
    {/* Eye & Beak */}
    <rect x="9" y="5" width="1" height="1" fill="#2A170D" />
    <rect x="11" y="6" width="2" height="1" fill="#F0A52B" />
    {/* Feet */}
    <rect x="6" y="12" width="1" height="2" fill="#E08F24" />
    <rect x="9" y="12" width="1" height="2" fill="#E08F24" />
  </svg>
);

export const WoodenChestIcon: React.FC<IconProps> = ({ size = 24, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" className={className}>
    <rect x="2" y="3" width="12" height="10" fill="#8C4B24" />
    <rect x="3" y="4" width="10" height="3" fill="#BA6E38" />
    <rect x="3" y="8" width="10" height="4" fill="#A35A2A" />
    {/* Iron / brass bands */}
    <rect x="2" y="7" width="12" height="1" fill="#4E2610" />
    <rect x="7" y="6" width="2" height="3" fill="#F4C144" />
    <rect x="7" y="7" width="2" height="1" fill="#9E6A12" />
    <rect x="3" y="4" width="10" height="1" fill="#D99152" />
  </svg>
);

export const SlimeWarningIcon: React.FC<IconProps> = ({ size = 20, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" className={className}>
    <rect x="5" y="4" width="6" height="1" fill="#D94B43" />
    <rect x="3" y="5" width="10" height="2" fill="#EE635B" />
    <rect x="2" y="7" width="12" height="5" fill="#D94B43" />
    <rect x="3" y="12" width="10" height="1" fill="#9E2B25" />
    <rect x="4" y="6" width="2" height="1" fill="#FFA6A0" />
    <rect x="5" y="8" width="1" height="2" fill="#2A1010" />
    <rect x="10" y="8" width="1" height="2" fill="#2A1010" />
  </svg>
);

export const ProfileBadgeIcon: React.FC<{ icon: string; size?: number; className?: string }> = ({
  icon,
  size = 24,
  className = "",
}) => {
  switch (icon) {
    case "shed":
      return <ShedIcon size={size} className={className} />;
    case "stardrop":
      return <StardropIcon size={size} className={className} />;
    case "parsnip":
      return <ParsnipIcon size={size} className={className} />;
    case "chicken":
      return <ChickenIcon size={size} className={className} />;
    case "chest":
      return <WoodenChestIcon size={size} className={className} />;
    case "junimo-gold":
      return <JunimoIcon size={size} color="gold" className={className} />;
    case "junimo-pink":
      return <JunimoIcon size={size} color="pink" className={className} />;
    case "junimo-blue":
      return <JunimoIcon size={size} color="blue" className={className} />;
    default:
      return <JunimoIcon size={size} color="green" className={className} />;
  }
};

const STARDEW_SKIN_TONES: { base: string; shade: string; blush: string }[] = [
  { base: "#FFCCA0", shade: "#E5A576", blush: "#F29898" }, // 0 classic warm peach
  { base: "#FFE0BD", shade: "#E8BA90", blush: "#F5A8AA" }, // 1 fair cream
  { base: "#F2B686", shade: "#CF8E5D", blush: "#E58A82" }, // 2 sunlit tan
  { base: "#D69062", shade: "#B06D43", blush: "#C9756C" }, // 3 golden caramel
  { base: "#AE6D44", shade: "#874F2D", blush: "#9E5A4F" }, // 4 warm bronze
  { base: "#7D4A2E", shade: "#5B321C", blush: "#784135" }, // 5 rich cocoa
  { base: "#F7D3B0", shade: "#D6AA82", blush: "#EC9A9E" }, // 6 soft ivory
  { base: "#E3B88C", shade: "#BD9166", blush: "#D98E86" }, // 7 warm olive
  { base: "#B8D6A4", shade: "#8EB07A", blush: "#A0BE8E" }, // 8 forest sprite green (Stardew fun skin)
  { base: "#B4D4EE", shade: "#89B0D1", blush: "#9ABDE0" }, // 9 frost blue
  { base: "#DFC0EC", shade: "#B995CA", blush: "#CFA6DC" }, // 10 stardrop lavender
  { base: "#9C5B3B", shade: "#763F24", blush: "#8E4B3B" }, // 11 chestnut
];

/**
 * Renders the authentic in-game Stardew Valley farmer sprite portrait decoded at runtime
 * from the user's own local game `.xnb` files (with a crisp pixel SVG fallback if game path isn't set).
 */
export const FarmerAvatarSprite: React.FC<{
  avatar: FarmerAvatar | null;
  size?: number;
  className?: string;
}> = ({ avatar, size = 48, className = "" }) => {
  if (avatar?.portraitDataUrl) {
    return (
      <img
        src={avatar.portraitDataUrl}
        alt="农夫头像"
        width={size}
        height={size}
        draggable={false}
        className={className}
        style={{
          width: size,
          height: size,
          imageRendering: "pixelated",
          objectFit: "contain",
        }}
      />
    );
  }

  const skinIdx = avatar ? avatar.skin % STARDEW_SKIN_TONES.length : 0;
  const skin = STARDEW_SKIN_TONES[skinIdx];
  const hairColor = avatar?.hairColor || "#8C4A27";
  const eyeColor = avatar?.eyeColor || "#3B2414";
  const shirtColor = avatar?.shirtColor || "#4B78B8";
  const isLongHair = avatar ? !avatar.isMale || avatar.hair % 3 === 2 : false;
  const hasHat = avatar?.hasHat ?? false;
  const hasGlasses = avatar ? avatar.accessory >= 19 && avatar.accessory <= 25 : false;
  const hasBeard = avatar ? avatar.isMale && avatar.accessory >= 0 && avatar.accessory <= 5 : false;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {/* Back long hair layer */}
      {isLongHair && (
        <>
          <rect x="3" y="5" width="10" height="8" fill={hairColor} />
          <rect x="2" y="7" width="1" height="6" fill={hairColor} />
          <rect x="13" y="7" width="1" height="6" fill={hairColor} />
        </>
      )}

      {/* Shoulders / Farmer Overalls & Shirt */}
      <rect x="3" y="12" width="10" height="4" fill={shirtColor} />
      <rect x="4" y="13" width="2" height="3" fill="#3B5B8C" />
      <rect x="10" y="13" width="2" height="3" fill="#3B5B8C" />
      <rect x="6" y="14" width="4" height="2" fill="#3B5B8C" />
      <rect x="6" y="12" width="4" height="1" fill={skin.shade} />

      {/* Neck & Head */}
      <rect x="7" y="11" width="2" height="2" fill={skin.shade} />
      <rect x="4" y="4" width="8" height="7" fill={skin.base} />
      <rect x="5" y="11" width="6" height="1" fill={skin.shade} />
      {/* Ears */}
      <rect x="3" y="7" width="1" height="2" fill={skin.shade} />
      <rect x="12" y="7" width="1" height="2" fill={skin.shade} />

      {/* Eyes */}
      <rect x="5" y="7" width="1" height="2" fill="#FFFFFF" />
      <rect x="6" y="7" width="1" height="2" fill={eyeColor} />
      <rect x="10" y="7" width="1" height="2" fill="#FFFFFF" />
      <rect x="9" y="7" width="1" height="2" fill={eyeColor} />

      {/* Rosy Cheeks & Mouth */}
      <rect x="4" y="9" width="1" height="1" fill={skin.blush} />
      <rect x="11" y="9" width="1" height="1" fill={skin.blush} />
      <rect x="7" y="10" width="2" height="1" fill={skin.shade} />

      {/* Optional Beard */}
      {hasBeard && (
        <>
          <rect x="5" y="10" width="6" height="2" fill={hairColor} />
          <rect x="6" y="11" width="4" height="1" fill={hairColor} />
        </>
      )}

      {/* Optional Pixel Glasses */}
      {hasGlasses && (
        <>
          <rect x="4" y="7" width="3" height="1" fill="#3A2518" opacity="0.85" />
          <rect x="9" y="7" width="3" height="1" fill="#3A2518" opacity="0.85" />
          <rect x="7" y="7" width="2" height="1" fill="#3A2518" />
        </>
      )}

      {/* Top Hair & Bangs */}
      <rect x="4" y="3" width="8" height="2" fill={hairColor} />
      <rect x="3" y="4" width="1" height="3" fill={hairColor} />
      <rect x="12" y="4" width="1" height="3" fill={hairColor} />
      {avatar && avatar.hair % 2 === 0 ? (
        <>
          <rect x="4" y="5" width="3" height="1" fill={hairColor} />
          <rect x="9" y="5" width="3" height="1" fill={hairColor} />
        </>
      ) : (
        <>
          <rect x="4" y="5" width="5" height="1" fill={hairColor} />
          <rect x="10" y="5" width="2" height="1" fill={hairColor} />
        </>
      )}

      {/* Optional Straw Hat / Farmer Cap */}
      {hasHat && (
        <>
          <rect x="5" y="1" width="6" height="2" fill="#E8C266" />
          <rect x="4" y="2" width="8" height="1" fill="#D94B43" />
          <rect x="2" y="3" width="12" height="1" fill="#F2D27E" />
          <rect x="3" y="4" width="10" height="1" fill="#C99D44" />
        </>
      )}
    </svg>
  );
};
