// ===========================
// Snake Game - Complete Implementation
// ===========================

// ===========================
// Configuration & Constants
// ===========================
const CONFIG = {
    GRID_SIZE: 20,
    CANVAS_SIZE: 600,
    INITIAL_SPEED: 150,
    SPEED_INCREMENT: 5,
    MIN_SPEED: 50,
    INTERPOLATION_SPEED: 0.15,
    FOOD_PULSE_SPEED: 0.05,
    SNAKE_COLORS: {
        head: '#00d9ff',
        body: '#7b2ff7',
        glow: 'rgba(0, 217, 255, 0.5)'
    },
    FOOD_COLOR: '#00ff88',
    PARTICLE_COUNT: 10
};

// ===========================
// Utility Classes
// ===========================

/**
 * AudioManager - Generates sound effects using Web Audio API
 */
class AudioManager {
    constructor() {
        this.audioContext = null;
        this.enabled = true;
        this.initAudio();
    }

    initAudio() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.warn('Web Audio API not supported');
            this.enabled = false;
        }
    }

    playEatSound() {
        if (!this.enabled) return;

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.frequency.setValueAtTime(400, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(800, this.audioContext.currentTime + 0.1);

        gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.1);

        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 0.1);
    }

    playGameOverSound() {
        if (!this.enabled) return;

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.frequency.setValueAtTime(300, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(100, this.audioContext.currentTime + 0.3);

        gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.3);

        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 0.3);
    }

    playMoveSound() {
        if (!this.enabled) return;

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.frequency.setValueAtTime(200, this.audioContext.currentTime);
        oscillator.type = 'sine';

        gainNode.gain.setValueAtTime(0.05, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.05);

        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 0.05);
    }
}

/**
 * InputHandler - Manages keyboard input with direction validation
 */
class InputHandler {
    constructor(game) {
        this.game = game;
        this.queuedDirection = null;
        this.setupListeners();
    }

    setupListeners() {
        document.addEventListener('keydown', (e) => this.handleKeyPress(e));
    }

    handleKeyPress(e) {
        const key = e.key.toLowerCase();

        // Start game
        if (this.game.state === 'start' && this.isDirectionKey(key)) {
            this.game.start();
            return;
        }

        // Pause/Resume
        if (key === ' ' && this.game.state !== 'start' && this.game.state !== 'gameOver') {
            e.preventDefault();
            this.game.togglePause();
            return;
        }

        // Restart
        if (key === 'r' && this.game.state === 'gameOver') {
            this.game.restart();
            return;
        }

        // Direction controls
        if (this.game.state === 'playing') {
            const newDirection = this.getDirection(key);
            if (newDirection && this.isValidDirection(newDirection)) {
                this.queuedDirection = newDirection;
            }
        }
    }

    isDirectionKey(key) {
        return ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(key);
    }

    getDirection(key) {
        const directionMap = {
            'arrowup': { x: 0, y: -1 },
            'arrowdown': { x: 0, y: 1 },
            'arrowleft': { x: -1, y: 0 },
            'arrowright': { x: 1, y: 0 },
            'w': { x: 0, y: -1 },
            's': { x: 0, y: 1 },
            'a': { x: -1, y: 0 },
            'd': { x: 1, y: 0 }
        };
        return directionMap[key] || null;
    }

    isValidDirection(newDirection) {
        const currentDir = this.game.snake.direction;
        // Prevent 180-degree turns (reverse direction)
        return !(newDirection.x === -currentDir.x && newDirection.y === -currentDir.y);
    }

    getQueuedDirection() {
        const dir = this.queuedDirection;
        this.queuedDirection = null;
        return dir;
    }
}

/**
 * Particle - Visual particle effect for food consumption
 */
class Particle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 4;
        this.vy = (Math.random() - 0.5) * 4;
        this.life = 1.0;
        this.size = Math.random() * 4 + 2;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= 0.02;
        this.vy += 0.1; // Gravity
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = CONFIG.FOOD_COLOR;
        ctx.shadowBlur = 10;
        ctx.shadowColor = CONFIG.FOOD_COLOR;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    isDead() {
        return this.life <= 0;
    }
}

/**
 * Food - Food entity with animated pulse effect
 */
class Food {
    constructor(gridSize, cellSize) {
        this.gridSize = gridSize;
        this.cellSize = cellSize;
        this.pulsePhase = 0;
        this.spawn();
    }

