import React from "react";

interface IconProps {
  size?: number;
  className?: string;
}

export const ShedIcon: React.FC<IconProps> = ({ size = 28, className = "" }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={className}
    aria-hidden="true"
  >
    {/* Smoke & chimney */}
    <rect x="11" y="2" width="1" height="1" fill="#F6F0E4" />
    <rect x="12" y="1" width="1" height="1" fill="#F6F0E4" />
    <rect x="11" y="3" width="2" height="3" fill="#7C6B63" />
    {/* Golden star */}
    <rect x="3" y="2" width="1" height="1" fill="#FFE26C" />
    {/* Terracotta roof */}
    <rect x="6" y="3" width="4" height="1" fill="#922E24" />
    <rect x="4" y="4" width="8" height="1" fill="#C44836" />
    <rect x="3" y="5" width="10" height="1" fill="#E46850" />
    <rect x="2" y="6" width="12" height="1" fill="#C44836" />
    <rect x="1" y="7" width="14" height="1" fill="#601E16" />
    {/* Warm oak walls */}
    <rect x="2" y="8" width="12" height="6" fill="#D89856" />
    <rect x="2" y="8" width="12" height="1" fill="#804820" />
    <rect x="2" y="8" width="1" height="6" fill="#804820" />
    <rect x="13" y="8" width="1" height="6" fill="#804820" />
    {/* Oak door */}
    <rect x="4" y="9" width="3" height="5" fill="#562C12" />
    <rect x="5" y="10" width="1" height="4" fill="#8E4E24" />
    <rect x="6" y="11" width="1" height="1" fill="#F0AE30" />
    {/* Glowing warm window & flower sill */}
    <rect x="8" y="9" width="4" height="4" fill="#562C12" />
    <rect x="9" y="10" width="2" height="2" fill="#FFF6B2" />
    <rect x="8" y="13" width="4" height="1" fill="#60B03E" />
    <rect x="9" y="13" width="1" height="1" fill="#F47A98" />
    {/* Grass & path */}
    <rect x="1" y="14" width="14" height="1" fill="#60B03E" />
    <rect x="5" y="14" width="2" height="1" fill="#DABC8A" />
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
