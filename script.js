/**
 * Cyber Snake Game Logic
 * =========================================================
 * This script runs the HTML5 Canvas environment. It features:
 * - A dynamic speed-increasing Game Loop
 * - Grid-based collision detecting for walls and self
 * - Glassmorphism DOM manipulation for Menus
 * - Detailed Local Storage integration to preserve high scores
 */

// --- 1. DOM REFERENCES ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const screens = {
    start: document.getElementById('start-screen'),
    gameOver: document.getElementById('game-over-screen'),
    leaderboard: document.getElementById('leaderboard-screen')
};

const hud = document.getElementById('hud');
const scoreUI = {
    currentScore: document.getElementById('current-score'),
    currentLevel: document.getElementById('current-level'),
    finalScore: document.getElementById('final-score'),
    playerName: document.getElementById('player-name'),
    list: document.getElementById('leaderboard-list')
};

// --- 2. GAME CONSTANTS & STATE ---
const TILE_SIZE = 20;            
const CANVAS_SIZE = 600;         
const LEADERBOARD_KEY = 'cyberSnakeLeaders';

let gameLoopTimeout;
let isPlaying = false;

// Snake positions stored as Grid Coords (x, y variables)
let snake = [];                  
let direction = 'RIGHT';         
let nextDirection = 'RIGHT';     
let food = { x: 0, y: 0 };

let score = 0;
let level = 1;
// Speed acts as the setTimeout interval (in ms).
// Starts at 150ms per frame. As level increases, we decrement this meaning frames fire faster.
let baseSpeed = 150;             

const COLORS = {
    snakeHead: '#00ffff',        
    snakeBody: 'rgba(0, 255, 255, 0.7)',
    gridLines: 'rgba(0, 255, 255, 0.05)',
    food: '#ff00ff',        
    shadowActive: 'rgba(255, 0, 255, 0.8)'
};

// --- 3. EVENT LISTENERS ---
document.getElementById('start-btn').addEventListener('click', initializeGame);
document.getElementById('restart-btn').addEventListener('click', initializeGame);
document.getElementById('save-score-btn').addEventListener('click', handleSaveScore);
document.getElementById('play-again-btn').addEventListener('click', () => switchScreen('start'));

// Listen for Keyboard Arrow inputs + WASD
document.addEventListener('keydown', (e) => {
    // We prevent rapid 180 reverses, such as moving RIGHT and instantly pushing LEFT. 
    // Doing so would make the snake immediately collide with its own segment index 1.
    if ((e.key === 'ArrowUp' || e.key === 'w') && direction !== 'DOWN') nextDirection = 'UP';
    if ((e.key === 'ArrowDown' || e.key === 's') && direction !== 'UP') nextDirection = 'DOWN';
    if ((e.key === 'ArrowLeft' || e.key === 'a') && direction !== 'RIGHT') nextDirection = 'LEFT';
    if ((e.key === 'ArrowRight' || e.key === 'd') && direction !== 'LEFT') nextDirection = 'RIGHT';
});

// --- 4. SCREEN ROUTING ---
function switchScreen(targetScreen) {
    // Hide all existing panels by flipping CSS classes. UI logic handles transitions effortlessly.
    Object.values(screens).forEach(panel => {
        panel.classList.replace('active', 'hidden');
    });

    if (targetScreen) {
        screens[targetScreen].classList.replace('hidden', 'active');
    }
}

// --- 5. INITIALIZATION ---
function initializeGame() {
    // Set 3 blocks in the center of the grid initially
    snake = [
        { x: 300, y: 300 },
        { x: 280, y: 300 },
        { x: 260, y: 300 }
    ];
    direction = 'RIGHT';
    nextDirection = 'RIGHT';
    score = 0;
    level = 1;
    baseSpeed = 150;
    isPlaying = true;
    
    // Reset inputs & hud DOM elements
    scoreUI.currentScore.innerText = score;
    scoreUI.currentLevel.innerText = level;
    scoreUI.playerName.value = '';

    switchScreen(null); // Clear all glass panels
    hud.classList.remove('hidden');
    
    spawnFood();
    
    // Clear any residual timer blocks, then start recurse loops
    if (gameLoopTimeout) clearTimeout(gameLoopTimeout);
    tick();
}

