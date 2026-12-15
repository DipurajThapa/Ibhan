/**
 * Brand graphic devices derived from the Ibhan 'n' mark (Brand Guidelines p.23).
 * Never repeated as patterns; used sparingly as purposeful markers.
 */

export function LitWindowMark({
  tone = "light",
  size = 20,
  className = "",
}: {
  tone?: "light" | "dark";
  size?: number;
  className?: string;
}) {
  const fill = tone === "dark" ? "#E09F3E" : "#D4943A";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="2" width="9" height="9" fill={fill} />
      <rect x="13" y="2" width="9" height="9" fill={fill} />
      <rect x="2" y="13" width="9" height="9" fill={fill} />
      <rect x="13" y="13" width="9" height="9" fill={fill} />
    </svg>
  );
}

export function RooflineMark({
  tone = "light",
  width = 48,
  className = "",
}: {
  tone?: "light" | "dark";
  width?: number;
  className?: string;
}) {
  const stroke = tone === "dark" ? "#8FA3B5" : "#3D5266";
  const height = Math.round(width * 0.5);

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 48 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4 21L24 3L44 21"
        stroke={stroke}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
