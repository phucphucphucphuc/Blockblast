/**
 * Block Cascade — Vanilla JS Puzzle Game
 * Single-file logic module, no external dependencies.
 */
(function() {
  'use strict';

  // ─── CONSTANTS ──────────────────────────────────────────────
  const BOARD_SIZE = 8;
  const TRAY_SIZE = 3;
  const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;

  // Piece definitions: each is an array of [r, c] offsets from origin (top-left of bounding box)
  const PIECE_DEFS = [
    // Singles
    { name: 'Mon', cells: [[0,0]], color: 1 },

    // 2-cell
    { name: 'Dom-H', cells: [[0,0],[0,1]], color: 2 },
    { name: 'Dom-V', cells: [[0,0],[1,0]], color: 2 },

    // 3-cell lines
    { name: 'Tri-H', cells: [[0,0],[0,1],[0,2]], color: 3 },
    { name: 'Tri-V', cells: [[0,0],[1,0],[2,0]], color: 3 },

    // 4-cell lines
    { name: 'Quad-H', cells: [[0,0],[0,1],[0,2],[0,3]], color: 4 },
    { name: 'Quad-V', cells: [[0,0],[1,0],[2,0],[3,0]], color: 4 },

    // 5-cell lines
    { name: 'Quin-H', cells: [[0,0],[0,1],[0,2],[0,3],[0,4]], color: 5 },
    { name: 'Quin-V', cells: [[0,0],[1,0],[2,0],[3,0],[4,0]], color: 5 },

    // 2x2 square
    { name: 'Square', cells: [[0,0],[0,1],[1,0],[1,1]], color: 6 },

    // L-shapes 3-cell (4 orientations)
    { name: 'L3-1', cells: [[0,0],[1,0],[1,1]], color: 7 },
    { name: 'L3-2', cells: [[0,0],[0,1],[1,0]], color: 7 },
    { name: 'L3-3', cells: [[0,0],[0,1],[1,1]], color: 7 },
    { name: 'L3-4', cells: [[0,1],[1,0],[1,1]], color: 7 },

    // L-shapes 4-cell (4 orientations)
    { name: 'L4-1', cells: [[0,0],[1,0],[2,0],[2,1]], color: 8 },
    { name: 'L4-2', cells: [[0,0],[0,1],[0,2],[1,0]], color: 8 },
    { name: 'L4-3', cells: [[0,0],[0,1],[1,1],[2,1]], color: 8 },
    { name: 'L4-4', cells: [[0,2],[1,0],[1,1],[1,2]], color: 8 },

    // T-shapes 4-cell (4 orientations)
    { name: 'T-1', cells: [[0,0],[0,1],[0,2],[1,1]], color: 1 },
    { name: 'T-2', cells: [[0,1],[1,0],[1,1],[2,1]], color: 1 },
    { name: 'T-3', cells: [[1,0],[1,1],[1,2],[0,1]], color: 1 },
    { name: 'T-4', cells: [[0,0],[1,0],[2,0],[1,1]], color: 1 },

    // S/Z shapes 4-cell (2 orientations each)
    { name: 'S-1', cells: [[0,1],[0,2],[1,0],[1,1]], color: 2 },
    { name: 'S-2', cells: [[0,0],[1,0],[1,1],[2,1]], color: 2 },
    { name: 'Z-1', cells: [[0,0],[0,1],[1,1],[1,2]], color: 3 },
    { name: 'Z-2', cells: [[0,1],[1,0],[1,1],[2,0]], color: 3 },

    // Plus shape 5-cell
    { name: 'Plus', cells: [[0,1],[1,0],[1,1],[1,2],[2,1]], color: 4 },
  ];

  const COLOR_VARS = [
    'var(--cell-filled-1)',
    'var(--cell-filled-2)',
    'var(--cell-filled-3)',
    'var(--cell-filled-4)',
    'var(--cell-filled-5)',
    'var(--cell-filled-6)',
    'var(--cell-filled-7)',
    'var(--cell-filled-8)',
  ];

  // Scoring
  const POINTS_PER_CELL = 1;
  const POINTS_PER_CLEARED_CELL = 10;
  const COMBO_BONUS_BASE = 50;

  // ─── STATE ──────────────────────────────────────────────────
  let board = [];
  let tray = [];
  let score = 0;
  let bestScore = 0;
  let combo = 0;
  let gameOver = false;
  let animating = false;

  // Input state
  let selectedTrayIndex = -1;
  let cursorPos = { r: 0, c: 0 };
  let dragState = {
    active: false,
    pieceIndex: -1,
    pieceDef: null,
    startX: 0,
    startY: 0,
    offsetX: 0,
    offsetY: 0,
    ghostEl: null,
  };

  // ─── DOM ELEMENTS ───────────────────────────────────────────
  const boardEl = document.getElementById('board');
  const trayEl = document.getElementById('tray');
  const scoreEl = document.getElementById('score');
  const bestScoreEl = document.getElementById('best-score');
  const comboEl = document.getElementById('combo');
  const restartBtn = document.getElementById('restart-btn');
  const helpBtn = document.getElementById('help-btn');
  const helpModal = document.getElementById('help-modal');
  const helpClose = document.getElementById('help-close');
  const gameOverModal = document.getElementById('gameover-modal');
  const playAgainBtn = document.getElementById('play-again');
  const gameOverClose = document.getElementById('gameover-close');
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');
  const newBestMsg = document.getElementById('new-best-msg');
  const ghostPieceEl = document.getElementById('ghost-piece');
  const liveRegion = document.getElementById('live-region');

  // ─── UTILITIES ──────────────────────────────────────────────
  function $(sel, ctx = document) { return ctx.querySelector(sel); }
  function $$(sel, ctx = document) { return Array.from(ctx.querySelectorAll(sel)); }

  function announce(msg) {
    liveRegion.textContent = '';
    requestAnimationFrame(() => { liveRegion.textContent = msg; });
  }

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function getPieceBounds(cells) {
    let minR = Infinity, minC = Infinity, maxR = -Infinity, maxC = -Infinity;
    for (const [r, c] of cells) {
      minR = Math.min(minR, r);
      minC = Math.min(minC, c);
      maxR = Math.max(maxR, r);
      maxC = Math.max(maxC, c);
    }
    return { height: maxR - minR + 1, width: maxC - minC + 1, minR, minC };
  }

  function normalizePiece(cells) {
    const { minR, minC } = getPieceBounds(cells);
    return cells.map(([r, c]) => [r - minR, c - minC]);
  }

  // ─── STORAGE ────────────────────────────────────────────────
  function loadBestScore() {
    try {
      const stored = localStorage.getItem('blockCascadeBest');
      if (stored) bestScore = parseInt(stored, 10) || 0;
    } catch (e) { bestScore = 0; }
  }

  function saveBestScore() {
    try {
      localStorage.setItem('blockCascadeBest', String(bestScore));
    } catch (e) {}
  }

  // ─── BOARD LOGIC ────────────────────────────────────────────
  function createEmptyBoard() {
    return Array(CELL_COUNT).fill(0);
  }

  function idx(r, c) { return r * BOARD_SIZE + c; }

  function inBounds(r, c) { return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE; }

  function getCell(r, c) { return inBounds(r, c) ? board[idx(r, c)] : -1; }

  function setCell(r, c, val) { if (inBounds(r, c)) board[idx(r, c)] = val; }

  function canPlace(pieceDef, startR, startC) {
    const cells = pieceDef.cells;
    for (const [dr, dc] of cells) {
      const r = startR + dr;
      const c = startC + dc;
      if (!inBounds(r, c) || getCell(r, c) !== 0) return false;
    }
    return true;
  }

  function placePiece(pieceDef, startR, startC, color) {
    const cells = pieceDef.cells;
    for (const [dr, dc] of cells) {
      const r = startR + dr;
      const c = startC + dc;
      setCell(r, c, color);
    }
  }

  function findFullLines() {
    const fullRows = [];
    const fullCols = [];

    for (let r = 0; r < BOARD_SIZE; r++) {
      let full = true;
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (getCell(r, c) === 0) { full = false; break; }
      }
      if (full) fullRows.push(r);
    }

    for (let c = 0; c < BOARD_SIZE; c++) {
      let full = true;
      for (let r = 0; r < BOARD_SIZE; r++) {
        if (getCell(r, c) === 0) { full = false; break; }
      }
      if (full) fullCols.push(c);
    }

    return { rows: fullRows, cols: fullCols };
  }

  function clearLines(rows, cols) {
    let clearedCells = 0;

    for (const r of rows) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (getCell(r, c) !== 0) { setCell(r, c, 0); clearedCells++; }
      }
    }

    for (const c of cols) {
      for (let r = 0; r < BOARD_SIZE; r++) {
        if (getCell(r, c) !== 0) { setCell(r, c, 0); clearedCells++; }
      }
    }

    return clearedCells;
  }

  function anyPieceCanFit(pieceDefs) {
    for (const def of pieceDefs) {
      const { height, width } = getPieceBounds(def.cells);
      for (let r = 0; r <= BOARD_SIZE - height; r++) {
        for (let c = 0; c <= BOARD_SIZE - width; c++) {
          if (canPlace(def, r, c)) return true;
        }
      }
    }
    return false;
  }

  // ─── TRAY / PIECE GENERATION ────────────────────────────────
  function generateTrayPieces() {
    const pieces = [];
    for (let i = 0; i < TRAY_SIZE; i++) {
      const def = PIECE_DEFS[Math.floor(Math.random() * PIECE_DEFS.length)];
      pieces.push({ ...def, id: Date.now() + i + Math.random() });
    }
    return pieces;
  }

  // ─── RENDERING ──────────────────────────────────────────────
  function renderBoard() {
    boardEl.innerHTML = '';
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.r = r;
        cell.dataset.c = c;
        cell.setAttribute('role', 'gridcell');
        cell.setAttribute('aria-label', `Row ${r + 1}, Column ${c + 1}`);
        cell.setAttribute('tabindex', '-1');

        const val = getCell(r, c);
        if (val !== 0) {
          cell.classList.add('filled');
          cell.style.background = COLOR_VARS[(val - 1) % COLOR_VARS.length];
        }

        if (r === cursorPos.r && c === cursorPos.c && selectedTrayIndex >= 0 && !gameOver && !animating) {
          cell.classList.add('cursor');
        }

        boardEl.appendChild(cell);
      }
    }
  }

  function renderTray() {
    trayEl.innerHTML = '';
    for (let i = 0; i < TRAY_SIZE; i++) {
      const piece = tray[i];
      const wrapper = document.createElement('div');
      wrapper.className = 'tray-piece' + (piece ? '' : ' empty');
      wrapper.dataset.index = i;
      wrapper.setAttribute('role', 'listitem');
      wrapper.setAttribute('aria-label', piece ? `Piece ${i + 1}: ${piece.name}, ${piece.cells.length} cells` : 'Empty slot');
      wrapper.setAttribute('tabindex', '0');

      if (i === selectedTrayIndex) wrapper.classList.add('selected');

      const mini = document.createElement('div');
      mini.className = 'piece-mini';
      const { height, width } = getPieceBounds(piece ? piece.cells : []);
      mini.style.gridTemplateColumns = `repeat(${width}, 24px)`;
      mini.style.gridTemplateRows = `repeat(${height}, 24px)`;

      if (piece) {
        const normalized = normalizePiece(piece.cells);
        const grid = Array(height * width).fill(null);
        for (const [r, c] of normalized) grid[r * width + c] = true;

        for (let idx = 0; idx < height * width; idx++) {
          const cell = document.createElement('div');
          cell.className = 'mini-cell';
          if (grid[idx]) {
            cell.style.background = COLOR_VARS[(piece.color - 1) % COLOR_VARS.length];
          } else {
            cell.style.visibility = 'hidden';
          }
          mini.appendChild(cell);
        }
      }

      const label = document.createElement('span');
      label.className = 'piece-label';
      label.textContent = piece ? piece.name : '—';

      const hint = document.createElement('span');
      hint.className = 'key-hint';
      hint.textContent = i + 1;

      wrapper.appendChild(mini);
      wrapper.appendChild(label);
      wrapper.appendChild(hint);
      trayEl.appendChild(wrapper);
    }
  }

  function updateStats() {
    scoreEl.textContent = score;
    bestScoreEl.textContent = bestScore;
    comboEl.textContent = combo;

    if (bestScore > 0 && score >= bestScore) {
      bestScoreEl.classList.add('new-best');
    } else {
      bestScoreEl.classList.remove('new-best');
    }

    const comboStat = $('.stat.combo');
    if (combo > 0) {
      comboStat.classList.add('active');
      setTimeout(() => comboStat.classList.remove('active'), 500);
    }
  }

  function highlightCells(pieceDef, startR, startC, valid) {
    $$('.cell.highlight-valid, .cell.highlight-invalid', boardEl).forEach(el => {
      el.classList.remove('highlight-valid', 'highlight-invalid');
    });

    if (!pieceDef) return;

    const cells = pieceDef.cells;
    for (const [dr, dc] of cells) {
      const r = startR + dr;
      const c = startC + dc;
      if (inBounds(r, c)) {
        const cellEl = $(`.cell[data-r="${r}"][data-c="${c}"]`, boardEl);
        if (cellEl) cellEl.classList.add(valid ? 'highlight-valid' : 'highlight-invalid');
      }
    }
  }

  function clearHighlights() {
    $$('.cell.highlight-valid, .cell.highlight-invalid', boardEl).forEach(el => {
      el.classList.remove('highlight-valid', 'highlight-invalid');
    });
  }

  function animateLineClear(rows, cols, callback) {
    animating = true;
    const cellsToClear = [];

    for (const r of rows) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (getCell(r, c) !== 0) cellsToClear.push({ r, c });
      }
    }
    for (const c of cols) {
      for (let r = 0; r < BOARD_SIZE; r++) {
        if (getCell(r, c) !== 0) cellsToClear.push({ r, c });
      }
    }

    const uniqueCells = Array.from(new Set(cellsToClear.map(c => `${c.r},${c.c}`)))
      .map(s => ({ r: +s.split(',')[0], c: +s.split(',')[1] }));

    uniqueCells.forEach(({ r, c }) => {
      const cellEl = $(`.cell[data-r="${r}"][data-c="${c}"]`, boardEl);
      if (cellEl) cellEl.classList.add('clearing');
    });

    // Screen shake
    const boardWrapper = $('#board-wrapper');
    if (boardWrapper) {
      boardWrapper.classList.add('shaking');
      setTimeout(() => boardWrapper.classList.remove('shaking'), 300);
    }

    // Explosion particles at cleared cell centers
    const boardRect = boardEl.getBoundingClientRect();
    const cellSize = boardRect.width / BOARD_SIZE;

    uniqueCells.forEach(({ r, c }) => {
      // Get the cell element to calculate its position relative to boardWrapper
      const cellEl = $(`.cell[data-r="${r}"][data-c="${c}"]`, boardEl);
      if (!cellEl) return;

      const cellRect = cellEl.getBoundingClientRect();
      const wrapperRect = boardWrapper.getBoundingClientRect();

      // Position relative to boardWrapper
      const centerX = cellRect.left - wrapperRect.left + cellRect.width / 2;
      const centerY = cellRect.top - wrapperRect.top + cellRect.height / 2;
      const particleSize = Math.min(cellRect.width, cellRect.height) * 0.7;

      // Get the cell's color
      const cellColor = cellEl.style.background || COLOR_VARS[0];

      // Create 8 particles per cell, exploding outward
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const distance = 40 + Math.random() * 30;
        const tx = Math.cos(angle) * distance;
        const ty = Math.sin(angle) * distance;

        const particle = document.createElement('div');
        particle.className = 'cell exploding';
        particle.style.position = 'absolute';
        particle.style.left = `${centerX}px`;
        particle.style.top = `${centerY}px`;
        particle.style.width = `${particleSize}px`;
        particle.style.height = `${particleSize}px`;
        particle.style.borderRadius = '25%';
        particle.style.transformOrigin = 'center';
        particle.style.pointerEvents = 'none';
        particle.style.zIndex = '100';
        particle.style.background = cellColor;
        particle.style.setProperty('--tx', `${tx}px`);
        particle.style.setProperty('--ty', `${ty}px`);

        boardWrapper.appendChild(particle);

        // Remove after animation
        setTimeout(() => particle.remove(), 400);
      }
    });

    setTimeout(() => {
      uniqueCells.forEach(({ r, c }) => setCell(r, c, 0));
      renderBoard();
      animating = false;
      if (callback) callback();
    }, 350);
  }

  function animatePlace(pieceDef, startR, startC, callback) {
    animating = true;
    const cells = pieceDef.cells;
    cells.forEach(([dr, dc], i) => {
      const r = startR + dr;
      const c = startC + dc;
      const cellEl = $(`.cell[data-r="${r}"][data-c="${c}"]`, boardEl);
      if (cellEl) {
        cellEl.style.animationDelay = `${i * 30}ms`;
        cellEl.classList.add('placing');
      }
    });

    setTimeout(() => {
      cells.forEach(([dr, dc]) => {
        const r = startR + dr;
        const c = startC + dc;
        const cellEl = $(`.cell[data-r="${r}"][data-c="${c}"]`, boardEl);
        if (cellEl) cellEl.classList.remove('placing');
      });
      animating = false;
      if (callback) callback();
    }, 300 + cells.length * 30);
  }

  // ─── GHOST PIECE (DRAG PREVIEW) ────────────────────────────
  function buildGhostPiece(pieceDef) {
    ghostPieceEl.innerHTML = '';
    const { height, width } = getPieceBounds(pieceDef.cells);
    ghostPieceEl.style.gridTemplateColumns = `repeat(${width}, 32px)`;
    ghostPieceEl.style.gridTemplateRows = `repeat(${height}, 32px)`;

    const normalized = normalizePiece(pieceDef.cells);
    const grid = Array(height * width).fill(null);
    for (const [r, c] of normalized) grid[r * width + c] = true;

    for (let idx = 0; idx < height * width; idx++) {
      const cell = document.createElement('div');
      cell.className = 'ghost-cell';
      if (grid[idx]) {
        cell.style.background = COLOR_VARS[(pieceDef.color - 1) % COLOR_VARS.length];
      } else {
        cell.style.visibility = 'hidden';
      }
      ghostPieceEl.appendChild(cell);
    }
  }

  function showGhostAt(x, y, valid) {
    ghostPieceEl.style.left = `${x}px`;
    ghostPieceEl.style.top = `${y}px`;
    ghostPieceEl.classList.add('visible');
    ghostPieceEl.classList.toggle('valid', valid);
    ghostPieceEl.classList.toggle('invalid', !valid);
  }

  function hideGhost() {
    ghostPieceEl.classList.remove('visible', 'valid', 'invalid');
  }

  // ─── GAME LOGIC ─────────────────────────────────────────────
  function initGame() {
    board = createEmptyBoard();
    tray = generateTrayPieces();
    score = 0;
    combo = 0;
    gameOver = false;
    selectedTrayIndex = -1;
    cursorPos = { r: 0, c: 0 };
    animating = false;

    loadBestScore();
    renderBoard();
    renderTray();
    updateStats();
    announce('Game started. Board ready.');
  }

  function tryPlacePiece(trayIndex, targetR, targetC) {
    if (gameOver || animating || trayIndex < 0 || trayIndex >= tray.length) return false;
    const piece = tray[trayIndex];
    if (!piece) return false;

    if (!canPlace(piece, targetR, targetC)) return false;

    // Place piece
    const pieceCells = piece.cells.length;
    placePiece(piece, targetR, targetC, piece.color);
    score += pieceCells * POINTS_PER_CELL;

    animatePlace(piece, targetR, targetC, () => {
      // Check line clears
      const { rows, cols } = findFullLines();
      const totalLines = rows.length + cols.length;

      if (totalLines > 0) {
        const clearedCells = clearLines(rows, cols);
        const linePoints = clearedCells * POINTS_PER_CLEARED_CELL * totalLines;
        combo++;
        const comboBonus = COMBO_BONUS_BASE * combo;
        score += linePoints + comboBonus;
        announce(`Cleared ${totalLines} line${totalLines > 1 ? 's' : ''}, ${clearedCells} cells. Combo ${combo}.`);
        animateLineClear(rows, cols, () => {
          finishPlacement(trayIndex);
        });
      } else {
        combo = 0;
        announce(`Placed ${piece.name}, ${pieceCells} cells. No lines cleared. Combo reset.`);
        finishPlacement(trayIndex);
      }
    });

    return true;
  }

  function finishPlacement(usedIndex) {
    tray[usedIndex] = null;

    // Check if tray is empty (all 3 used)
    const allUsed = tray.every(p => p === null);
    if (allUsed) {
      tray = generateTrayPieces();
      announce('New pieces generated.');
    }

    selectedTrayIndex = -1;
    renderTray();
    renderBoard();
    updateStats();

    checkGameOver();
  }

  function checkGameOver() {
    const remainingPieces = tray.filter(p => p !== null);
    if (remainingPieces.length === 0) return; // Will be refilled on next placement

    if (!anyPieceCanFit(remainingPieces)) {
      gameOver = true;
      announce('Game over. No moves remaining.');
      showGameOver();
    }
  }

  function showGameOver() {
    finalScoreEl.textContent = score;
    finalBestEl.textContent = bestScore;

    if (score > bestScore) {
      bestScore = score;
      saveBestScore();
      newBestMsg.style.display = 'block';
      announce(`New best score! ${score}`);
    } else {
      newBestMsg.style.display = 'none';
    }

    finalBestEl.textContent = bestScore;
    updateStats();
    gameOverModal.classList.add('open');
    playAgainBtn.focus();
  }

  function restartGame() {
    helpModal.classList.remove('open');
    gameOverModal.classList.remove('open');
    hideGhost();
    clearHighlights();
    initGame();
    announce('Game restarted.');
  }

  // ─── INPUT HANDLING ─────────────────────────────────────────
  function handleTraySelect(index) {
    if (gameOver || animating) return;
    if (index === selectedTrayIndex) {
      selectedTrayIndex = -1;
      clearHighlights();
    } else if (tray[index]) {
      selectedTrayIndex = index;
      updateCursorHighlight();
    }
    renderTray();
  }

  function updateCursorHighlight() {
    renderBoard();
    if (selectedTrayIndex >= 0 && tray[selectedTrayIndex]) {
      const piece = tray[selectedTrayIndex];
      const valid = canPlace(piece, cursorPos.r, cursorPos.c);
      highlightCells(piece, cursorPos.r, cursorPos.c, valid);
    }
  }

  function moveCursor(dr, dc) {
    if (gameOver) return;
    cursorPos.r = clamp(cursorPos.r + dr, 0, BOARD_SIZE - 1);
    cursorPos.c = clamp(cursorPos.c + dc, 0, BOARD_SIZE - 1);
    updateCursorHighlight();
  }

  function placeAtCursor() {
    if (selectedTrayIndex >= 0) {
      tryPlacePiece(selectedTrayIndex, cursorPos.r, cursorPos.c);
    }
  }

  // Drag handling
  
  // Ghost piece offset from cursor (pixels up and left) so it doesn't obscure the view
  const GHOST_OFFSET_X = -64;
  const GHOST_OFFSET_Y = -128;

  function startDrag(e, index) {
    if (gameOver || animating || !tray[index]) return;
    const piece = tray[index];

    dragState.active = true;
    dragState.pieceIndex = index;
    dragState.pieceDef = piece;

    buildGhostPiece(piece);
    selectedTrayIndex = index;
    renderTray();

    const clientX = e.clientX || e.touches?.[0]?.clientX || 0;
    const clientY = e.clientY || e.touches?.[0]?.clientY || 0;
    // Position ghost at cursor + fixed offset
    showGhostAt(clientX + GHOST_OFFSET_X, clientY + GHOST_OFFSET_Y, false);

    e.preventDefault();
  }

  function moveDrag(e) {
    if (!dragState.active) return;

    const clientX = e.clientX || e.touches?.[0]?.clientX || 0;
    const clientY = e.clientY || e.touches?.[0]?.clientY || 0;

    // Position ghost at cursor + fixed offset
    const x = clientX + GHOST_OFFSET_X;
    const y = clientY + GHOST_OFFSET_Y;

    showGhostAt(x, y, false);

    // Check hover over board using GHOST position for highlighting
    const boardRect = boardEl.getBoundingClientRect();
    const ghostX = x;
    const ghostY = y;
    const overBoard = ghostX >= boardRect.left && ghostX <= boardRect.right &&
                      ghostY >= boardRect.top && ghostY <= boardRect.bottom;

    if (overBoard) {
      const cellSize = boardRect.width / BOARD_SIZE;
      const col = Math.floor((ghostX - boardRect.left) / cellSize);
      const row = Math.floor((ghostY - boardRect.top) / cellSize);

      if (inBounds(row, col)) {
        cursorPos = { r: row, c: col };
        const valid = canPlace(dragState.pieceDef, row, col);
        highlightCells(dragState.pieceDef, row, col, valid);
        showGhostAt(x, y, valid);
      }
    } else {
      clearHighlights();
    }

    e.preventDefault();
  }

  function endDrag(e) {
    if (!dragState.active) return;

    const clientX = e.clientX || e.changedTouches?.[0]?.clientX || 0;
    const clientY = e.clientY || e.changedTouches?.[0]?.clientY || 0;

    const boardRect = boardEl.getBoundingClientRect();
    // Use ghost position (cursor + offset) for overBoard check, consistent with moveDrag
    const ghostX = clientX + GHOST_OFFSET_X;
    const ghostY = clientY + GHOST_OFFSET_Y;
    const overBoard = ghostX >= boardRect.left && ghostX <= boardRect.right &&
                      ghostY >= boardRect.top && ghostY <= boardRect.bottom;

    let placed = false;
    if (overBoard) {
      const cellSize = boardRect.width / BOARD_SIZE;
      const col = Math.floor((ghostX - boardRect.left) / cellSize);
      const row = Math.floor((ghostY - boardRect.top) / cellSize);

      if (inBounds(row, col) && canPlace(dragState.pieceDef, row, col)) {
        tryPlacePiece(dragState.pieceIndex, row, col);
        placed = true;
      }
    }

    if (!placed) {
      selectedTrayIndex = -1;
      clearHighlights();
      renderTray();
    }

    hideGhost();
    dragState = { active: false, pieceIndex: -1, pieceDef: null, startX: 0, startY: 0, offsetX: 0, offsetY: 0, ghostEl: null };
    e.preventDefault();
  }

  // Tap-to-place on board
  function handleBoardTap(e) {
    if (gameOver || animating || selectedTrayIndex < 0) return;
    const cell = e.target.closest('.cell');
    if (!cell) return;

    const r = parseInt(cell.dataset.r, 10);
    const c = parseInt(cell.dataset.c, 10);
    tryPlacePiece(selectedTrayIndex, r, c);
  }

  // Keyboard
  function handleKeyDown(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (e.key === 'Escape') {
      if (helpModal.classList.contains('open')) {
        helpModal.classList.remove('open');
        helpBtn.focus();
      } else if (gameOverModal.classList.contains('open')) {
        gameOverModal.classList.remove('open');
        restartBtn.focus();
      } else if (selectedTrayIndex >= 0) {
        selectedTrayIndex = -1;
        clearHighlights();
        renderTray();
      }
      return;
    }

    if (gameOverModal.classList.contains('open') || helpModal.classList.contains('open')) return;

    switch (e.key) {
      case '1': case '2': case '3':
        handleTraySelect(parseInt(e.key, 10) - 1);
        break;
      case 'ArrowUp':
        e.preventDefault(); moveCursor(-1, 0); break;
      case 'ArrowDown':
        e.preventDefault(); moveCursor(1, 0); break;
      case 'ArrowLeft':
        e.preventDefault(); moveCursor(0, -1); break;
      case 'ArrowRight':
        e.preventDefault(); moveCursor(0, 1); break;
      case 'Enter':
      case ' ':
        e.preventDefault(); placeAtCursor(); break;
      case 'r':
      case 'R':
        if (!e.ctrlKey && !e.metaKey) { e.preventDefault(); restartGame(); }
        break;
    }
  }

  // ─── EVENT LISTENERS ────────────────────────────────────────
  function setupEventListeners() {
    // Tray: click/tap to select
    trayEl.addEventListener('click', (e) => {
      const pieceEl = e.target.closest('.tray-piece');
      if (pieceEl && !pieceEl.classList.contains('empty')) {
        const index = parseInt(pieceEl.dataset.index, 10);
        handleTraySelect(index);
      }
    });

    // Tray: drag start (pointerdown)
    trayEl.addEventListener('pointerdown', (e) => {
      const pieceEl = e.target.closest('.tray-piece');
      if (pieceEl && !pieceEl.classList.contains('empty')) {
        const index = parseInt(pieceEl.dataset.index, 10);
        startDrag(e, index);
        pieceEl.setPointerCapture(e.pointerId);
      }
    });

    // Document: drag move / end
    document.addEventListener('pointermove', moveDrag, { passive: false });
    document.addEventListener('pointerup', endDrag);
    document.addEventListener('pointercancel', endDrag);

    // Board: tap to place
    boardEl.addEventListener('click', handleBoardTap);

    // Keyboard
    document.addEventListener('keydown', handleKeyDown);

    // Buttons
    restartBtn.addEventListener('click', restartGame);
    helpBtn.addEventListener('click', () => { helpModal.classList.add('open'); helpClose.focus(); });
    helpClose.addEventListener('click', () => { helpModal.classList.remove('open'); helpBtn.focus(); });
    playAgainBtn.addEventListener('click', restartGame);
    gameOverClose.addEventListener('click', () => { gameOverModal.classList.remove('open'); restartBtn.focus(); });

    // Modal backdrop close
    [helpModal, gameOverModal].forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('open');
      });
    });

    // Prevent context menu on game area
    boardEl.addEventListener('contextmenu', e => e.preventDefault());
    trayEl.addEventListener('contextmenu', e => e.preventDefault());
  }

  // ─── INIT ───────────────────────────────────────────────────
  function init() {
    setupEventListeners();
    initGame();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();