// ============================================
//  PEN FIGHT - The Classic Indian School Game
//  Simultaneous Blind Shot Mechanic
// ============================================

// ---- Vector2 Utility ----
class Vec2 {
    constructor(x = 0, y = 0) { this.x = x; this.y = y; }
    add(v)   { return new Vec2(this.x + v.x, this.y + v.y); }
    sub(v)   { return new Vec2(this.x - v.x, this.y - v.y); }
    mul(s)   { return new Vec2(this.x * s, this.y * s); }
    dot(v)   { return this.x * v.x + this.y * v.y; }
    len()    { return Math.sqrt(this.x * this.x + this.y * this.y); }
    norm()   { const l = this.len(); return l > 0 ? this.mul(1/l) : new Vec2(); }
    rot(a)   { const c = Math.cos(a), s = Math.sin(a); return new Vec2(this.x*c - this.y*s, this.x*s + this.y*c); }
    cross(v) { return this.x * v.y - this.y * v.x; }
    clone()  { return new Vec2(this.x, this.y); }
}

// ---- Constants ----
const FRICTION          = 0.965;
const ANGULAR_FRICTION  = 0.96;
const MIN_VELOCITY      = 0.15;
const RESTITUTION       = 0.45;
const MAX_POWER         = 13;
const PEN_LENGTH        = 110;
const PEN_WIDTH         = 13;
const TABLE_MARGIN      = 15;

// ---- Pen Class ----
class Pen {
    constructor(x, y, angle, config) {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.vx = 0;
        this.vy = 0;
        this.av = 0;
        this.width  = PEN_LENGTH;
        this.height = PEN_WIDTH;
        this.mass = 1;
        this.isOnTable = true;
        this.fallProgress = 0;
        this.edgeProximity = 0;

        this.bodyColor    = config.bodyColor;
        this.capColor     = config.capColor;
        this.gripColor    = config.gripColor;
        this.clipColor    = config.clipColor;
        this.name         = config.name;
        this.trail        = [];
    }

    getCorners() {
        const hw = this.width / 2, hh = this.height / 2;
        const corners = [
            new Vec2(-hw, -hh), new Vec2(hw, -hh),
            new Vec2(hw, hh),   new Vec2(-hw, hh)
        ];
        return corners.map(c => c.rot(this.angle).add(new Vec2(this.x, this.y)));
    }

    getSpeed() {
        return Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    }

    update() {
        if (!this.isOnTable) {
            this.fallProgress = Math.min(1, this.fallProgress + 0.04);
            return;
        }
        this.x += this.vx;
        this.y += this.vy;
        this.angle += this.av;

        this.vx *= FRICTION;
        this.vy *= FRICTION;
        this.av *= ANGULAR_FRICTION;

        if (this.getSpeed() > 1) {
            this.trail.push({ x: this.x, y: this.y, alpha: 1 });
        }
        if (this.trail.length > 20) this.trail.shift();
        this.trail.forEach(t => t.alpha *= 0.9);
        this.trail = this.trail.filter(t => t.alpha > 0.05);

        if (Math.abs(this.vx) < MIN_VELOCITY) this.vx = 0;
        if (Math.abs(this.vy) < MIN_VELOCITY) this.vy = 0;
        if (Math.abs(this.av) < 0.001) this.av = 0;
    }

    isMoving() {
        return this.getSpeed() > MIN_VELOCITY || Math.abs(this.av) > 0.001;
    }

