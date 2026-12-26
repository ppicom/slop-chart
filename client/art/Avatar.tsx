import type { AvatarName } from "../../shared/types.ts";

// 16-pixel character sprites. # is ink, . is transparent. The palette sets
// the background, midtone, shadow, highlight and accent for each character.
const sprites: Record<AvatarName, [string[], string[]]> = {
  fox: [
    ["#ffcb94", "#ff833b", "#d04b28", "#ffb33b", "#934231"],
    [
      "................",
      ".##..........##.",
      ".#s##......##s#.",
      ".#hmx######xmh#.",
      ".#hmmshhhhsmhh#.",
      ".#smmhhhhhhhms#.",
      "..#mmhhmmhhmm#..",
      "..#mmhmmmmhmm#..",
      ".#mm##mmmm##mm#.",
      ".#wm##mmmm##mw#.",
      "#wwm##mwwm##mww#",
      "#wwwwwwwwwwwwww#",
      ".#wwwww##wwwww#.",
      "..##wwwwwwww##..",
      "....########....",
      "................",
    ],
  ],
  cat: [
    ["#d6bcff", "#42375d", "#2b253f", "#685382", "#ffdf55"],
    [
      "................",
      "..##........##..",
      "..#h##....##h#..",
      "..#mp######pm#..",
      "..#mphhhhhmpm#..",
      ".#hmmmmmmmmmmh#.",
      ".#mmhhmmmmhhmm#.",
      ".#mmmmmmmmmmmm#.",
      ".#mmxxmmmmxxmm#.",
      ".#mmx#mmmmx#mm#.",
      ".#mmxxmppmxxmm#.",
      "#ssmmmmmmsmmssm#",
      ".#ssmm####mmss#.",
      "..##ssssssss##..",
      "....########....",
      "................",
    ],
  ],
  frog: [
    ["#b4edaf", "#75d755", "#3daa62", "#a7f662", "#e2ffac"],
    [
      "................",
      "................",
      "...###....###...",
      "..#hhh#..#hhh#..",
      ".#hwww####wwwh#.",
      ".#mw##whhw##wm#.",
      ".#mw##wmmw##wm#.",
      ".#mmwwmmmmwwmm#.",
      "#hmmmmmmmmmmmmh#",
      "#mppmm####mmppm#",
      "#smmmmmmmmmmmms#",
      "#ssmmxxxxxxmmss#",
      ".#sxxxxxxxxxxs#.",
      "..##xxxxxxxx##..",
      "....########....",
      "................",
    ],
  ],
  robot: [
    ["#a4deff", "#b5cced", "#7585bc", "#dfedff", "#62f1ff"],
    [
      ".......##.......",
      "......#pp#......",
      ".......##.......",
      "...##########...",
      "..#whhhhhhhhh#..",
      ".#whmmmmmmmmmm#.",
      ".#mm########mm#.",
      "##m##########m##",
      "#sm##xx##xx##ms#",
      "#sm##xx##xx##ms#",
      "##mm########mm##",
      ".#smmmmmmmmmms#.",
      "..#smms##smms#..",
      "...##ssssss##...",
      ".....######.....",
      "................",
    ],
  ],
  bear: [
    ["#ffdaa7", "#bf7954", "#874643", "#f1a85f", "#ffdda1"],
    [
      "................",
      "..###......###..",
      ".#hhh#....#hhh#.",
      "#hmss######ssmh#",
      "#hmsmhhhhhhmsmh#",
      "#mmmhhhhhhhhmmm#",
      ".##mmmmmmmmmm##.",
      ".#mmmmmmmmmmmm#.",
      ".#mm##mmmm##mm#.",
      ".#mm##mxxm##mm#.",
      ".#sppxx##xxpps#.",
      ".#smmxxxxxxmms#.",
      "..#smmxxxxmms#..",
      "...##ssssss##...",
      ".....######.....",
      "................",
    ],
  ],
  ghost: [
    ["#a2e3e3", "#ffffff", "#b8b2f3", "#fff", "#7473cf"],
    [
      "................",
      ".....######.....",
      "....#mmmmmm#....",
      "...#mmmmmmms#...",
      "..#mmmmmmmmms#..",
      "..#mmmmmmmmms#..",
      "..#mm##mm##ms#..",
      "..#mm##mm##ms#..",
      "..#mm##mm##ms#..",
      "..#ppmm##mmps#..",
      "..#mmmmmmmmms#..",
      ".#mmmmmmmmmms#..",
      ".#mmssmmssmmss#.",
      ".#ms##ss##ss#x#.",
      "..##..##..##.#..",
      "................",
    ],
  ],
  bunny: [
    ["#ffc4db", "#fff7ef", "#db9cba", "#fff", "#ff95c0"],
    [
      "...##......##...",
      "..#mm#....#mm#..",
      "..#mx#....#xm#..",
      "..#mx#....#xm#..",
      "..#mx#....#xm#..",
      "..#mm######mm#..",
      "..#mmmmmmmmmm#..",
      ".#mmmmmmmmmmmm#.",
      ".#mm##mmmm##mm#.",
      ".#mm##mmmm##mm#.",
      ".#mm##mmmm##mm#.",
      ".#mppmm##mmppm#.",
      "..#smmmmmmmms#..",
      "...##ssssss##...",
      ".....######.....",
      "................",
    ],
  ],
  penguin: [
    ["#a2cbfc", "#434369", "#32304f", "#63628b", "#ffb637"],
    [
      "................",
      ".....######.....",
      "....#hhhhhh#....",
      "...#hmmmmmmm#...",
      "..#hmmmmmmmmm#..",
      "..#mmwwmmwwmm#..",
      "..#mwwwwwwwwm#..",
      ".#mmw##ww##wmm#.",
      ".#mmw##ww##wmm#.",
      ".#mmw##xx##wmm#.",
      ".#swwxxxxxxwws#.",
      ".#swwwwxxwwwws#.",
      "..#swwwwwwwws#..",
      "...##wwwwww##...",
      ".....######.....",
      "................",
    ],
  ],
  panda: [
    ["#99dfcf", "#fffef8", "#cac6d9", "#fff", "#4a3e61"],
    [
      "................",
      "..###......###..",
      ".#xxx#....#xxx#.",
      "#xx##########xx#",
      "#x#mmmmmmmmmm#x#",
      ".#mmmmmmmmmmmm#.",
      ".#mm##mmmm##mm#.",
      "#mm####mm####mm#",
      "#m##w##mm##w##m#",
      "#m#####mm#####m#",
      "#sm###mmmm###ms#",
      ".#mppmm##mmppm#.",
      ".#ssmmmmmmmmss#.",
      "..##ssssssss##..",
      "....########....",
      "................",
    ],
  ],
  dog: [
    ["#ffc4a5", "#f8b96d", "#c07539", "#ffe09a", "#aa5b42"],
    [
      "................",
      "................",
      "...##########...",
      "..#xxhhhhhhxx#..",
      ".#xxxmmwwmmxxx#.",
      ".#xxxmmwwmmxxx#.",
      "#xx#mmwwwwmm#xx#",
      "#xx##########xx#",
      "#xx#w##ww##w#xx#",
      ".##ww##ww##ww##.",
      "..#wwwwwwwwww#..",
      "..#www####www#..",
      "..#wwww##wwww#..",
      "...##wwwwww##...",
      ".....######.....",
      "................",
    ],
  ],
  alien: [
    ["#dac4ff", "#ae7aff", "#7352c9", "#d59bff", "#b3ff8c"],
    [
      "................",
      "...#........#...",
      "....#......#....",
      "...##########...",
      "..#hhhhhhhhhh#..",
      ".#hmmmmmmmmmmh#.",
      ".#mmmmmmmmmmmm#.",
      "#mm###mmmm###mm#",
      "#mm#xx#mm#xx#mm#",
      "#mmm###mm###mmm#",
      ".#smmmmmmmmmms#.",
      ".#ssmm####mmss#.",
      "..##smmmmmmss#..",
      "....##ssss##....",
      "......####......",
      "................",
    ],
  ],
  duck: [
    ["#9ddaff", "#ffda39", "#ffac23", "#fff77e", "#ff7423"],
    [
      "................",
      ".....###........",
      "....#hhh###.....",
      ".....#hhhm#.....",
      "...##hhhhhh##...",
      "..#hhmmmmmmmm#..",
      "..#hmmmmmmmmm#..",
      ".#mm##mmmm##mm#.",
      ".#mm##mmmm##mm#.",
      ".#mm##mmmm##mm#.",
      ".#spp######pps#.",
      ".#sm#xxxxxx#ms#.",
      "..#sm######ms#..",
      "...##ssssss##...",
      ".....######.....",
      "................",
    ],
  ],
};

function makeSprite([colors, rows]: (typeof sprites)[AvatarName]) {
  const [background, m, s, h, x] = colors;
  const palette = new Map(Object.entries({ "#": "#211b2f", w: "#fffdf0", p: "#ff7d9e", m, s, h, x }));
  const shapes = new Map<string, string>();
  rows.forEach((row, y) => {
    for (let i = 0; i < row.length; i++) {
      const fill = palette.get(row[i]!);
      if (fill) shapes.set(fill, (shapes.get(fill) || "") + `M${i} ${y}h1v1h-1z`);
    }
  });
  return (
    <>
      <path fill={background} d="M0 0h16v16H0z" />
      {[...shapes].map(([fill, d]) => (
        <path key={fill} fill={fill} d={d} />
      ))}
    </>
  );
}

const characters = Object.fromEntries(
  Object.entries(sprites).map(([name, sprite]) => [name, makeSprite(sprite)]),
);

export function Avatar({ name, size = 40 }: { name: AvatarName; size?: number }) {
  return (
    <svg
      className="avatar"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {characters[name]}
    </svg>
  );
}
