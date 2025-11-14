export function generateMaze(rows, cols) {
  const grid = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({
      visited: false,
      walls: { top: true, right: true, bottom: true, left: true }
    }))
  );

  const stack = [];
  const startRow = 0;
  const startCol = Math.floor(Math.random() * cols);
  const exitRow = rows - 1;
  const exitCol = Math.floor(Math.random() * cols);

  const carve = (r, c) => {
    grid[r][c].visited = true;
    const dirs = shuffle([
      [0, -1, 'left', 'right'],
      [0, 1, 'right', 'left'],
      [-1, 0, 'top', 'bottom'],
      [1, 0, 'bottom', 'top']
    ]);
    for (const [dr, dc, wall, opp] of dirs) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (!grid[nr][nc].visited) {
        grid[r][c].walls[wall] = false;
        grid[nr][nc].walls[opp] = false;
        stack.push([r, c]);
        carve(nr, nc);
      }
    }
    const last = stack.pop();
    if (last) carve(last[0], last[1]);
  };

  carve(startRow, startCol);
  // open entrance and exit
  grid[startRow][startCol].walls.top = false;
  grid[exitRow][exitCol].walls.bottom = false;

  return {
    grid,
    start: { row: startRow, col: startCol },
    exit: { row: exitRow, col: exitCol }
  };
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}