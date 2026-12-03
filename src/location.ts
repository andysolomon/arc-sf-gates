export interface Position {
  line: number;
  column: number;
}

export interface SourceLocation {
  start: Position;
  end: Position;
}

export interface SfNode {
  type: string;
  loc: SourceLocation;
  range: [number, number];
  text: string;
  [key: string]: unknown;
}

export function lineStarts(source: string): number[] {
  const starts = [0];
  for (let index = 0; index < source.length; index += 1) {
    if (source[index] === "\n") starts.push(index + 1);
  }
  return starts;
}

export function positionAt(starts: number[], index: number): Position {
  let low = 0;
  let high = starts.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (starts[mid] <= index) low = mid + 1;
    else high = mid - 1;
  }
  const lineIndex = Math.max(0, low - 1);
  return { line: lineIndex + 1, column: index - starts[lineIndex] };
}

export function spanFrom(
  source: string,
  starts: number[],
  startIndex: number,
  endIndex: number,
): { loc: SourceLocation; range: [number, number]; text: string } {
  const range: [number, number] = [startIndex, endIndex];
  return {
    range,
    loc: { start: positionAt(starts, startIndex), end: positionAt(starts, endIndex) },
    text: source.slice(startIndex, endIndex),
  };
}
