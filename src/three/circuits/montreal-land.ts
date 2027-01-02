import type { Paint } from './own'
import { type Copse, lane, type Line } from './parts'

/**
 * Tarmac, yards, paths and mown grass round the circuit, and where its trees stand, traced from a satellite picture
 * and in the metres of the map.
 */

const [TAR, DARK, WORN] = ['#6d6a66', '#4b4a4b', '#6c6e70']
const [GREEN, RED, LUSH] = ['#0f4a34', '#c5342c', '#466b2b']

/** The tarmac inside the second corner, where the cars run wide out of the first. */
const INSIDE = [322, 158, 340, 160, 353, 163, 362, 171, 367, 181, 366, 196, 361, 208, 355, 217, 338, 217, 346, 205, 350, 192, 346, 182, 336, 172, 322, 168]
/** The field of tarmac straight on at the hairpin, as far as the stand behind it. */
const FIELD = [-104, -1664, -106, -1700, -108, -1746, -64, -1751, -54, -1716, -47, -1688, -50, -1666, -60, -1680, -76, -1684, -90, -1676]
/** The same on the outside of the eighth and ninth corner. */
const ESCAPE = [-197, -1032, -190, -1066, -181, -1116, -150, -1122, -112, -1124, -106, -1118, -124, -1090, -148, -1064, -176, -1052]

export const PAINT: Paint[] = [
  { color: DARK, area: INSIDE },
  { color: '#5a5959', area: FIELD },
  { color: WORN, area: ESCAPE },
  // Straight on at the third corner, along the old road by the river.
  { color: DARK, area: [-98, -394, -112, -396, -146, -404, -150, -428, -100, -432, -84, -410] },
  { color: TAR, area: [83, 76, 66, 62, 42, 41, 30, 28, 36, 20, 50, 32, 64, 44, 72, 54] },
  // The yard straight on at the sixth corner, with the road the circuit took before.
  { color: WORN, area: [-106, -392, -150, -404, -150, -428, -200, -428, -200, -444, -76, -444, -76, -404, -94, -380] },
  // Behind the stands of the second corner.
  { color: '#726d67', area: [412, 160, 470, 172, 500, 184, 498, 262, 470, 290, 440, 282, 404, 268, 396, 246, 412, 226, 418, 190] },
  { color: '#4e4a48', area: [-43, -1524, -26, -1524, -8, -1486, -42, -1478] },
  { color: '#7b746b', area: [-36, -1444, 2, -1448, 26, -1386, 42, -1378, 40, -1366, -36, -1374] },
  { color: '#8b837a', area: [-4, -1718, 6, -1718, 40, -1580, 36, -1574, 4, -1590] },
  // The road that crosses the grass before the hairpin, and the bridge to the other island.
  { color: TAR, area: [-104, -1546, -62, -1547, -42, -1550, -30, -1546, -18, -1532, -30, -1532, -48, -1532, -56, -1524, -104, -1524] },
  // Sand between the straight and the long low stand, where volleyball is played in summer.
  { color: '#b39a72', area: [318, -90, 326, -92, 331, -20, 330, 8, 319, 8] },
  // Land behind the pits, down to the basin.
  { color: '#827e79', area: [353, -92, 392, -130, 440, 140, 404, 156] },
  // The path by the river, and the one round the lake.
  lane('#7c7973', 5, 312, 262, 262, 218, 210, 190, 140, 138, 60, 56, 36, 28, -20, -42, -70, -112, -140, -210, -186, -300, -206, -370),
  lane('#7c7973', 5, -106, -1040, -114, -1080, -140, -1210, -106, -1350, -96, -1430, -98, -1540, -110, -1660, -118, -1740, -122, -1860),
  lane('#9a948b', 4, 200, 92, 226, 98, 262, 66, 284, 30, 290, -20, 283, -90, 270, -160, 262, -240),
  // The service road on the bank of the basin.
  lane('#7c7973', 5, 74, -1390, 104, -1290, 130, -1180, 160, -1040, 196, -880, 232, -720, 262, -580, 290, -470, 305, -420),
  // Grass is kept bright and short inside the corners.
  { color: LUSH, soft: true, strength: 0.55, area: [344, 22, 372, 122, 377, 160, 354, 152, 338, 142, 335, 116, 339, 74] },
  { color: LUSH, soft: true, strength: 0.55, area: [366, 176, 374, 180, 379, 192, 378, 206, 370, 216, 360, 218, 366, 204, 369, 190] },
  { color: LUSH, soft: true, strength: 0.55, area: [-78, -1668, -66, -1672, -57, -1664, -52, -1640, -48, -1600, -42, -1552, -60, -1549, -68, -1590, -76, -1634] },
  { color: LUSH, soft: true, strength: 0.55, area: [-206, -424, -152, -428, -152, -406, -186, -402, -200, -410] },
  // Red stripes where the lane from the pits comes back beside the road.
  { color: RED, wide: 2.6, path: [350, -6, 348, 26, 343, 66] },
  { color: RED, wide: 2.2, path: [354, 2, 350, 30] },
  // The carpet inside the hairpin.
  { color: GREEN, area: [-77, -1665, -71, -1670, -64, -1670, -58, -1664, -54, -1650, -54, -1638, -75, -1634, -78, -1650] },
]