/**
 * --- 6. GAME LOOP (The "Tick") ---
 * This function recursively calls itself via setTimeout.
 * A shorter setTimeout means a faster loop!
 */
function tick() {
    if (!isPlaying) return; // Exit loop state if game flags a game over

    calculateLogic();
    
    // Stop rendering completely if we crashed on the calculation step
    if (!isPlaying) {
        endGame();
        return;
    }
    
    renderGraphics();

    // Call again using the dynamic variable representing our current pace. 
    gameLoopTimeout = setTimeout(tick, baseSpeed);
}

/**
 * --- 7. CORE LOGIC CALCULATIONS ---
 * Detects all collision physics out of bounds or colliding onto self.
 * Detects food collisions to determine if pop() should be omitted to grow the snake.
 */
function calculateLogic() {
    direction = nextDirection;
    // Base a new theoretical 'Head' block directly over where the index 0 is at currently.
    const newHead = { x: snake[0].x, y: snake[0].y };

    // Displace it toward the desired location by 1 Tile width
    switch (direction) {
        case 'UP': newHead.y -= TILE_SIZE; break;
        case 'DOWN': newHead.y += TILE_SIZE; break;
        case 'LEFT': newHead.x -= TILE_SIZE; break;
        case 'RIGHT': newHead.x += TILE_SIZE; break;
    }

    // CONDITION 1: Wall Collision
    // Verify head left the dimensions
    if (newHead.x < 0 || newHead.x >= CANVAS_SIZE || newHead.y < 0 || newHead.y >= CANVAS_SIZE) {
        isPlaying = false;
        return;
    }

    // CONDITION 2: Snake Self-Collision
    // Verify head intersects any existing body segment.
    for (let segment of snake) {
        if (newHead.x === segment.x && newHead.y === segment.y) {
            isPlaying = false;
            return;
        }
    }

    // Add our new Head safely to the start of the Array
    snake.unshift(newHead);

    // CONDITION 3: Food Consumption Validation
    if (newHead.x === food.x && newHead.y === food.y) {
        // Player bit food, gain 10 score points!
        score += 10;
        
        // **Difficulty Scaling Logic**
        // "Increase speed every 10 items eaten" implies level progresses per every 10 pieces of food.
        if (score % 100 === 0) {
            level++;
            // Decrement the timer delay baseSpeed to make the snake move faster, capped cleanly at 50ms interval max.
            if (baseSpeed > 50) baseSpeed -= 15; 
            scoreUI.currentLevel.innerText = level;
        }

        scoreUI.currentScore.innerText = score;
        spawnFood();
        // Since we consumed the food, we do NOT run snake.pop(). Therefore array grows effectively simulating consumption!
    } else {
        // If we DID NOT bite food, the front of the snake moved but the tail should leave its obsolete tile.
        snake.pop();
    }
}

