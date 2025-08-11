import { DICTIONARY } from "./dictionary.js";

const COLS = 10;
const ROWS = 20;
const CELL = 30; // pixels

const SHAPES = [
  // Tetromino shapes defined as arrays of [x,y] coords
  // I, O, T, S, Z, J, L
  { name: "I", cells: [[-2,0],[-1,0],[0,0],[1,0]] },
  { name: "O", cells: [[0,0],[1,0],[0,1],[1,1]] },
  { name: "T", cells: [[-1,0],[0,0],[1,0],[0,1]] },
  { name: "S", cells: [[-1,1],[0,1],[0,0],[1,0]] },
  { name: "Z", cells: [[-1,0],[0,0],[0,1],[1,1]] },
  { name: "J", cells: [[-1,0],[-1,1],[0,0],[1,0]] },
  { name: "L", cells: [[-1,0],[0,0],[1,0],[1,1]] }
];

function randLetter() {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return letters[Math.floor(Math.random()*letters.length)];
}

function makeEmptyGrid() {
  const g = [];
  for (let y=0;y<ROWS;y++){
    g[y]=new Array(COLS).fill(null);
  }
  return g;
}

export class Game {
  constructor(boardCanvas, nextCanvas, onUpdate) {
    this.boardCanvas = boardCanvas;
    this.nextCanvas = nextCanvas;
    this.onUpdate = onUpdate;
    this.ctx = boardCanvas.getContext("2d");
    this.nextCtx = nextCanvas.getContext("2d");
    this.grid = makeEmptyGrid();
    this.score = 0;
    this.dropInterval = 800;
    this.resetPiece();
    this.nextPiece = this.randomPiece();
    this.lastTime = 0;
    this.accumulator = 0;
    this.gameOver = false;
    this.draw();
  }

  resetPiece() {
    this.piece = this.nextPiece || this.randomPiece();
    this.piece.x = Math.floor(COLS/2);
    this.piece.y = 0;
    this.nextPiece = this.randomPiece();
    if (this.collides(this.piece, 0, 0)) {
      this.gameOver = true;
    }
  }

  randomPiece() {
    const s = SHAPES[Math.floor(Math.random()*SHAPES.length)];
    // clone and assign random letters per cell
    const cells = s.cells.map(c => ({x:c[0], y:c[1], l: randLetter()}));
    return { name: s.name, cells, x: Math.floor(COLS/2), y: 0 };
  }

  rotatePiece(piece) {
    // Rotate 90deg: (x,y) -> (-y,x)
    const rotated = {...piece, cells: piece.cells.map(c=>({x:-c.y, y:c.x, l:c.l}))};
    return rotated;
  }

  collides(piece, dx, dy) {
    for (const c of piece.cells) {
      const x = piece.x + c.x + dx;
      const y = piece.y + c.y + dy;
      if (x < 0 || x >= COLS || y >= ROWS) return true;
      if (y>=0 && this.grid[y][x]) return true;
    }
    return false;
  }

  lockPiece() {
    for (const cell of this.piece.cells) {
      const x = this.piece.x + cell.x;
      const y = this.piece.y + cell.y;
      if (y >= 0 && y < ROWS && x>=0 && x<COLS) {
        this.grid[y][x] = { l: cell.l };
      }
    }
    this.clearWords();
    this.resetPiece();
  }

  clearWords() {
    // For each row, find contiguous sequences of non-empty of len>=3 and check DICTIONARY
    let clearedAny = false;
    for (let y=0;y<ROWS;y++){
      let x=0;
      while (x < COLS) {
        if (!this.grid[y][x]) { x++; continue; }
        let start = x;
        let letters = "";
        while (x<COLS && this.grid[y][x]) {
          letters += this.grid[y][x].l;
          x++;
        }
        // Now check all substrings length>=3 within start..x-1
        for (let s=0; s<=letters.length-3; s++){
          for (let len=3; s+len<=letters.length; len++){
            const word = letters.substring(s, s+len);
            if (DICTIONARY.has(word.toUpperCase()) || DICTIONARY.has(word.split("").reverse().join("").toUpperCase())) {
              // clear the cells corresponding to this word
              const clearStart = start + s;
              for (let cx = clearStart; cx < clearStart + len; cx++){
                this.grid[y][cx] = null;
              }
              this.score += len*10;
              clearedAny = true;
            }
          }
        }
      }
    }
    if (clearedAny) {
      this.collapseGrid();
      if (this.onUpdate) this.onUpdate(this);
    }
  }

