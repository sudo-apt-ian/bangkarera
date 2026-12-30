import type { SVGProps } from "react";

const PATHS: Record<string, React.ReactNode> = {
  flag: (
    <>
      <path d="M5 3v18" />
      <path d="M5 4h12l-3 4 3 4H5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  checkpoint: (
    <>
      <path d="M12 21s7-6.2 7-13a7 7 0 1 0-14 0c0 6.8 7 13 7 13Z" />
      <circle cx="12" cy="8" r="2.6" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3l1.5-2h7L17 8h3v9H4Z" />
      <circle cx="12" cy="13" r="3" />
    </>
  ),
  pause: (
    <>
      <path d="M9 5v14M15 5v14" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0Z" />
      <path d="M8 5H5a3 3 0 0 0 3 4M16 5h3a3 3 0 0 1-3 4" />
      <path d="M12 13v4M8 20h8M9 17h6" />
    </>
  ),
  lap: (
    <>
      <path d="M4 18V9a4 4 0 0 1 4-4h8" />
      <path d="M20 18V9a4 4 0 0 0-4-4H8" />
      <path d="M4 12h16" />
    </>
  ),
  steering: (
    <>
      <path d="M5 12a7 7 0 0 1 14 0" />
      <path d="M5 12l3-4M19 12l-3-4" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
};

type IconProps = Omit<SVGProps<SVGSVGElement>, "name" | "size" | "stroke"> & {
  name: keyof typeof PATHS;
  size?: number;
  stroke?: number;
};

export function Icon({ name, size = 18, stroke = 1.8, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}