const metals = [
  ["#fbb41b", "#ffe347", "#fff7a4", "#bc601c"],
  ["#9daabd", "#d4e4ee", "#ffffff", "#637591"],
  ["#cb6d3c", "#f99754", "#ffd085", "#9a442a"],
];

export function Medal({ rank }: { rank: number }) {
  const [base, face, shine, shadow] = metals[rank - 1]!;
  return (
    <svg
      className="medal"
      aria-hidden="true"
      viewBox="0 0 22 24"
      width="32"
      height="36"
      shapeRendering="crispEdges"
    >
      <path
        fill="#292139"
        d="M3 0h6v1h1v2h2V1h1V0h6v4h-1v2h-1v2h2v2h1v2h1v6h-1v2h-2v2h-2v1h-2v1H8v-1H6v-1H4v-2H2v-2H1v-6h1v-2h1V8h2V6H4V4H3z"
      />
      <path fill="#fa566b" d="M4 1h4v1h1v2h1v2h1v2H7V7H6V5H5V3H4z" />
      <path fill="#539cff" d="M14 1h4v2h-1v2h-1v2h-1v1h-3V5h1V3h1z" />
      <path fill="#241c34" d="M7 6h8v1h2v2H5V7h2z" />
      <path
        fill={base}
        d="M7 7h8v1h2v1h1v2h1v2h1v4h-1v2h-2v2h-2v1h-2v1H9v-1H7v-1H5v-2H3v-2H2v-4h1v-2h1V9h1V8h2z"
      />
      <path fill={shadow} d="M6 9h10v1h1v2h1v6h-2v2H6v-2H4v-6h1v-2h1z" />
      <path fill={face} d="M8 10h6v1h2v2h1v4h-1v2h-2v1H8v-1H6v-2H5v-4h1v-2h2z" />
      <path
        fill={shine}
        d="M7 7h8v1H7zM5 8h2v1H5zM4 9h1v2H4zM3 11h1v2H3zM2 13h1v2H2zM6 12h1v2H6zM17 18h1v1h-1z"
      />
      <path
        fill="#302033"
        d={
          rank === 1
            ? "M10 11h2v6h2v2H8v-2h2v-3H8v-1h1v-1h1z"
            : rank === 2
              ? "M8 11h6v5h-4v1h4v2H8v-5h4v-1H8z"
              : "M8 11h6v8H8v-2h4v-1H9v-2h3v-1H8z"
        }
      />
    </svg>
  );
}
