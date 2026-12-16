/** Undo the pipeline's delta encoding: lines of [lon, lat]. */
export function decodeLines(
  lines: number[][],
  scale: number,
): [number, number][][] {
  return lines.map((line) => {
    const points: [number, number][] = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i + 1 < line.length; i += 2) {
      x += line[i]!;
      y += line[i + 1]!;
      points.push([x / scale, y / scale]);
    }
    return points;
  });
}