    draw(ctx) {
        ctx.save();

        // Draw trail
        this.trail.forEach(t => {
            ctx.globalAlpha = t.alpha * 0.2;
            ctx.fillStyle = this.bodyColor;
            ctx.beginPath();
            ctx.arc(t.x, t.y, 3, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;

        if (!this.isOnTable) {
            const scale = 1 - this.fallProgress * 0.6;
            const alpha = 1 - this.fallProgress;
            ctx.globalAlpha = alpha;
            ctx.translate(this.x, this.y);
            ctx.rotate(this.angle + this.fallProgress * 3);
            ctx.scale(scale, scale);
        } else {
            ctx.translate(this.x, this.y);
            let wobble = 0;
            if (this.edgeProximity > 0.3) {
                wobble = Math.sin(Date.now() * 0.015) * this.edgeProximity * 0.06;
            }
            ctx.rotate(this.angle + wobble);
        }

        const hw = this.width / 2;
        const hh = this.height / 2;

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        this._roundRect(ctx, -hw + 2, -hh + 2, this.width, this.height, 4);
        ctx.fill();

        // Main body
        ctx.fillStyle = this.bodyColor;
        this._roundRect(ctx, -hw, -hh, this.width, this.height, 4);
        ctx.fill();

        // Body shine
        const shineGrad = ctx.createLinearGradient(-hw, -hh, -hw, hh);
        shineGrad.addColorStop(0, 'rgba(255,255,255,0.35)');
        shineGrad.addColorStop(0.4, 'rgba(255,255,255,0.05)');
        shineGrad.addColorStop(1, 'rgba(0,0,0,0.1)');
        ctx.fillStyle = shineGrad;
        this._roundRect(ctx, -hw, -hh, this.width, this.height, 4);
        ctx.fill();

        // Cap
        ctx.fillStyle = this.capColor;
        this._roundRect(ctx, -hw, -hh, 28, this.height, 4);
        ctx.fill();
        const capShine = ctx.createLinearGradient(-hw, -hh, -hw, hh);
        capShine.addColorStop(0, 'rgba(255,255,255,0.4)');
        capShine.addColorStop(1, 'rgba(0,0,0,0.15)');
        ctx.fillStyle = capShine;
        this._roundRect(ctx, -hw, -hh, 28, this.height, 4);
        ctx.fill();

        // Clip
        ctx.fillStyle = this.clipColor;
        ctx.fillRect(-hw + 5, -hh - 2, 20, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.fillRect(-hw + 5, -hh - 2, 20, 1);

        // Grip
        ctx.fillStyle = this.gripColor;
        ctx.fillRect(hw - 35, -hh, 20, this.height);
        for (let i = 0; i < 5; i++) {
            ctx.fillStyle = 'rgba(0,0,0,0.1)';
            ctx.fillRect(hw - 35 + i * 4, -hh, 1, this.height);
        }

        // Tip
        ctx.beginPath();
        ctx.moveTo(hw - 15, -hh);
        ctx.lineTo(hw + 4, 0);
        ctx.lineTo(hw - 15, hh);
        ctx.closePath();
        ctx.fillStyle = '#e8dcc8';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(hw - 2, -2);
        ctx.lineTo(hw + 4, 0);
        ctx.lineTo(hw - 2, 2);
        ctx.closePath();
        ctx.fillStyle = '#333';
        ctx.fill();

        // Brand
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = 'bold 7px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('CELLO', -5, -1);

        // Outline
        ctx.strokeStyle = 'rgba(0,0,0,0.2)';
        ctx.lineWidth = 0.5;
        this._roundRect(ctx, -hw, -hh, this.width, this.height, 4);
        ctx.stroke();

        ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }
}

// ---- Particle Effect ----
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 6;
        this.vy = (Math.random() - 0.5) * 6;
        this.life = 1;
        this.decay = 0.02 + Math.random() * 0.03;
        this.size = 2 + Math.random() * 4;
        this.color = color;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vx *= 0.96;
        this.vy *= 0.96;
        this.life -= this.decay;
    }
    draw(ctx) {
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * this.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

// ---- SAT Collision Detection ----
function getAxes(corners) {
    const axes = [];
    for (let i = 0; i < corners.length; i++) {
        const next = (i + 1) % corners.length;
        const edge = corners[next].sub(corners[i]);
        axes.push(new Vec2(-edge.y, edge.x).norm());
    }
    return axes;
}

function project(corners, axis) {
    let min = Infinity, max = -Infinity;
    for (const c of corners) {
        const p = c.dot(axis);
        if (p < min) min = p;
        if (p > max) max = p;
    }
    return { min, max };
}

function checkSATCollision(pen1, pen2) {
    const c1 = pen1.getCorners();
    const c2 = pen2.getCorners();
    const axes = [...getAxes(c1).slice(0, 2), ...getAxes(c2).slice(0, 2)];
    let minOverlap = Infinity;
    let smallestAxis = null;
    for (let axis of axes) {
        const p1 = project(c1, axis);
        const p2 = project(c2, axis);
        const overlap = Math.min(p1.max - p2.min, p2.max - p1.min);
        if (overlap <= 0) return null;
        if (overlap < minOverlap) {
            minOverlap = overlap;
            smallestAxis = axis.clone();
        }
    }
    const d = new Vec2(pen2.x - pen1.x, pen2.y - pen1.y);
    if (d.dot(smallestAxis) < 0) {
        smallestAxis.x = -smallestAxis.x;
        smallestAxis.y = -smallestAxis.y;
    }
    return { overlap: minOverlap, normal: smallestAxis };
}

function resolveCollision(pen1, pen2, col) {
    const { normal, overlap } = col;
    pen1.x -= normal.x * overlap * 0.5;
    pen1.y -= normal.y * overlap * 0.5;
    pen2.x += normal.x * overlap * 0.5;
    pen2.y += normal.y * overlap * 0.5;

    const rv = new Vec2(pen1.vx - pen2.vx, pen1.vy - pen2.vy);
    const rvn = rv.dot(normal);
    if (rvn < 0) return;

    const j = -(1 + RESTITUTION) * rvn / (1/pen1.mass + 1/pen2.mass);
    const speed1 = pen1.getSpeed();
    const speed2 = pen2.getSpeed();
    const kickback = 1.3;

    if (speed1 > speed2) {
        pen1.vx += j * normal.x / pen1.mass * kickback;
        pen1.vy += j * normal.y / pen1.mass * kickback;
        pen2.vx -= j * normal.x / pen2.mass;
        pen2.vy -= j * normal.y / pen2.mass;
    } else {
        pen1.vx += j * normal.x / pen1.mass;
        pen1.vy += j * normal.y / pen1.mass;
        pen2.vx -= j * normal.x / pen2.mass * kickback;
        pen2.vy -= j * normal.y / pen2.mass * kickback;
    }

    const cp = new Vec2((pen1.x + pen2.x) / 2, (pen1.y + pen2.y) / 2);
    const r1 = new Vec2(cp.x - pen1.x, cp.y - pen1.y);
    const r2 = new Vec2(cp.x - pen2.x, cp.y - pen2.y);
    const impulse = normal.mul(j);
    pen1.av += r1.cross(impulse) * 0.003;
    pen2.av -= r2.cross(impulse) * 0.003;
}

// ============================================
//  MAIN GAME — Simultaneous Blind Shot
// ============================================
// States:
//   P1_AIMING  → Player 1 aims secretly
//   HANDOVER   → "Pass device to Player 2" screen
//   P2_AIMING  → Player 2 aims secretly
//   COUNTDOWN  → 3-2-1-FIRE!
//   SIMULATING → Both pens move
//   GAME_OVER  → Someone fell off

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        this.table = {
            x: TABLE_MARGIN,
            y: TABLE_MARGIN,
            w: this.canvas.width - TABLE_MARGIN * 2,
            h: this.canvas.height - TABLE_MARGIN * 2
        };

        this.mode = 'pvp';
        this.scores = [0, 0];
        this.particles = [];
        this.deskDoodles = this._generateDoodles();

        // Input
        this.isDragging = false;
        this.dragStart = null;
        this.dragEnd = null;
        this.selectedPen = null;

        // Stored shots (direction + power for each player)
        this.p1Shot = null; // { vx, vy, av }
        this.p2Shot = null;

        // Countdown
        this.countdownTimer = 0;
        this.countdownNumber = 3;

        // Settle timer
        this.settleTimer = 0;

        this._bindEvents();
        this.resetGame();
        this._gameLoop();
    }

    resetGame() {
        this.scores = [0, 0];
        this._updateScoreDisplay();
        this.newRound();
    }

    newRound() {
        const t = this.table;
        const cx = t.x + t.w / 2;
        const cy = t.y + t.h / 2;
        const gap = 18;

        this.pen1 = new Pen(cx, cy - gap, 0, {
            bodyColor: '#1a6bc4',
            capColor: '#0e4a8a',
            gripColor: '#2080e0',
            clipColor: '#c0c0c0',
            name: 'Player 1'
        });

        this.pen2 = new Pen(cx, cy + gap, Math.PI, {
            bodyColor: '#d4342a',
            capColor: '#9a1a12',
            gripColor: '#e85550',
            clipColor: '#ffd700',
            name: 'Player 2'
        });

        this.p1Shot = null;
        this.p2Shot = null;
        this.particles = [];
        this.settleTimer = 0;
        this.state = 'P1_AIMING';
        this._updateTurnDisplay();
    }

    setMode(mode) {
        this.mode = mode;
        document.getElementById('btn-pvp').classList.toggle('active', mode === 'pvp');
        document.getElementById('btn-pvc').classList.toggle('active', mode === 'pvc');
        this.resetGame();
    }

    // ---- Input ----
    _bindEvents() {
        const getPos = (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const scaleX = this.canvas.width / rect.width;
            const scaleY = this.canvas.height / rect.height;
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            return new Vec2(
                (clientX - rect.left) * scaleX,
                (clientY - rect.top) * scaleY
            );
        };

        const onDown = (e) => {
            e.preventDefault();

            // Click to dismiss HANDOVER screen
            if (this.state === 'HANDOVER') {
                if (this.mode === 'pvc') {
                    this._cpuAim();
                } else {
                    this.state = 'P2_AIMING';
                }
                this._updateTurnDisplay();
                return;
            }

            if (this.state !== 'P1_AIMING' && this.state !== 'P2_AIMING') return;

            const pos = getPos(e);
            const pen = this.state === 'P1_AIMING' ? this.pen1 : this.pen2;
            const dist = pos.sub(new Vec2(pen.x, pen.y)).len();
            if (dist < 70) {
                this.isDragging = true;
                this.dragStart = new Vec2(pen.x, pen.y);
                this.dragEnd = pos;
                this.selectedPen = pen;
            }
        };

        const onMove = (e) => {
            e.preventDefault();
            if (!this.isDragging) return;
            this.dragEnd = getPos(e);
        };

        const onUp = (e) => {
            e.preventDefault();
            if (!this.isDragging || !this.selectedPen) return;
            this.isDragging = false;

            const pen = this.selectedPen;
            const diff = this.dragStart.sub(this.dragEnd);
            let power = diff.len() * 0.08;
            power = Math.min(power, MAX_POWER);

            if (power > 0.5) {
                const dir = diff.norm();
                const shot = {
                    vx: dir.x * power,
                    vy: dir.y * power,
                    av: (this.dragEnd.y - pen.y) * 0.0005 * power
                };

                if (this.state === 'P1_AIMING') {
                    this.p1Shot = shot;
                    // Go to handover (so P2 can't see P1's aim)
                    this.state = 'HANDOVER';
                    this._updateTurnDisplay();
                } else if (this.state === 'P2_AIMING') {
                    this.p2Shot = shot;
                    // Both locked → start countdown
                    this._startCountdown();
                }
            }

            this.selectedPen = null;
            this.dragStart = null;
            this.dragEnd = null;
        };

        this.canvas.addEventListener('mousedown', onDown);
        this.canvas.addEventListener('mousemove', onMove);
        this.canvas.addEventListener('mouseup', onUp);
        this.canvas.addEventListener('mouseleave', onUp);
        this.canvas.addEventListener('touchstart', onDown, { passive: false });
        this.canvas.addEventListener('touchmove', onMove, { passive: false });
        this.canvas.addEventListener('touchend', onUp, { passive: false });
    }

    _cpuAim() {
        const pen = this.pen2;
        const target = this.pen1;
        const dx = target.x - pen.x + (Math.random() - 0.5) * 60;
        const dy = target.y - pen.y + (Math.random() - 0.5) * 60;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const power = Math.min(5 + Math.random() * 8, MAX_POWER);
        this.p2Shot = {
            vx: (dx / dist) * power,
            vy: (dy / dist) * power,
            av: (Math.random() - 0.5) * 0.04
        };
        this._startCountdown();
    }

    _startCountdown() {
        this.state = 'COUNTDOWN';
        this.countdownNumber = 3;
        this.countdownTimer = 60; // frames per number
        this._updateTurnDisplay();
    }

    // ---- Update ----
    _update() {
        // COUNTDOWN state
        if (this.state === 'COUNTDOWN') {
            this.countdownTimer--;
            if (this.countdownTimer <= 0) {
                this.countdownNumber--;
                if (this.countdownNumber <= 0) {
                    // FIRE! Apply both shots simultaneously
                    if (this.p1Shot) {
                        this.pen1.vx = this.p1Shot.vx;
                        this.pen1.vy = this.p1Shot.vy;
                        this.pen1.av = this.p1Shot.av;
                    }
                    if (this.p2Shot) {
                        this.pen2.vx = this.p2Shot.vx;
                        this.pen2.vy = this.p2Shot.vy;
                        this.pen2.av = this.p2Shot.av;
                    }
                    this.state = 'SIMULATING';
                    this._updateTurnDisplay();
                    // Fire particles
                    for (let i = 0; i < 15; i++) {
                        this.particles.push(new Particle(this.pen1.x, this.pen1.y, '#87CEEB'));
                        this.particles.push(new Particle(this.pen2.x, this.pen2.y, '#FFB6C1'));
                    }
                } else {
                    this.countdownTimer = 45;
                }
            }
        }

        // SIMULATING state
        if (this.state === 'SIMULATING') {
            this.pen1.update();
            this.pen2.update();

            // Pen-pen collision
            if (this.pen1.isOnTable && this.pen2.isOnTable) {
                const col = checkSATCollision(this.pen1, this.pen2);
                if (col) {
                    resolveCollision(this.pen1, this.pen2, col);
                    const cp = new Vec2(
                        (this.pen1.x + this.pen2.x) / 2,
                        (this.pen1.y + this.pen2.y) / 2
                    );
                    for (let i = 0; i < 12; i++) {
                        this.particles.push(new Particle(cp.x, cp.y, '#FFD700'));
                    }
                }
            }

            this._checkTableBounds(this.pen1);
            this._checkTableBounds(this.pen2);

            // Check if someone fell
            if (!this.pen1.isOnTable || !this.pen2.isOnTable) {
                this.settleTimer++;
                if (this.settleTimer > 60) {
                    this._handleFallOff();
                }
            }
            // Check if both pens stopped (no one fell) → next volley
            else if (!this.pen1.isMoving() && !this.pen2.isMoving()) {
                this.settleTimer++;
                if (this.settleTimer > 30) {
                    // Next volley: both aim again
                    this.p1Shot = null;
                    this.p2Shot = null;
                    this.settleTimer = 0;
                    this.state = 'P1_AIMING';
                    this._updateTurnDisplay();
                }
            }
        }

        // Particles
        this.particles.forEach(p => p.update());
        this.particles = this.particles.filter(p => p.life > 0);
    }

    _checkTableBounds(pen) {
        if (!pen.isOnTable) return;
        const t = this.table;
        const overshoot = 15;
        const centerOff = pen.x < t.x - overshoot || pen.x > t.x + t.w + overshoot ||
                          pen.y < t.y - overshoot || pen.y > t.y + t.h + overshoot;
        if (centerOff) {
            pen.isOnTable = false;
            for (let i = 0; i < 20; i++) {
                this.particles.push(new Particle(pen.x, pen.y,
                    pen === this.pen1 ? '#4a90d9' : '#d94a4a'));
            }
            return;
        }
        const distL = pen.x - t.x;
        const distR = (t.x + t.w) - pen.x;
        const distT = pen.y - t.y;
        const distB = (t.y + t.h) - pen.y;
        const minDist = Math.min(distL, distR, distT, distB);
        const dangerThreshold = 30;
        if (minDist < dangerThreshold && pen.getSpeed() < 2) {
            const edgePull = 0.03 * (1 - minDist / dangerThreshold);
            if (distL === minDist) pen.vx -= edgePull;
            if (distR === minDist) pen.vx += edgePull;
            if (distT === minDist) pen.vy -= edgePull;
            if (distB === minDist) pen.vy += edgePull;
        }
        pen.edgeProximity = Math.max(0, 1 - minDist / dangerThreshold);
    }

    _handleFallOff() {
        let winner = null;
        if (!this.pen1.isOnTable && !this.pen2.isOnTable) {
            winner = null;
        } else if (!this.pen1.isOnTable) {
            winner = 2;
            this.scores[1]++;
        } else if (!this.pen2.isOnTable) {
            winner = 1;
            this.scores[0]++;
        }
        this.state = 'GAME_OVER';
        this._updateScoreDisplay();

        const turnEl = document.getElementById('turn-indicator');
        turnEl.className = 'game-over';
        if (winner) {
            document.getElementById('turn-text').textContent =
                `🎉 Player ${winner} Wins This Round! 🎉`;
            for (let i = 0; i < 40; i++) {
                const colors = ['#FFD700', '#FF6347', '#00CED1', '#FF69B4', '#7CFC00'];
                this.particles.push(new Particle(
                    this.canvas.width / 2 + (Math.random() - 0.5) * 300,
                    this.canvas.height / 2 + (Math.random() - 0.5) * 200,
                    colors[Math.floor(Math.random() * colors.length)]
                ));
            }
        } else {
            document.getElementById('turn-text').textContent = '😲 Draw! Both pens fell off!';
        }
    }

    // ---- Rendering ----
    _render() {
        const ctx = this.ctx;
        const W = this.canvas.width;
        const H = this.canvas.height;
        const t = this.table;

        // Classroom floor
        ctx.fillStyle = '#b8a88a';
        ctx.fillRect(0, 0, W, H);

        // Desk
        this._drawWoodDesk(ctx, t);
        this._drawDeskDecorations(ctx, t);

        // Table edge
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 3;
        ctx.strokeRect(t.x, t.y, t.w, t.h);

        // Danger zone
        this._drawDangerZone(ctx, t);

        // Draw pens
        this.pen1.draw(ctx);
        this.pen2.draw(ctx);

        // Aiming indicator (only visible to current aiming player)
        if (this.isDragging && this.dragStart && this.dragEnd) {
            this._drawAimIndicator(ctx);
        }

        // Particles
        this.particles.forEach(p => p.draw(ctx));

        // Active pen badge during aiming
        if (this.state === 'P1_AIMING' || this.state === 'P2_AIMING') {
            const pen = this.state === 'P1_AIMING' ? this.pen1 : this.pen2;
            const playerNum = this.state === 'P1_AIMING' ? 1 : 2;
            this._drawTurnBadge(ctx, pen, playerNum);
        }

        // Corner labels
        this._drawCornerLabels(ctx, t);

        // ---- OVERLAY SCREENS ----
        if (this.state === 'HANDOVER') {
            this._drawHandoverOverlay(ctx, W, H);
        }
        if (this.state === 'COUNTDOWN') {
            this._drawCountdownOverlay(ctx, W, H);
        }
    }

    // ---- Handover overlay ----
    _drawHandoverOverlay(ctx, W, H) {
        // Dark semi-transparent backdrop
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(0, 0, W, H);

        // Card in center
        const cardW = 420, cardH = 200;
        const cx = W / 2, cy = H / 2;
        ctx.fillStyle = '#2a4a2a';
        ctx.beginPath();
        this._roundRectPath(ctx, cx - cardW/2, cy - cardH/2, cardW, cardH, 16);
        ctx.fill();
        ctx.strokeStyle = '#8B7355';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Checkmark for P1
        ctx.fillStyle = '#4CAF50';
        ctx.font = 'bold 28px Kalam';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✅ Player 1 Shot Locked!', cx, cy - 55);

        // Main message
        ctx.fillStyle = '#FFE4B5';
        ctx.font = 'bold 30px Kalam';
        ctx.fillText('🔄 Pass to Player 2', cx, cy);

        // Sub text
        ctx.fillStyle = '#aaa';
        ctx.font = '18px Kalam';
        if (this.mode === 'pvc') {
            ctx.fillText('Click anywhere — Computer will aim', cx, cy + 45);
        } else {
            ctx.fillText('Player 2: Click anywhere when ready', cx, cy + 45);
        }

        // Pulsing border
        const pulse = (Math.sin(Date.now() * 0.004) + 1) / 2;
        ctx.strokeStyle = `rgba(255,228,181,${0.3 + pulse * 0.4})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        this._roundRectPath(ctx, cx - cardW/2 - 6, cy - cardH/2 - 6, cardW + 12, cardH + 12, 20);
        ctx.stroke();
    }

    // ---- Countdown overlay ----
    _drawCountdownOverlay(ctx, W, H) {
        const cx = W / 2, cy = H / 2;

        // Light backdrop
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(0, 0, W, H);

        // Big countdown number
        const num = this.countdownNumber;
        const scale = 1 + (this.countdownTimer / 60) * 0.3;
        const alpha = 0.5 + (this.countdownTimer / 60) * 0.5;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.globalAlpha = alpha;

        if (num > 0) {
            ctx.fillStyle = '#FFD700';
            ctx.font = 'bold 120px Kalam';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = 'rgba(0,0,0,0.5)';
            ctx.shadowBlur = 20;
            ctx.fillText(num, 0, 0);
            ctx.shadowBlur = 0;
        }

        ctx.globalAlpha = 1;
        ctx.restore();

        // "Get Ready!" text
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 22px Kalam';
        ctx.textAlign = 'center';
        ctx.fillText('Both shots locked! Get ready...', cx, cy + 80);
    }

    // ---- Utility for rounded rect path ----
    _roundRectPath(ctx, x, y, w, h, r) {
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    _drawWoodDesk(ctx, t) {
        const woodGrad = ctx.createLinearGradient(t.x, t.y, t.x, t.y + t.h);
        woodGrad.addColorStop(0,   '#c4944a');
        woodGrad.addColorStop(0.3, '#b8863e');
        woodGrad.addColorStop(0.7, '#c49050');
        woodGrad.addColorStop(1,   '#a87a38');
        ctx.fillStyle = woodGrad;
        ctx.fillRect(t.x, t.y, t.w, t.h);

        ctx.strokeStyle = 'rgba(0,0,0,0.04)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 30; i++) {
            const y = t.y + (t.h / 30) * i + Math.random() * 5;
            ctx.beginPath();
            ctx.moveTo(t.x, y);
            for (let x = t.x; x < t.x + t.w; x += 20) {
                ctx.lineTo(x, y + Math.sin(x * 0.01 + i) * 2);
            }
            ctx.stroke();
        }
    }

    _generateDoodles() {
        const doodles = [];
        for (let i = 0; i < 3; i++) {
            doodles.push({ type: 'circle', x: 100 + Math.random() * 700, y: 80 + Math.random() * 390, r: 15 + Math.random() * 25 });
        }
        const initials = ['RS', 'AK', 'P❤S', 'KV', '2026'];
        for (let i = 0; i < initials.length; i++) {
            doodles.push({ type: 'text', text: initials[i], x: 80 + Math.random() * 740, y: 70 + Math.random() * 400, angle: (Math.random() - 0.5) * 0.5, size: 8 + Math.random() * 5 });
        }
        for (let i = 0; i < 8; i++) {
            doodles.push({ type: 'scratch', x1: 60 + Math.random() * 780, y1: 60 + Math.random() * 420, len: 15 + Math.random() * 30, angle: Math.random() * Math.PI });
        }
        return doodles;
    }

    _drawDeskDecorations(ctx, t) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(t.x, t.y, t.w, t.h);
        ctx.clip();
        for (const d of this.deskDoodles) {
            if (d.type === 'circle') {
                ctx.strokeStyle = 'rgba(80,60,30,0.08)';
                ctx.lineWidth = 0.5;
                ctx.beginPath();
                ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
                ctx.stroke();
            } else if (d.type === 'text') {
                ctx.save();
                ctx.translate(d.x, d.y);
                ctx.rotate(d.angle);
                ctx.fillStyle = 'rgba(80,60,30,0.08)';
                ctx.font = `${d.size}px Arial`;
                ctx.fillText(d.text, 0, 0);
                ctx.restore();
            } else if (d.type === 'scratch') {
                ctx.strokeStyle = 'rgba(80,60,30,0.06)';
                ctx.lineWidth = 0.5;
                ctx.beginPath();
                ctx.moveTo(d.x1, d.y1);
                ctx.lineTo(d.x1 + Math.cos(d.angle) * d.len, d.y1 + Math.sin(d.angle) * d.len);
                ctx.stroke();
            }
        }
        // Notebook lines
        ctx.strokeStyle = 'rgba(100,100,200,0.04)';
        ctx.lineWidth = 0.5;
        const nbX = t.x + t.w/2 - 80, nbY = t.y + t.h/2 - 60;
        for (let i = 0; i < 15; i++) {
            ctx.beginPath();
            ctx.moveTo(nbX, nbY + i * 8);
            ctx.lineTo(nbX + 160, nbY + i * 8);
            ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(200,50,50,0.05)';
        ctx.beginPath();
        ctx.moveTo(nbX + 25, nbY);
        ctx.lineTo(nbX + 25, nbY + 112);
        ctx.stroke();
        ctx.restore();
    }

    _drawDangerZone(ctx, t) {
        const dw = 25;
        ctx.save();
        ctx.beginPath();
        ctx.rect(t.x, t.y, t.w, t.h);
        ctx.clip();
        ctx.fillStyle = 'rgba(255,0,0,0.04)';
        ctx.fillRect(t.x, t.y, t.w, dw);
        ctx.fillRect(t.x, t.y + t.h - dw, t.w, dw);
        ctx.fillRect(t.x, t.y, dw, t.h);
        ctx.fillRect(t.x + t.w - dw, t.y, dw, t.h);
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = 'rgba(200,50,50,0.12)';
        ctx.lineWidth = 1;
        ctx.strokeRect(t.x + dw, t.y + dw, t.w - dw * 2, t.h - dw * 2);
        ctx.setLineDash([]);
        ctx.restore();
    }

    _drawAimIndicator(ctx) {
        const pen = this.selectedPen;
        const diff = this.dragStart.sub(this.dragEnd);
        let power = Math.min(diff.len() * 0.08, MAX_POWER);
        const dir = diff.norm();
        const endX = pen.x + dir.x * power * 8;
        const endY = pen.y + dir.y * power * 8;

        // Direction line
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pen.x, pen.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Arrow head
        const angle = Math.atan2(endY - pen.y, endX - pen.x);
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX - 10 * Math.cos(angle - 0.4), endY - 10 * Math.sin(angle - 0.4));
        ctx.lineTo(endX - 10 * Math.cos(angle + 0.4), endY - 10 * Math.sin(angle + 0.4));
        ctx.closePath();
        ctx.fill();

        // Power bar
        const maxBarW = 80;
        const barW = (power / MAX_POWER) * maxBarW;
        const barX = pen.x - maxBarW / 2;
        const barY = pen.y - 35;
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(barX - 1, barY - 1, maxBarW + 2, 8);
        const ratio = power / MAX_POWER;
        const r = Math.floor(ratio > 0.5 ? 255 : ratio * 2 * 255);
        const g = Math.floor(ratio < 0.5 ? 255 : (1 - ratio) * 2 * 255);
        ctx.fillStyle = `rgb(${r},${g},50)`;
        ctx.fillRect(barX, barY, barW, 6);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px Kalam';
        ctx.textAlign = 'center';
        ctx.fillText(`Power: ${Math.round(ratio * 100)}%`, pen.x, barY - 4);
    }

    _drawTurnBadge(ctx, pen, playerNum) {
        const bx = pen.x, by = pen.y - 30;
        ctx.fillStyle = playerNum === 1 ? 'rgba(74,144,217,0.85)' : 'rgba(217,74,106,0.85)';
        ctx.beginPath();
        ctx.moveTo(bx, by + 12);
        ctx.lineTo(bx - 8, by);
        ctx.lineTo(bx - 35, by);
        ctx.arcTo(bx - 40, by, bx - 40, by - 5, 4);
        ctx.lineTo(bx - 40, by - 18);
        ctx.arcTo(bx - 40, by - 22, bx - 35, by - 22, 4);
        ctx.lineTo(bx + 35, by - 22);
        ctx.arcTo(bx + 40, by - 22, bx + 40, by - 18, 4);
        ctx.lineTo(bx + 40, by);
        ctx.arcTo(bx + 40, by, bx + 35, by, 4);
        ctx.lineTo(bx + 8, by);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px Kalam';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`AIM YOUR SHOT!`, bx, by - 8);

        const pulse = (Math.sin(Date.now() * 0.005) + 1) / 2;
        ctx.strokeStyle = `rgba(255,255,255,${0.2 + pulse * 0.3})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pen.x, pen.y, 45 + pulse * 8, 0, Math.PI * 2);
        ctx.stroke();
    }

    _drawCornerLabels(ctx, t) {
        ctx.fillStyle = 'rgba(80,60,30,0.15)';
        ctx.font = 'bold 10px Kalam';
        ctx.textAlign = 'left';
        ctx.fillText('🔵 P1', t.x + 5, t.y + t.h - 8);
        ctx.textAlign = 'right';
        ctx.fillText('🔴 P2', t.x + t.w - 5, t.y + t.h - 8);
    }

    // ---- UI ----
    _updateScoreDisplay() {
        document.getElementById('p1-score').textContent = this.scores[0];
        document.getElementById('p2-score').textContent = this.scores[1];
    }

    _updateTurnDisplay() {
        const el = document.getElementById('turn-indicator');
        const text = document.getElementById('turn-text');
        el.className = '';

        switch (this.state) {
            case 'P1_AIMING':
                el.classList.add('player1-turn');
                text.textContent = '🔵 Player 1 — Aim your shot secretly! Drag your pen to aim.';
                break;
            case 'HANDOVER':
                el.classList.add('player2-turn');
                text.textContent = '🔒 Player 1 locked in! Pass the device...';
                break;
            case 'P2_AIMING':
                el.classList.add('player2-turn');
                text.textContent = '🔴 Player 2 — Aim your shot secretly! Drag your pen to aim.';
                break;
            case 'COUNTDOWN':
                text.textContent = '💥 Both locked! Firing in...';
                break;
            case 'SIMULATING':
                text.textContent = '⚡ FIRE! Pens in motion...';
                break;
        }
    }

    // ---- Game Loop ----
    _gameLoop() {
        this._update();
        this._render();
        requestAnimationFrame(() => this._gameLoop());
    }
}

// ---- Start ----
const game = new Game();
