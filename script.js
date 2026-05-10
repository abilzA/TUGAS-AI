// Canvas elements
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Grid configuration
const cols = 20;
const rows = 12;
const tileSize = 40;
const wallProbability = 0.22;

// Global variables
let grid = [];
let player = { x: 0, y: 0 };
let target = { x: cols - 1, y: rows - 1 };
let isRunning = false;
let currentAnimation = null;
let currentPath = [];

// Initialize grid with random walls
function initGrid() {
  grid = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) {
      const isStartOrTarget = (x === 0 && y === 0) || (x === target.x && y === target.y);
      row.push(!isStartOrTarget && Math.random() < wallProbability);
    }
    grid.push(row);
  }
}

// Generate random walls
function randomWalls() {
  if (isRunning) {
    updateInfo('error', 'Cannot modify walls while simulation is active.');
    return false;
  }
  initGrid();
  drawGrid();
  updateInfo('ready', 'New random obstacle map generated. Ready for simulation.');
  return true;
}

// Clear all walls (reset grid)
function resetGridWalls() {
  if (isRunning) {
    updateInfo('error', 'Cannot reset while simulation is running.');
    return false;
  }
  
  // Stop any ongoing animation
  if (currentAnimation) {
    clearTimeout(currentAnimation);
    currentAnimation = null;
  }
  
  // Reset player position
  player = { x: 0, y: 0 };
  
  // Create empty grid (no walls)
  grid = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) {
      row.push(false);
    }
    grid.push(row);
  }
  
  drawGrid();
  updateInfo('ready', 'Grid reset to empty state. No obstacles present.');
  return true;
}

// Draw the entire grid
function drawGrid() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const isWall = grid[y][x];
      const isPlayer = (x === player.x && y === player.y);
      const isTarget = (x === target.x && y === target.y);

      // Draw cell background
      if (isWall) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
        ctx.fillStyle = '#334155';
        ctx.fillRect(x * tileSize + 2, y * tileSize + 2, tileSize - 4, tileSize - 4);
      } else {
        const gradient = ctx.createLinearGradient(x * tileSize, y * tileSize, x * tileSize + tileSize, y * tileSize + tileSize);
        gradient.addColorStop(0, '#0f172a');
        gradient.addColorStop(1, '#131e3a');
        ctx.fillStyle = gradient;
        ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
      }

      // Draw target point
      if (isTarget) {
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#22c55e';
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.rect(x * tileSize + 10, y * tileSize + 10, tileSize - 20, tileSize - 20);
        ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.rect(x * tileSize + 14, y * tileSize + 14, tileSize - 28, tileSize - 28);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Draw player (start point)
      if (isPlayer && !isTarget) {
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#facc15';
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.rect(x * tileSize + 8, y * tileSize + 8, tileSize - 16, tileSize - 16);
        ctx.fill();
        ctx.fillStyle = '#ffd966';
        ctx.beginPath();
        ctx.rect(x * tileSize + 12, y * tileSize + 12, tileSize - 24, tileSize - 24);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Draw grid lines
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x * tileSize, y * tileSize, tileSize, tileSize);
    }
  }
}

// Helper function for map key
function key(node) {
  return `${node.x},${node.y}`;
}