const [BIG, MID, LOW] = [0.76, 0.62, 0.42]
/** Rows of trees: metres between two of them, their size and kind, and the way they follow. */
export const LINES: readonly Line[] = [
  // Maples and willows between the road and the river, from the second corner to the bridge.
  [13, LOW, 'broadleaf', 290, 262, 262, 232, 215, 203, 142, 150], [7, BIG, 'broadleaf', 135, 144, 48, 62, -32, -36, -94, -116, -162, -218, -204, -340],
  [6, MID, 'broadleaf', 100, 102, 50, 52, -24, -40, -86, -118, -152, -224, -196, -344, -222, -420, -240, -480],
  [7, MID, 'broadleaf', -246, -480, -252, -580, -258, -680, -258, -760, -253, -840, -240, -920, -226, -975],
  [8, BIG, 'broadleaf', -252, -500, -258, -600, -263, -700, -262, -800, -250, -890],
  // Between the riverside path and the third to sixth corner.
  [8, BIG, 'broadleaf', 20, 4, -30, -66, -74, -138, -122, -226, -124, -300, -130, -360], [8, MID, 'broadleaf', 48, 8, 0, -58, -46, -116], [8, MID, 'broadleaf', -106, -236, -106, -300, -114, -360],
  // The bank of the channel on the left of the way to the hairpin, with poplars like columns among them.
  [6, BIG, 'broadleaf', -206, -1000, -192, -1040, -176, -1135, -166, -1170, -148, -1230, -132, -1310, -120, -1400, -116, -1490], [7, MID, 'broadleaf', -116, -1560, -122, -1640, -126, -1720, -132, -1800],
  [9, 0.8, 'cypress', -106, -1180, -88, -1290, -78, -1380], [10, MID, 'broadleaf', -112, -1180, -100, -1290, -84, -1400], [9, MID, 'broadleaf', -76, -1510, -72, -1476, -70, -1440],
  // On the right of it, along the water of the gardens.
  [7, MID, 'broadleaf', -98, -1064, -82, -1160, -66, -1240, -48, -1330, -42, -1420],
  // The far bank of the basin: a dense belt, two rows deep.
  [9, BIG, 'broadleaf', 92, -1860, 128, -1700, 166, -1520, 214, -1310, 290, -1000, 352, -740, 414, -500, 446, -350, 480, -190, 520, -20, 556, 130],
  [10, BIG, 'broadleaf', 102, -1850, 138, -1690, 178, -1508, 226, -1300, 300, -992, 362, -732, 424, -494, 456, -344, 490, -184, 530, -14, 568, 140],
  // Beside the straight before the last chicane, and behind the stands opposite the pits.
  [9, MID, 'broadleaf', 108, -1180, 128, -1080, 150, -960, 170, -880], [8, MID, 'broadleaf', 214, -700, 224, -640, 234, -580], [7, MID, 'broadleaf', 222, -500, 230, -440, 238, -390, 252, -330, 262, -290],
  [8, MID, 'broadleaf', 270, -222, 280, -170, 291, -110, 298, -60, 300, 0], [7, BIG, 'broadleaf', 296, 62, 292, 110, 300, 150],
  [11, LOW, 'broadleaf', 320, 190, 300, 192, 262, 182, 226, 166, 180, 128], [8, MID, 'broadleaf', 170, 122, 120, 84, 96, 52],
  // Round the back of the big stands of the second corner.
  [9, BIG, 'broadleaf', 404, 306, 440, 300, 470, 306, 500, 290, 520, 260],
]
/** Single thickets: where, how wide, how many trees, and their size. */
export const COPSES: Copse[] = [[-96, -1812, 12, 7, 0.65], [-62, -1842, 16, 9, 0.65], [-40, -1812, 10, 5, 0.65], [-30, -1900, 22, 9, 0.65], [414, 286, 7, 4, 0.72], [30, -1566, 12, 7, 0.65], [14, -1548, 8, 5, 0.58], [2, -1528, 9, 6, 0.55], [6, -1574, 9, 6, 0.55], [-10, -1776, 14, 7, 0.58], [56, -1500, 10, 6, 0.65], [-150, -378, 22, 14, 0.72], [30, 14, 12, 8, 0.72], [338, 196, 7, 5, 0.76]]