  collapseGrid() {
    for (let x=0;x<COLS;x++){
      let write = ROWS-1;
      for (let y=ROWS-1;y>=0;y--){
        if (this.grid[y][x]) {
          if (y !== write) {
            this.grid[write][x] = this.grid[y][x];
            this.grid[y][x] = null;
          }
          write--;
        }
      }
      // fill above with nulls
      for (let y=write;y>=0;y--) this.grid[y][x] = null;
    }
  }

  move(dx) {
    if (!this.collides(this.piece, dx, 0)) {
      this.piece.x += dx;
      if (this.onUpdate) this.onUpdate(this);
    }
  }

  rotate() {
    const rotated = this.rotatePiece(this.piece);
    // try wall kicks: 0, ±1, ±2
    const kicks = [0, -1, 1, -2, 2];
    for (const k of kicks) {
      rotated.x = this.piece.x + k;
      rotated.y = this.piece.y;
      if (!this.collides(rotated, 0, 0)) {
        this.piece = rotated;
        if (this.onUpdate) this.onUpdate(this);
        return;
      }
    }
  }

  softDrop() {
    if (!this.collides(this.piece, 0, 1)) {
      this.piece.y += 1;
    } else {
      this.lockPiece();
    }
    if (this.onUpdate) this.onUpdate(this);
  }

  hardDrop() {
    while (!this.collides(this.piece, 0, 1)) {
      this.piece.y += 1;
    }
    this.lockPiece();
    if (this.onUpdate) this.onUpdate(this);
  }

  update(delta) {
    if (this.gameOver) return;
    this.accumulator += delta;
    if (this.accumulator > this.dropInterval) {
      this.accumulator = 0;
      if (!this.collides(this.piece, 0, 1)) {
        this.piece.y += 1;
      } else {
        this.lockPiece();
      }
    }
    this.draw();
  }

  drawCell(ctx, x, y, letter, highlight=false) {
    const px = x*CELL;
    const py = y*CELL;
    ctx.fillStyle = highlight ? "#0ea5a4" : "#0b1220";
    ctx.fillRect(px+1, py+1, CELL-2, CELL-2);
    ctx.fillStyle = "#a9f0f6";
    ctx.font = "bold 18px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(letter, px + CELL/2, py + CELL/2 + 1);
  }

  drawGrid() {
    const ctx = this.ctx;
    ctx.clearRect(0,0,this.boardCanvas.width,this.boardCanvas.height);
    // background
    ctx.fillStyle = "#071426";
    ctx.fillRect(0,0,this.boardCanvas.width,this.boardCanvas.height);
    // draw locked cells
    for (let y=0;y<ROWS;y++){
      for (let x=0;x<COLS;x++){
        const cell = this.grid[y][x];
        if (cell) {
          this.drawCell(ctx, x, y, cell.l);
        } else {
          // empty cell background
          ctx.fillStyle = "#05202b";
          ctx.fillRect(x*CELL+1, y*CELL+1, CELL-2, CELL-2);
        }
      }
    }
    // draw falling piece
    for (const c of this.piece.cells) {
      const x = this.piece.x + c.x;
      const y = this.piece.y + c.y;
      if (y >= 0) this.drawCell(ctx, x, y, c.l, true);
    }
    // grid lines
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let x=0;x<=COLS;x++){
      ctx.beginPath();
      ctx.moveTo(x*CELL,0);
      ctx.lineTo(x*CELL, ROWS*CELL);
      ctx.stroke();
    }
    for (let y=0;y<=ROWS;y++){
      ctx.beginPath();
      ctx.moveTo(0,y*CELL);
      ctx.lineTo(COLS*CELL, y*CELL);
      ctx.stroke();
    }
  }

  drawNext() {
    const ctx = this.nextCtx;
    const size = this.nextCanvas.width;
    ctx.clearRect(0,0,size,size);
    ctx.fillStyle = "#071426";
    ctx.fillRect(0,0,size,size);
    const offsetX = size/2;
    const offsetY = size/2;
    ctx.font = "bold 18px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const scale = 18;
    for (const c of this.nextPiece.cells) {
      const px = offsetX + c.x*scale;
      const py = offsetY + c.y*scale;
      ctx.fillStyle = "#0b1220";
      ctx.fillRect(px-14, py-14, 28, 28);
      ctx.fillStyle = "#a9f0f6";
      ctx.fillText(c.l, px, py+1);
    }
  }

  draw() {
    this.drawGrid();
    this.drawNext();
    if (this.onUpdate) this.onUpdate(this);
  }

  restart() {
    this.grid = makeEmptyGrid();
    this.score = 0;
    this.accumulator = 0;
    this.gameOver = false;
    this.nextPiece = this.randomPiece();
    this.resetPiece();
    this.draw();
  }
}

export { CELL, COLS, ROWS };