// Manhattan distance heuristic
function heuristic(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Get walkable neighbors
function getNeighbors(node) {
  const neighbors = [];
  const directions = [
    { x: 0, y: -1 }, // up
    { x: 1, y: 0 },  // right
    { x: 0, y: 1 },  // down
    { x: -1, y: 0 }   // left
  ];

  directions.forEach(dir => {
    const x = node.x + dir.x;
    const y = node.y + dir.y;
    if (x >= 0 && x < cols && y >= 0 && y < rows && !grid[y][x]) {
      neighbors.push({ x, y });
    }
  });
  return neighbors;
}

// Reconstruct path from A* search
function reconstructPath(cameFrom, current) {
  const path = [];
  while (current) {
    path.push(current);
    current = cameFrom[key(current)];
  }
  return path.reverse();
}

// A* pathfinding algorithm
function findPath() {
  const start = { x: player.x, y: player.y };
  const goal = { x: target.x, y: target.y };
  
  // Check if start or target is blocked
  if (grid[start.y][start.x]) {
    return [];
  }
  if (grid[goal.y][goal.x]) {
    return [];
  }
  
  const openSet = [start];
  const cameFrom = {};
  const gScore = { [key(start)]: 0 };
  const fScore = { [key(start)]: heuristic(start, goal) };

  while (openSet.length > 0) {
    // Find node with lowest fScore
    let currentIndex = 0;
    for (let i = 1; i < openSet.length; i++) {
      if (fScore[key(openSet[i])] < fScore[key(openSet[currentIndex])]) {
        currentIndex = i;
      }
    }

    const current = openSet[currentIndex];

    // Goal reached
    if (current.x === goal.x && current.y === goal.y) {
      return reconstructPath(cameFrom, current);
    }

    // Remove current from openSet
    openSet.splice(currentIndex, 1);

    // Check neighbors
    getNeighbors(current).forEach(neighbor => {
      const tentativeGScore = gScore[key(current)] + 1;

      if (gScore[key(neighbor)] === undefined || tentativeGScore < gScore[key(neighbor)]) {
        cameFrom[key(neighbor)] = current;
        gScore[key(neighbor)] = tentativeGScore;
        fScore[key(neighbor)] = tentativeGScore + heuristic(neighbor, goal);
        
        if (!openSet.some(n => n.x === neighbor.x && n.y === neighbor.y)) {
          openSet.push(neighbor);
        }
      }
    });
  }

  // No path found
  return [];
}

// Update info panel with status
function updateInfo(type, message) {
  const infoDiv = document.getElementById('info');
  const indicator = document.querySelector('.indicator');
  const statusSpan = document.getElementById('simStatus');
  
  if (type === 'success') {
    indicator.style.background = '#22c55e';
    indicator.style.boxShadow = '0 0 8px #22c55e';
    infoDiv.innerHTML = `[SUCCESS] ${message}`;
    infoDiv.style.color = '#bbf7d0';
    if (statusSpan) {
      statusSpan.textContent = 'Success';
      statusSpan.className = 'stat-value success';
    }
  } else if (type === 'error') {
    indicator.style.background = '#ef4444';
    indicator.style.boxShadow = '0 0 8px #ef4444';
    infoDiv.innerHTML = `[ERROR] ${message}`;
    infoDiv.style.color = '#fecaca';
    if (statusSpan) {
      statusSpan.textContent = 'Error';
      statusSpan.className = 'stat-value error';
    }
  } else if (type === 'running') {
    indicator.style.background = '#facc15';
    indicator.style.boxShadow = '0 0 8px #facc15';
    infoDiv.innerHTML = `[STATUS] ${message}`;
    infoDiv.style.color = '#fef08a';
    if (statusSpan) {
      statusSpan.textContent = 'Running';
      statusSpan.className = 'stat-value running';
    }
  } else {
    indicator.style.background = '#38bdf8';
    indicator.style.boxShadow = '0 0 8px #38bdf8';
    infoDiv.innerHTML = `[READY] ${message}`;
    infoDiv.style.color = '#94a3b8';
    if (statusSpan) {
      statusSpan.textContent = 'Idle';
      statusSpan.className = 'stat-value idle';
    }
  }
  
  // Reset indicator after 2 seconds for non-running states
  if (type !== 'running') {
    setTimeout(() => {
      if (!isRunning && indicator) {
        indicator.style.background = '#22c55e';
        indicator.style.boxShadow = '0 0 8px #22c55e';
      }
    }, 2000);
  }
}

// Show/hide loading overlay
function showOverlay(show) {
  const overlay = document.getElementById('canvasOverlay');
  if (overlay) {
    overlay.style.display = show ? 'flex' : 'none';
  }
}

// Draw path visualization
function drawPathVisualization(path, currentStep) {
  if (!path || path.length === 0) return;
  
  // Draw path trail
  for (let i = 0; i <= currentStep; i++) {
    if (i < path.length) {
      const p = path[i];
      ctx.fillStyle = 'rgba(248, 213, 64, 0.3)';
      ctx.fillRect(p.x * tileSize + 10, p.y * tileSize + 10, 20, 20);
    }
  }
  
  // Draw full path outline
  ctx.fillStyle = 'rgba(56, 189, 248, 0.15)';
  for (const step of path) {
    ctx.fillRect(step.x * tileSize + 14, step.y * tileSize + 14, 12, 12);
  }
}

// Main AI simulation
async function startAI() {
  // Prevent multiple simultaneous runs
  if (isRunning) {
    updateInfo('error', 'Simulation already in progress. Please wait.');
    return;
  }
  
  // Reset player to start position
  player = { x: 0, y: 0 };
  drawGrid();
  
  updateInfo('running', 'Computing optimal path using A* algorithm...');
  showOverlay(true);
  
  // Small delay to show loading state
  await new Promise(resolve => setTimeout(resolve, 100));
  
  // Find path
  const path = findPath();
  
  if (path.length === 0) {
    showOverlay(false);
    updateInfo('error', 'No valid path found. Obstacles block the route to target.');
    isRunning = false;
    return;
  }
  
  currentPath = path;
  updateInfo('running', `Path found! Length: ${path.length} steps. Animating traversal...`);
  
  // Start simulation
  isRunning = true;
  
  // Disable buttons during simulation
  const startBtn = document.getElementById('startBtn');
  const resetBtn = document.getElementById('resetBtn');
  const wallBtn = document.getElementById('wallBtn');
  
  if (startBtn) startBtn.disabled = true;
  if (resetBtn) resetBtn.disabled = true;
  if (wallBtn) wallBtn.disabled = true;
  
  // Animate the path
  for (let i = 0; i < path.length; i++) {
    if (!isRunning) break;
    
    player.x = path[i].x;
    player.y = path[i].y;
    drawGrid();
    drawPathVisualization(path, i);
    
    await new Promise(resolve => {
      currentAnimation = setTimeout(resolve, 100);
    });
  }
  
  // Final draw with full path highlighted
  drawGrid();
  ctx.fillStyle = 'rgba(34, 197, 94, 0.25)';
  for (const step of path) {
    ctx.fillRect(step.x * tileSize + 12, step.y * tileSize + 12, 16, 16);
  }
  
  showOverlay(false);
  updateInfo('success', `Optimal path successfully visualized. Length: ${path.length} steps.`);
  
  // Re-enable buttons
  if (startBtn) startBtn.disabled = false;
  if (resetBtn) resetBtn.disabled = false;
  if (wallBtn) wallBtn.disabled = false;
  
  isRunning = false;
  currentPath = [];
}

// Reset function
function resetGrid() {
  if (isRunning) {
    updateInfo('error', 'Cannot reset while simulation is running.');
    return;
  }
  
  if (resetGridWalls()) {
    player = { x: 0, y: 0 };
    currentPath = [];
    if (currentAnimation) {
      clearTimeout(currentAnimation);
      currentAnimation = null;
    }
  }
}

// Generate walls function
function generateWalls() {
  if (isRunning) {
    updateInfo('error', 'Cannot generate walls while simulation is running.');
    return;
  }
  
  if (randomWalls()) {
    player = { x: 0, y: 0 };
    currentPath = [];
    if (currentAnimation) {
      clearTimeout(currentAnimation);
      currentAnimation = null;
    }
  }
}

// Initialize the application
function init() {
  // Create initial grid with walls
  initGrid();
  drawGrid();
  updateInfo('ready', 'System initialized. A* pathfinding algorithm ready for demonstration.');
  
  // Set up event listeners
  const startBtn = document.getElementById('startBtn');
  const resetBtn = document.getElementById('resetBtn');
  const wallBtn = document.getElementById('wallBtn');
  
  if (startBtn) {
    startBtn.addEventListener('click', startAI);
  } else {
    console.error('Start button not found');
  }
  
  if (resetBtn) {
    resetBtn.addEventListener('click', resetGrid);
  } else {
    console.error('Reset button not found');
  }
  
  if (wallBtn) {
    wallBtn.addEventListener('click', generateWalls);
  } else {
    console.error('Wall button not found');
  }
}

// Start the application
init();