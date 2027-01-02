/*
 * The arteries, drawn as an engraver cuts them: tapering, with a dark far edge and a light near one. Measured on the
 * skeleton plate (1400 units to its width), which lies on the body at ON_BODY.
 */

/** From plate units to body units. */
export const PLATE = { scale: 0.395, x: -430, y: 4 };
export const ON_BODY = `translate(0 ${PLATE.y}) scale(${PLATE.scale}) translate(${PLATE.x} 0)`;

/** Right arm of the picture: under the collarbone, down the inner side of the bone to the front of the elbow. */
const ARM = "M814 450C820 426 838 410 862 412C896 414 926 428 948 452C970 478 982 516 990 556C1000 606 1010 656 1020 706C1030 756 1044 800 1062 838";
const FOREARM = "M1062 838C1084 872 1104 902 1122 936C1142 974 1160 1010 1176 1046C1186 1066 1196 1086 1200 1104";
const FINGER = "M1192 1124C1200 1160 1202 1200 1203 1288";
export const UPPER_ARM = "M592 482C588 490 586 496 582 510C572 566 558 630 540 690C530 728 520 764 508 800";
/** The way one beat takes, from the heart to the clip. */
export const PULSE = ARM + FOREARM.replace("M1062 838", "") + FINGER.replace("M1192 1124", "L1192 1124");
export const TO_FINGER = FOREARM + FINGER.replace("M1192 1124", "L1192 1124");

/** Width, how much of it is left at the far end, and the way it runs. `hold`: stays full for longer before it thins. */
type Vessel = [width: number, end: number, way: string, hold?: number];
const VESSELS: Vessel[] = [
  // Small branches first, so the large ones lie over them.
  [0.8, 0.05, "M1090 880C1106 884 1122 884 1138 892"],
  [0.88, 0.05, "M706 976C696 972 680 974 664 984"],
  [0.88, 0.05, "M868 974C882 972 898 976 914 988"],
  [0.8, 0.05, "M671 1070C656 1084 644 1104 638 1130"],
  [0.8, 0.05, "M909 1070C924 1084 936 1104 942 1132"],
  [3.7, 0.72, "M798 560C797 650 789 760 788 866"],
  [2.64, 0, "M788 866C780 900 742 930 716 962C692 992 676 1030 670 1076C666 1120 666 1170 668 1232", 2.2],
  [2.64, 0, "M788 866C798 900 832 926 858 958C884 990 902 1028 910 1074C916 1120 916 1170 912 1232", 2.2],
  [1.6, 0.05, "M788 786C770 790 752 796 728 812"],
  [1.6, 0.05, "M788 796C808 798 832 804 856 818"],
  [2.4, 0.72, ARM],
  [1.68, 0.72, FOREARM],
  [1.52, 0.72, "M1062 838C1064 872 1084 920 1104 962C1118 996 1132 1030 1142 1062C1144 1082 1146 1098 1150 1112"],
  [1.2, 0.72, "M1200 1104C1196 1126 1178 1136 1164 1134C1154 1132 1150 1122 1150 1112"],
  [0.96, 0.3, FINGER],
  [0.88, 0.2, "M1176 1135C1178 1170 1176 1210 1172 1292"],
  [0.88, 0.2, "M1162 1134C1154 1170 1148 1210 1146 1286"],
  [0.8, 0.2, "M1150 1116C1132 1140 1122 1180 1116 1254"],
  [0.96, 0.2, "M1198 1100C1216 1126 1240 1168 1264 1204"],
  [2.4, 0.72, "M786 456C772 430 744 415 712 414C692 412.5 668 417 648 429C620 447 596 462 588 492C576 560 558 630 540 690C530 728 520 764 508 800"],
  [1.6, 0.1, "M508 800C480 836 452 868 416 908"],
  [1.44, 0.1, "M508 800C500 840 470 886 430 934"],
  // The neck: one branch goes in behind the angle of the jaw, the other stops short of it, well below the contact behind the ear.
  [2.08, 0.6, "M808 444C810 412 817 384 820 352C822 334 824 320 828 308"],
  [2.08, 0.6, "M790 450C778 414 758 380 750 346C746 322 742 304 738 290"],
  [1.44, 0, "M742 312C738 298 731 284 724 268"],
  [1.04, 0.05, "M824 326C832 308 842 296 852 288"],
];

