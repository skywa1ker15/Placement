/**
 * Piece library. Each shape is a list of [row, col] offsets normalised to (0,0).
 * `weight` controls how often it appears, `tier` how "big/hard" it is (0 easy .. 3 hard).
 */
export interface Shape {
  id: string;
  cells: ReadonlyArray<readonly [number, number]>;
  w: number;
  h: number;
  weight: number;
  tier: number;
}

function parse(id: string, art: string, weight: number, tier: number): Shape {
  const rows = art.trim().split('/');
  const cells: [number, number][] = [];
  rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch === 'X') cells.push([r, c]);
    });
  });
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  return { id, cells, w, h, weight, tier };
}

export const SHAPES: readonly Shape[] = [
  parse('dot', 'X', 4, 0),
  parse('h2', 'XX', 6, 0),
  parse('v2', 'X/X', 6, 0),
  parse('h3', 'XXX', 6, 1),
  parse('v3', 'X/X/X', 6, 1),
  parse('h4', 'XXXX', 4, 2),
  parse('v4', 'X/X/X/X', 4, 2),
  parse('h5', 'XXXXX', 2, 3),
  parse('v5', 'X/X/X/X/X', 2, 3),
  parse('sq2', 'XX/XX', 7, 1),
  parse('sq3', 'XXX/XXX/XXX', 2, 3),
  parse('rect23', 'XXX/XXX', 3, 2),
  parse('rect32', 'XX/XX/XX', 3, 2),
  parse('diag2a', 'X./.X', 2, 1),
  parse('diag2b', '.X/X.', 2, 1),
  parse('corner_a', 'XX/X.', 5, 1),
  parse('corner_b', 'XX/.X', 5, 1),
  parse('corner_c', 'X./XX', 5, 1),
  parse('corner_d', '.X/XX', 5, 1),
  parse('l_a', 'X./X./XX', 3, 2),
  parse('l_b', '.X/.X/XX', 3, 2),
  parse('l_c', 'XXX/X..', 3, 2),
  parse('l_d', 'XXX/..X', 3, 2),
  parse('l_e', 'XX/X./X.', 3, 2),
  parse('l_f', 'XX/.X/.X', 3, 2),
  parse('l_g', 'X../XXX', 3, 2),
  parse('l_h', '..X/XXX', 3, 2),
  parse('bigl_a', 'X../X../XXX', 2, 3),
  parse('bigl_b', '..X/..X/XXX', 2, 3),
  parse('bigl_c', 'XXX/X../X..', 2, 3),
  parse('bigl_d', 'XXX/..X/..X', 2, 3),
  parse('t_up', '.X./XXX', 3, 2),
  parse('t_down', 'XXX/.X.', 3, 2),
  parse('t_left', '.X/XX/.X', 3, 2),
  parse('t_right', 'X./XX/X.', 3, 2),
  parse('s_h', '.XX/XX.', 3, 2),
  parse('z_h', 'XX./.XX', 3, 2),
  parse('s_v', 'X./XX/.X', 3, 2),
  parse('z_v', '.X/XX/X.', 3, 2),
  parse('plus', '.X./XXX/.X.', 2, 3),
  parse('u_up', 'X.X/XXX', 1, 3),
  parse('u_down', 'XXX/X.X', 1, 3),
];

export const SHAPE_BY_ID: ReadonlyMap<string, Shape> = new Map(SHAPES.map((s) => [s.id, s]));

export function getShape(id: string): Shape {
  const s = SHAPE_BY_ID.get(id);
  if (!s) throw new Error(`Unknown shape ${id}`);
  return s;
}
