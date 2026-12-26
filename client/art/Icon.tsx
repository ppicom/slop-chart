import type { ReactNode } from "react";

const ink = "#231c30";
const icons = {
  board: <path fillRule="evenodd" d="M1 17V8h5V3h8v7h5v7zm2-2h3v-5H3zm5 0h4V5H8zm6 0h3v-3h-3z" />,
  activity: (
    <path
      fillRule="evenodd"
      d="M9 1h8l-1 2h-1v2h-1v2h-1v1h5v2h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H5v-2h1v-3h1v-2H2v-2h1V9h1V8h1V6h1V5h1V4h1V3h1zm1 2v2H9v1H8v2H7v1H6v1h4v2H9v3h1v-1h1v-1h1v-1h1v-1h1v-1h-4V8h1V6h1V4h1V3z"
    />
  ),
  history: (
    <path d="M7 2h7v1h2v2h2v2h1v7h-1v2h-2v2h-2v1H7v-1H5v-2H3v-2H2v-2h2v2h1v1h1v1h2v1h5v-1h2v-2h1v-1h1V8h-1V6h-2V5h-1V4H8v1H6v1H5v1h2v2H1V3h2v3h1V4h1V3h2zm2 4h2v4h3v2H9z" />
  ),
  team: (
    <path
      fillRule="evenodd"
      d="M4 3h6v1h1v5h-1v1H4V9H3V4h1zm1 2v3h4V5zM2 12h2v-1h6v1h2v2h1v4H1v-4h1zm2 2v1H3v1h8v-1h-1v-1H9v-1H5v1zm9-11h3v1h1v5h-1v1h-3V8h2V5h-2zm1 8h2v1h2v2h1v4h-4v-2h2v-1h-1v-1h-2z"
    />
  ),
  invite: (
    <path
      fillRule="evenodd"
      d="M4 2h6v1h1v6h-1v1H4V9H3V3h1zm1 2v4h4V4zM3 12h2v-1h4v1h2v1h2v2h1v3H0v-3h1v-2h2zm1 2v1H3v1h8v-1h-1v-1H9v-1H5v1zm11-9V2h2v3h3v2h-3v3h-2V7h-3V5z"
    />
  ),
  down: <path d="M4 7h12v2h-2v2h-2v2H8v-2H6V9H4z" />,
  right: <path d="M7 4h2v2h2v2h2v4h-2v2H9v2H7z" />,
  arrow: <path d="M10 3h2v2h2v2h2v2h2v2h-2v2h-2v2h-2v2h-2v-3h2v-2h2v-1H2V9h12V8h-2V6h-2z" />,
  close: (
    <path d="M3 3h3v2h2v2h4V5h2V3h3v3h-2v2h-2v4h2v2h2v3h-3v-2h-2v-2H8v2H6v2H3v-3h2v-2h2V8H5V6H3z" />
  ),
  plus: <path d="M9 3h2v6h6v2h-6v6H9v-6H3V9h6z" />,
  minus: <path d="M3 9h14v2H3z" />,
  check: <path d="M16 4h3v2h-2v2h-2v2h-2v2h-2v2H9v2H6v-2H4v-2H2V9h3v2h2v2h1v-2h2V9h2V7h2V5h2z" />,
  more: <path d="M2 9h3v3H2zM9 9h3v3H9zM16 9h3v3h-3z" />,
  link: (
    <path d="M3 7h3v2H4v1H3v5h2v2h4v-1h2v-2h2v3h-2v2H4v-1H2v-2H1V9h2zm6-6h7v1h2v2h1v7h-2v2h-3v-2h2v-1h1V5h-2V3h-4v1H9v2H7V3h2zm3 5h2v2h-1v1h-1v1h-1v1h-1v1H9v1H8v1H6v-2h1v-1h1v-1h1V9h1V8h1V7h1z" />
  ),
  copy: <path fillRule="evenodd" d="M6 1h11v1h1v12h-2V3H6zM2 5h12v14H2zm2 2v10h8V7z" />,
  calendar: (
    <path
      fillRule="evenodd"
      d="M1 4h4V2h2v2h6V2h2v2h4v14H1zm2 2v2h14V6zm0 4v6h14v-6zm2 1h2v2H5zm4 0h2v2H9zm4 0h2v2h-2z"
    />
  ),
  clock: (
    <path
      fillRule="evenodd"
      d="M6 1h8v1h2v2h2v2h1v8h-1v2h-2v2h-2v1H6v-1H4v-2H2v-2H1V6h1V4h2V2h2zm1 2v1H5v1H4v2H3v6h1v2h1v1h2v1h6v-1h2v-1h1v-2h1V7h-1V5h-1V4h-2V3zm2 2h2v5h3v2H9z"
    />
  ),
  undo: (
    <path d="M7 3h2v3H7v2h8v1h2v2h1v4h-1v2h-2v1H8v-2h6v-1h2v-4h-2v-1H7v2h2v3H7v-2H5v-2H3V7h2V5h2z" />
  ),
  login: <path d="M10 2h8v16h-8v-2h6V4h-6zM7 5h2v2h2v2h2v2h-2v2H9v2H7v-3h2v-1H1V9h8V8H7z" />,
  smallFlag: <path fillRule="evenodd" d="M3 1h2v1h8v1h5v10h-6v-1H5v7H3zm2 3v6h8v1h3V5h-4V4z" />,
  flag: (
    <>
      <path d="M2 1h3v1h8v1h6v11h-7v-1H5v6H2z" />
      <path fill="#ff4d61" d="M5 4h7v1h5v7h-4v-1H5z" />
      <path fill="#ff9286" d="M5 4h7v1H5zM12 5h5v1h-5z" />
      <path fill="#ca284f" d="M5 10h8v1H5zM13 11h4v1h-4z" />
    </>
  ),
  alien: (
    <>
      <path
        fill={ink}
        d="M3 2h2v2H3zm12 0h2v2h-2zM5 4h2v2h6V4h2v2h2v2h2v2h1v6h-3v-2h-2v2H5v-2H3v2H0v-6h1V8h2V6h2zM3 16h3v2H3zm11 0h3v2h-3z"
      />
      <path fill="#a986ff" d="M5 7h10v2h2v1h1v3h-2v-1h-2v2H6v-2H4v1H2v-3h1V9h2z" />
      <path fill="#e1c4ff" d="M5 7h10v1H5zM3 9h2v1H3z" />
      <path fill={ink} d="M5 9h3v3H5zM12 9h3v3h-3z" />
    </>
  ),
  trophy: (
    <>
      <path
        fill={ink}
        d="M4 1h12v2h4v5h-1v2h-2v1h-3v1h-2v3h3v2h1v2H4v-2h1v-2h3v-3H6v-1H3v-1H1V8H0V3h4z"
      />
      <path
        fill="#ffc731"
        d="M5 2h10v6h-1v2h-2v1h-1v5h3v1H6v-1h3v-5H8v-1H6V8H5zM1 4h3v1H2v2h1v2h2v1H3V9H2V7H1zm15 0h3v3h-1v2h-1v1h-2V9h2V7h1V5h-2z"
      />
      <path fill="#fff89b" d="M5 2h10v1H5zm1 2h2v4H6zm2 4h1v1H8z" />
      <path fill="#ee8120" d="M13 3h2v5h-1v2h-2v1h-2V9h2V8h1zm-3 9h1v3h-1zM6 17h8v1H6z" />
    </>
  ),
  bolt: (
    <>
      <path
        fill={ink}
        d="M9 0h9v2h-1v2h-2v2h-1v1h5v2h-2v2h-2v2h-2v2h-2v2H9v2H7v1H4v-3h1v-3h1v-2H1v-2h1V8h2V6h1V4h2V2h2z"
      />
      <path
        fill="#ffcf36"
        d="M10 2h5v1h-1v2h-2v2h-1v2h5v1h-2v2h-2v2h-2v2H8v1H7v-3h1v-3h1v-1H4V9h1V7h2V5h1V4h2z"
      />
      <path fill="#ff8835" d="M8 14h2v-2h2v-2h2V9h2v1h-2v2h-2v2h-2v2H8v1H7z" />
    </>
  ),
  hourglass: (
    <>
      <path fill={ink} d="M3 1h14v3h-1v4h-2v1h-2v2h2v1h2v4h1v3H3v-3h1v-4h2v-1h2V9H6V8H4V4H3z" />
      <path fill="#fff" d="M6 4h8v3h-2v1h-1v4h1v1h2v3H6v-3h2v-1h1V8H8V7H6z" />
      <path fill="#f99728" d="M6 5h8v2h-2v1h-1v2H9V8H8V7H6zm3 6h2v1H9zm0 2h2v1h2v1h1v1H6v-1h1v-1h2z" />
      <path fill="#be7750" d="M4 2h12v1H4zm0 15h12v1H4z" />
    </>
  ),
  crown: (
    <>
      <path fill={ink} d="M1 4h3v2h2v2h1V6h1V4h1V2h2v2h1v2h1v2h1V6h2V4h3v5h-1v4h-1v4H3v-4H2V9H1z" />
      <path fill="#ffde3d" d="M3 7h1v1h2v2h2V8h1V6h2v2h1v2h2V8h2V7h1v2h-1v4H4V9H3zM5 14h10v1H5z" />
      <path fill="#ff673c" d="M9 10h2v2H9z" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof icons;

export function Icon({
  name,
  size = 20,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  );
}