/** Both collarbones, in body units. The arm arteries pass behind them. */
const COLLARBONES = [
  [[64, 163], [72, 159], [80, 157.4], [89, 158], [97, 162.6], [105, 166.2], [113, 164.4], [122, 160.6], [131, 159.5], [132, 166], [126, 169.8], [116, 171], [104, 171], [94, 169], [86, 164.5], [76, 163.5], [67, 167]],
  [[150, 165], [155, 162], [166, 162.4], [180, 160.8], [196, 158.8], [206, 160], [213, 163.6], [218, 168.5], [210, 169.5], [198, 168.6], [186, 169.4], [170, 169.6], [158, 170.2], [152, 169]],
];

export function along(way: string) {
  const v = way.replace(/L[\d. ]+/g, "").match(/-?[\d.]+/g)!.map(Number);
  let [x, y] = v;
  const points = [[x, y]];
  for (let i = 2; i < v.length; i += 6) {
    const [a, b, c, e, f, g] = v.slice(i, i + 6);
    const steps = Math.max(4, Math.round(Math.hypot(f - x, g - y) / 9));
    for (let k = 1; k <= steps; k++) {
      const t = k / steps, m = 1 - t;
      points.push([m ** 3 * x + 3 * m * m * t * a + 3 * m * t * t * c + t ** 3 * f, m ** 3 * y + 3 * m * m * t * b + 3 * m * t * t * e + t ** 3 * g]);
    }
    [x, y] = [f, g];
  }
  return points;
}

/** `c` draws in body units. `full`: how much wider than at rest. */
export function arteries(c: CanvasRenderingContext2D, full: number, colour: string) {
  c.save();
  c.translate(0, PLATE.y); c.scale(PLATE.scale, PLATE.scale); c.translate(PLATE.x, 0);
  const all = VESSELS.map(([width, end, way, hold = 1.3]) => {
    const p = along(way), last = p.length - 1;
    return p.map(([x, y], i) => {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(last, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const half = ((width * full) / PLATE.scale / 2) * (1 - (1 - end) * (i / last) ** hold);
      return { x, y, nx: -(b[1] - a[1]) / l, ny: (b[0] - a[0]) / l, half };
    });
  });
  const shape = (by: (half: number) => number, fill: string, least = 0) => {
    c.fillStyle = fill;
    all.forEach((v, n) => {
      if (VESSELS[n][0] <= least) return;
      c.beginPath();
      v.forEach((p) => c.lineTo(p.x + p.nx * by(p.half), p.y + p.ny * by(p.half)));
      for (let i = v.length - 1; i >= 0; i--) { const p = v[i]; c.lineTo(p.x - p.nx * by(p.half), p.y - p.ny * by(p.half)); }
      c.fill();
    });
  };
  shape((h) => h + Math.min(1.5, h), "#4d0d24");
  shape((h) => h, colour);
  // Short strokes across the shadow side.
  c.strokeStyle = "#4d0d24"; c.lineWidth = 1.1; c.beginPath();
  all.forEach((v, n) => {
    if (VESSELS[n][0] < 1.3) return;
    for (const { x, y, nx, ny, half } of v) {
      const s = nx + ny * 0.7 < 0 ? -1 : 1;
      c.moveTo(x + nx * s * half * 0.1, y + ny * s * half * 0.1); c.lineTo(x + nx * s * half, y + ny * s * half);
    }
  });
  c.stroke();
  c.translate(-1.3, -0.9);
  shape((h) => h * 0.26, "#f3b9ab", 1.3);
  c.restore();

  for (const bone of COLLARBONES) {
    c.beginPath(); bone.forEach(([x, y]) => c.lineTo(x, y)); c.closePath();
    c.globalCompositeOperation = "source-atop"; c.strokeStyle = "rgba(13,17,64,.8)"; c.lineWidth = 2.4; c.stroke();
    c.globalCompositeOperation = "destination-out"; c.fillStyle = "#000"; c.fill();
  }
  // The far arm goes out with the picture under it.
  const fade = c.createLinearGradient(-36, 0, 14, 0);
  fade.addColorStop(0, "#000"); fade.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = fade; c.fillRect(-60, 260, 75, 160);
  c.globalCompositeOperation = "source-over";
}