// --- 8. GRAPHICS RENDERING ---
function renderGraphics() {
    // 8a. Wipe old frame completely
    ctx.fillStyle = COLORS.gridLines;
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // 8b. Add light visual grid mapping lines via Canvas Paths
    ctx.strokeStyle = COLORS.gridLines;
    ctx.lineWidth = 1;
    for (let i = 0; i <= CANVAS_SIZE; i += TILE_SIZE) {
        // Vertical lines
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, CANVAS_SIZE); ctx.stroke();
        // Horizontal lines
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(CANVAS_SIZE, i); ctx.stroke();
    }

    // 8c. Render Neon Pink Food Element
    ctx.fillStyle = COLORS.food;
    ctx.shadowBlur = 15;
    ctx.shadowColor = COLORS.shadowActive;
    ctx.fillRect(food.x + 2, food.y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    
    // 8d. Render Cyan Snake
    ctx.shadowBlur = 8;
    ctx.shadowColor = COLORS.snakeHead;
    snake.forEach((segment, index) => {
        ctx.fillStyle = index === 0 ? COLORS.snakeHead : COLORS.snakeBody;
        // Minor pixel adjustments to grant spacing between body tiles for aesthetics
        ctx.fillRect(segment.x + 1, segment.y + 1, TILE_SIZE - 2, TILE_SIZE - 2);
    });

    // Reset shadow buffer safely 
    ctx.shadowBlur = 0;
}

// Randomizer generating valid location logic avoiding currently occupied spots directly.
function spawnFood() {
    let validSpot = false;
    while (!validSpot) {
        food.x = Math.floor(Math.random() * (CANVAS_SIZE / TILE_SIZE)) * TILE_SIZE;
        food.y = Math.floor(Math.random() * (CANVAS_SIZE / TILE_SIZE)) * TILE_SIZE;
        
        validSpot = true;
        for (let s of snake) {
            if (s.x === food.x && s.y === food.y) {
                validSpot = false;
                break;
            }
        }
    }
}

// Closes out of game loop layout when dead
function endGame() {
    scoreUI.finalScore.innerText = score;
    hud.classList.add('hidden');
    switchScreen('gameOver');
}

/**
 * --- 9. LOCAL STORAGE INTEGRATION --- 
 * This code manages saving and extracting Local Storage data seamlessly.
 * We parse out a JSON formatted List of dictionary key pairs {name, score}.
 */
function handleSaveScore() {
    const rawVal = scoreUI.playerName.value.trim();
    const finalName = rawVal !== '' ? rawVal.toUpperCase() : 'UNKNOWN OP';

    // A] Parsing existing saved JSON data into an Array. 
    // Fallbacks perfectly directly to empty array `[]` if key returns null.
    const savedDataStr = localStorage.getItem(LEADERBOARD_KEY);
    let leaderboard = savedDataStr ? JSON.parse(savedDataStr) : [];

    // B] We prepend/append the newly generated record context natively.
    leaderboard.push({ name: finalName, score: score });

    // C] Sort descending utilizing arithmetic evaluations on object key pairs. (b - a = descending order)
    leaderboard.sort((a, b) => b.score - a.score);

    // D] We utilize Array method Slice(0,5) to cleanly chop any records outside the parameters of 'Top 5'.
    leaderboard = leaderboard.slice(0, 5);

    // E] Finally serialize Object memory pointers safely against JSON.stringify back to Storage Interface.
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(leaderboard));

    // Launch UI presentation phase immediately after memory allocation
    buildLeaderboardUI();
}

/**
 * Populates DOM visual layer list `ul li` mapping across LocalStorage data.
 */
function buildLeaderboardUI() {
    const savedDataStr = localStorage.getItem(LEADERBOARD_KEY);
    const leaderboard = savedDataStr ? JSON.parse(savedDataStr) : [];

    // Erase list to initialize rendering 
    scoreUI.list.innerHTML = ''; 

    if (leaderboard.length === 0) {
        const nullLi = document.createElement('li');
        nullLi.innerText = 'NO KNOWN OPERATIVES';
        scoreUI.list.appendChild(nullLi);
    } else {
        // Mount newly ordered properties securely
        leaderboard.forEach((entry, locationIdx) => {
            const li = document.createElement('li');
            li.innerHTML = `<span>#${locationIdx + 1} ${entry.name}</span> <span>${entry.score} PTS</span>`;
            scoreUI.list.appendChild(li);
        });
    }

    switchScreen('leaderboard');
}

// Initial script execution ensuring base grid layer renders cleanly.
switchScreen('start');