    spawn(avoidPositions = []) {
        let newPos;
        let attempts = 0;
        const maxAttempts = 100;

        do {
            newPos = {
                x: Math.floor(Math.random() * this.gridSize),
                y: Math.floor(Math.random() * this.gridSize)
            };
            attempts++;
        } while (
            attempts < maxAttempts &&
            avoidPositions.some(pos => pos.x === newPos.x && pos.y === newPos.y)
        );

        this.gridX = newPos.x;
        this.gridY = newPos.y;
    }

    update() {
        this.pulsePhase += CONFIG.FOOD_PULSE_SPEED;
    }

    draw(ctx) {
        const pulse = Math.sin(this.pulsePhase) * 0.2 + 1;
        const x = this.gridX * this.cellSize + this.cellSize / 2;
        const y = this.gridY * this.cellSize + this.cellSize / 2;
        const radius = (this.cellSize / 2.5) * pulse;

        // Glow effect
        ctx.save();
        ctx.shadowBlur = 20 * pulse;
        ctx.shadowColor = CONFIG.FOOD_COLOR;

        // Outer glow circle
        ctx.fillStyle = `rgba(0, 255, 136, ${0.3 * pulse})`;
        ctx.beginPath();
        ctx.arc(x, y, radius * 1.5, 0, Math.PI * 2);
        ctx.fill();

        // Main food circle
        ctx.fillStyle = CONFIG.FOOD_COLOR;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

/**
 * Snake - Snake entity with smooth interpolated movement
 */
class Snake {
    constructor(gridSize, cellSize) {
        this.gridSize = gridSize;
        this.cellSize = cellSize;
        this.reset();
    }

    reset() {
        const startX = Math.floor(this.gridSize / 2);
        const startY = Math.floor(this.gridSize / 2);

        this.segments = [
            { x: startX, y: startY },
            { x: startX - 1, y: startY },
            { x: startX - 2, y: startY }
        ];

        // Smooth position tracking for interpolation
        this.smoothSegments = this.segments.map(seg => ({
            x: seg.x * this.cellSize,
            y: seg.y * this.cellSize
        }));

        this.direction = { x: 1, y: 0 };
        this.growing = false;
    }

    update() {
        // Move head
        const head = this.segments[0];
        const newHead = {
            x: head.x + this.direction.x,
            y: head.y + this.direction.y
        };

        this.segments.unshift(newHead);

        // Add corresponding smooth segment for the new head
        this.smoothSegments.unshift({
            x: newHead.x * this.cellSize,
            y: newHead.y * this.cellSize
        });

        if (!this.growing) {
            this.segments.pop();
            this.smoothSegments.pop();
        } else {
            this.growing = false;
        }
    }

    updateSmooth() {
        // Interpolate smooth positions toward target grid positions
        for (let i = 0; i < this.segments.length; i++) {
            const targetX = this.segments[i].x * this.cellSize;
            const targetY = this.segments[i].y * this.cellSize;

            this.smoothSegments[i].x += (targetX - this.smoothSegments[i].x) * CONFIG.INTERPOLATION_SPEED;
            this.smoothSegments[i].y += (targetY - this.smoothSegments[i].y) * CONFIG.INTERPOLATION_SPEED;
        }
    }

    draw(ctx) {
        this.segments.forEach((segment, index) => {
            const smoothPos = this.smoothSegments[index];
            const x = smoothPos.x;
            const y = smoothPos.y;
            const size = this.cellSize * 0.9;

            // Gradient from head to tail
            const isHead = index === 0;
            const gradient = ctx.createLinearGradient(x, y, x + size, y + size);

            if (isHead) {
                gradient.addColorStop(0, CONFIG.SNAKE_COLORS.head);
                gradient.addColorStop(1, CONFIG.SNAKE_COLORS.body);

                // Head glow
                ctx.save();
                ctx.shadowBlur = 15;
                ctx.shadowColor = CONFIG.SNAKE_COLORS.glow;
            } else {
                const colorRatio = index / this.segments.length;
                gradient.addColorStop(0, CONFIG.SNAKE_COLORS.body);
                gradient.addColorStop(1, `rgba(123, 47, 247, ${1 - colorRatio * 0.5})`);
            }

            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.roundRect(x + this.cellSize * 0.05, y + this.cellSize * 0.05, size, size, size * 0.2);
            ctx.fill();

            if (isHead) {
                ctx.restore();

                // Draw eyes
                const eyeSize = size * 0.15;
                ctx.fillStyle = '#ffffff';

                if (this.direction.x === 1) { // Right
                    ctx.beginPath();
                    ctx.arc(x + size * 0.7, y + size * 0.3, eyeSize, 0, Math.PI * 2);
                    ctx.arc(x + size * 0.7, y + size * 0.7, eyeSize, 0, Math.PI * 2);
                    ctx.fill();
                } else if (this.direction.x === -1) { // Left
                    ctx.beginPath();
                    ctx.arc(x + size * 0.3, y + size * 0.3, eyeSize, 0, Math.PI * 2);
                    ctx.arc(x + size * 0.3, y + size * 0.7, eyeSize, 0, Math.PI * 2);
                    ctx.fill();
                } else if (this.direction.y === -1) { // Up
                    ctx.beginPath();
                    ctx.arc(x + size * 0.3, y + size * 0.3, eyeSize, 0, Math.PI * 2);
                    ctx.arc(x + size * 0.7, y + size * 0.3, eyeSize, 0, Math.PI * 2);
                    ctx.fill();
                } else { // Down
                    ctx.beginPath();
                    ctx.arc(x + size * 0.3, y + size * 0.7, eyeSize, 0, Math.PI * 2);
                    ctx.arc(x + size * 0.7, y + size * 0.7, eyeSize, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        });
    }

    grow() {
        this.growing = true;
    }

    checkCollision() {
        const head = this.segments[0];

        // Wall collision
        if (head.x < 0 || head.x >= this.gridSize || head.y < 0 || head.y >= this.gridSize) {
            return true;
        }

        // Self collision
        for (let i = 1; i < this.segments.length; i++) {
            if (head.x === this.segments[i].x && head.y === this.segments[i].y) {
                return true;
            }
        }

        return false;
    }

    checkFoodCollision(food) {
        const head = this.segments[0];
        return head.x === food.gridX && head.y === food.gridY;
    }
}

/**
 * Game - Main game controller
 */
class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.cellSize = CONFIG.CANVAS_SIZE / CONFIG.GRID_SIZE;

        this.audioManager = new AudioManager();
        this.inputHandler = new InputHandler(this);

        this.snake = new Snake(CONFIG.GRID_SIZE, this.cellSize);
        this.food = new Food(CONFIG.GRID_SIZE, this.cellSize);

        this.state = 'start'; // 'start', 'playing', 'paused', 'gameOver'
        this.score = 0;
        this.highScore = this.loadHighScore();
        this.speed = CONFIG.INITIAL_SPEED;
        this.lastMoveTime = 0;
        this.particles = [];
        this.shakeOffset = { x: 0, y: 0 };

        this.updateUI();
        this.gameLoop();
    }

    start() {
        this.state = 'playing';
        this.hideOverlay('startOverlay');
        this.audioManager.playMoveSound();
    }

    togglePause() {
        if (this.state === 'playing') {
            this.state = 'paused';
            this.showOverlay('pauseOverlay');
        } else if (this.state === 'paused') {
            this.state = 'playing';
            this.hideOverlay('pauseOverlay');
        }
    }

    restart() {
        this.snake.reset();
        this.food.spawn();
        this.score = 0;
        this.speed = CONFIG.INITIAL_SPEED;
        this.particles = [];
        this.shakeOffset = { x: 0, y: 0 };
        this.state = 'playing';
        this.hideOverlay('gameOverOverlay');
        this.updateUI();
    }

    update(currentTime) {
        if (this.state !== 'playing') return;

        // Update particles
        this.particles = this.particles.filter(p => {
            p.update();
            return !p.isDead();
        });

        // Update food animation
        this.food.update();

        // Update snake smooth movement
        this.snake.updateSmooth();

        // Grid-based movement timing
        if (currentTime - this.lastMoveTime >= this.speed) {
            this.lastMoveTime = currentTime;

            // Apply queued direction
            const newDirection = this.inputHandler.getQueuedDirection();
            if (newDirection) {
                this.snake.direction = newDirection;
            }

            // Move snake
            this.snake.update();
            this.audioManager.playMoveSound();

            // Check collisions
            if (this.snake.checkCollision()) {
                this.gameOver();
                return;
            }

            // Check food collision
            if (this.snake.checkFoodCollision(this.food)) {
                this.eatFood();
            }
        }
    }

    eatFood() {
        this.snake.grow();
        this.score += 10;
        this.updateScore();
        this.audioManager.playEatSound();

        // Create particles
        const foodX = this.food.gridX * this.cellSize + this.cellSize / 2;
        const foodY = this.food.gridY * this.cellSize + this.cellSize / 2;
        for (let i = 0; i < CONFIG.PARTICLE_COUNT; i++) {
            this.particles.push(new Particle(foodX, foodY));
        }

        // Increase difficulty
        if (this.speed > CONFIG.MIN_SPEED) {
            this.speed = Math.max(CONFIG.MIN_SPEED, this.speed - CONFIG.SPEED_INCREMENT);
        }

        // Spawn new food
        this.food.spawn(this.snake.segments);
    }

    gameOver() {
        this.state = 'gameOver';
        this.audioManager.playGameOverSound();
        this.triggerShake();

        // Update high score
        if (this.score > this.highScore) {
            this.highScore = this.score;
            this.saveHighScore();
            document.getElementById('newHighScore').textContent = '🎉 New High Score! 🎉';
            document.getElementById('newHighScore').classList.add('new-high-score');
        } else {
            document.getElementById('newHighScore').textContent = '';
        }

        document.getElementById('finalScore').textContent = this.score;
        this.showOverlay('gameOverOverlay');
    }

    triggerShake() {
        const canvas = this.canvas;
        canvas.classList.add('shake');
        setTimeout(() => canvas.classList.remove('shake'), 500);
    }

    render() {
        // Clear canvas
        this.ctx.clearRect(0, 0, CONFIG.CANVAS_SIZE, CONFIG.CANVAS_SIZE);

        // Draw grid (subtle)
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
        this.ctx.lineWidth = 1;
        for (let i = 0; i <= CONFIG.GRID_SIZE; i++) {
            const pos = i * this.cellSize;
            this.ctx.beginPath();
            this.ctx.moveTo(pos, 0);
            this.ctx.lineTo(pos, CONFIG.CANVAS_SIZE);
            this.ctx.stroke();
            this.ctx.beginPath();
            this.ctx.moveTo(0, pos);
            this.ctx.lineTo(CONFIG.CANVAS_SIZE, pos);
            this.ctx.stroke();
        }

        // Draw food
        this.food.draw(this.ctx);

        // Draw snake
        this.snake.draw(this.ctx);

        // Draw particles
        this.particles.forEach(p => p.draw(this.ctx));
    }

    gameLoop(timestamp = 0) {
        this.update(timestamp);
        this.render();
        requestAnimationFrame((ts) => this.gameLoop(ts));
    }

    updateScore() {
        const scoreElement = document.getElementById('score');
        scoreElement.textContent = this.score;
        scoreElement.classList.add('updated');
        setTimeout(() => scoreElement.classList.remove('updated'), 300);
    }

    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('highScore').textContent = this.highScore;
    }

    showOverlay(id) {
        document.getElementById(id).classList.remove('hidden');
    }

    hideOverlay(id) {
        document.getElementById(id).classList.add('hidden');
    }

    saveHighScore() {
        try {
            localStorage.setItem('snakeHighScore', this.highScore.toString());
        } catch (e) {
            console.warn('Failed to save high score');
        }
    }

    loadHighScore() {
        try {
            const saved = localStorage.getItem('snakeHighScore');
            return saved ? parseInt(saved, 10) : 0;
        } catch (e) {
            return 0;
        }
    }
}

// ===========================
// Polyfill for roundRect (for older browsers)
// ===========================
if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, width, height, radius) {
        this.beginPath();
        this.moveTo(x + radius, y);
        this.lineTo(x + width - radius, y);
        this.quadraticCurveTo(x + width, y, x + width, y + radius);
        this.lineTo(x + width, y + height - radius);
        this.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        this.lineTo(x + radius, y + height);
        this.quadraticCurveTo(x, y + height, x, y + height - radius);
        this.lineTo(x, y + radius);
        this.quadraticCurveTo(x, y, x + radius, y);
        this.closePath();
    };
}

// ===========================
// Initialize Game
// ===========================
let game;

window.addEventListener('DOMContentLoaded', () => {
    game = new Game();

    // Restart button click handler
    document.getElementById('restartBtn').addEventListener('click', () => {
        game.restart();
    });
});
