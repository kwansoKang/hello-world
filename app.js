(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  const scoreEl = document.getElementById('score');
  const levelEl = document.getElementById('level');
  const livesEl = document.getElementById('lives');
  const overlay = document.getElementById('overlay');
  const startBtn = document.getElementById('startBtn');

  const BRICK_ROWS = 5;
  const BRICK_COLS = 8;
  const BRICK_PADDING = 6;
  const BRICK_TOP_OFFSET = 60;
  const BRICK_SIDE_OFFSET = 20;
  const BRICK_HEIGHT = 20;
  const BRICK_COLORS = ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4fd1c5'];

  const PADDLE_WIDTH = 90;
  const PADDLE_HEIGHT = 12;
  const PADDLE_Y = H - 30;
  const PADDLE_SPEED = 7;

  const BALL_RADIUS = 7;
  const BASE_BALL_SPEED = 4.5;

  let state = 'ready'; // ready | playing | paused | win | gameover
  let score = 0;
  let lives = 3;
  let level = 1;

  let paddle = { x: (W - PADDLE_WIDTH) / 2 };
  let ball = {};
  let bricks = [];
  let keys = { left: false, right: false };

  function brickWidth() {
    return (W - BRICK_SIDE_OFFSET * 2 - BRICK_PADDING * (BRICK_COLS - 1)) / BRICK_COLS;
  }

  function buildBricks() {
    bricks = [];
    const bw = brickWidth();
    for (let r = 0; r < BRICK_ROWS; r++) {
      for (let c = 0; c < BRICK_COLS; c++) {
        bricks.push({
          x: BRICK_SIDE_OFFSET + c * (bw + BRICK_PADDING),
          y: BRICK_TOP_OFFSET + r * (BRICK_HEIGHT + BRICK_PADDING),
          w: bw,
          h: BRICK_HEIGHT,
          color: BRICK_COLORS[r % BRICK_COLORS.length],
          alive: true,
        });
      }
    }
  }

  function resetBall(speedBoost = 0) {
    const speed = BASE_BALL_SPEED + speedBoost;
    const angle = (Math.random() * 0.5 + 0.25) * Math.PI; // between 45deg and 135deg
    ball = {
      x: W / 2,
      y: PADDLE_Y - BALL_RADIUS - 1,
      dx: speed * Math.cos(angle) * (Math.random() < 0.5 ? -1 : 1),
      dy: -speed * Math.abs(Math.sin(angle)),
    };
  }

  function resetPaddle() {
    paddle.x = (W - PADDLE_WIDTH) / 2;
  }

  function startLevel(newLevel) {
    level = newLevel;
    levelEl.textContent = level;
    buildBricks();
    resetPaddle();
    resetBall((level - 1) * 0.6);
  }

  function newGame() {
    score = 0;
    lives = 3;
    scoreEl.textContent = score;
    livesEl.textContent = lives;
    startLevel(1);
  }

  function showOverlay(title, lines, buttonLabel = '시작하기') {
    overlay.innerHTML = '';
    const h1 = document.createElement('h1');
    h1.textContent = title;
    overlay.appendChild(h1);
    lines.forEach((line) => {
      const p = document.createElement('p');
      p.textContent = line;
      overlay.appendChild(p);
    });
    const btn = document.createElement('button');
    btn.id = 'startBtn';
    btn.textContent = buttonLabel;
    btn.addEventListener('click', handleStart);
    overlay.appendChild(btn);
    overlay.classList.remove('hidden');
  }

  function handleStart() {
    if (state === 'ready' || state === 'gameover') {
      newGame();
    }
    // 'levelcleared' and 'paused' resume as-is (level/score already set up)
    state = 'playing';
    overlay.classList.add('hidden');
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      showOverlay('일시정지', ['스페이스바 또는 버튼으로 계속하기'], '계속하기');
    } else if (state === 'paused') {
      state = 'playing';
      overlay.classList.add('hidden');
    }
  }

  // --- Input ---
  document.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft') keys.left = true;
    if (e.code === 'ArrowRight') keys.right = true;
    if (e.code === 'Space') {
      e.preventDefault();
      if (state === 'ready' || state === 'gameover' || state === 'levelcleared') {
        handleStart();
      } else {
        togglePause();
      }
    }
  });
  document.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'ArrowRight') keys.right = false;
  });

  function movePaddleTo(clientX) {
    const rect = canvas.getBoundingClientRect();
    const scale = W / rect.width;
    const x = (clientX - rect.left) * scale;
    paddle.x = Math.min(Math.max(x - PADDLE_WIDTH / 2, 0), W - PADDLE_WIDTH);
  }

  canvas.addEventListener('mousemove', (e) => movePaddleTo(e.clientX));
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (e.touches[0]) movePaddleTo(e.touches[0].clientX);
  }, { passive: false });
  canvas.addEventListener('click', () => {
    if (state === 'ready' || state === 'gameover' || state === 'levelcleared') handleStart();
  });
  startBtn.addEventListener('click', handleStart);

  // --- Update ---
  function update() {
    if (keys.left) paddle.x = Math.max(paddle.x - PADDLE_SPEED, 0);
    if (keys.right) paddle.x = Math.min(paddle.x + PADDLE_SPEED, W - PADDLE_WIDTH);

    ball.x += ball.dx;
    ball.y += ball.dy;

    if (ball.x - BALL_RADIUS < 0) {
      ball.x = BALL_RADIUS;
      ball.dx *= -1;
    } else if (ball.x + BALL_RADIUS > W) {
      ball.x = W - BALL_RADIUS;
      ball.dx *= -1;
    }
    if (ball.y - BALL_RADIUS < 0) {
      ball.y = BALL_RADIUS;
      ball.dy *= -1;
    }

    // paddle collision
    if (
      ball.dy > 0 &&
      ball.y + BALL_RADIUS >= PADDLE_Y &&
      ball.y + BALL_RADIUS <= PADDLE_Y + PADDLE_HEIGHT + 6 &&
      ball.x >= paddle.x &&
      ball.x <= paddle.x + PADDLE_WIDTH
    ) {
      const hitPos = (ball.x - (paddle.x + PADDLE_WIDTH / 2)) / (PADDLE_WIDTH / 2); // -1..1
      const speed = Math.hypot(ball.dx, ball.dy);
      const maxBounceAngle = (Math.PI * 5) / 12; // 75deg
      const angle = hitPos * maxBounceAngle;
      ball.dx = speed * Math.sin(angle);
      ball.dy = -Math.abs(speed * Math.cos(angle));
      ball.y = PADDLE_Y - BALL_RADIUS;
    }

    // brick collisions
    for (const brick of bricks) {
      if (!brick.alive) continue;
      if (
        ball.x + BALL_RADIUS > brick.x &&
        ball.x - BALL_RADIUS < brick.x + brick.w &&
        ball.y + BALL_RADIUS > brick.y &&
        ball.y - BALL_RADIUS < brick.y + brick.h
      ) {
        brick.alive = false;
        score += 10;
        scoreEl.textContent = score;

        const overlapLeft = ball.x + BALL_RADIUS - brick.x;
        const overlapRight = brick.x + brick.w - (ball.x - BALL_RADIUS);
        const overlapTop = ball.y + BALL_RADIUS - brick.y;
        const overlapBottom = brick.y + brick.h - (ball.y - BALL_RADIUS);
        const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
        if (minOverlap === overlapTop || minOverlap === overlapBottom) {
          ball.dy *= -1;
        } else {
          ball.dx *= -1;
        }
        break;
      }
    }

    // ball fell below paddle
    if (ball.y - BALL_RADIUS > H) {
      lives -= 1;
      livesEl.textContent = lives;
      if (lives <= 0) {
        state = 'gameover';
        showOverlay('게임 오버', [`최종 점수: ${score}`], '다시 시작하기');
        return;
      }
      resetPaddle();
      resetBall((level - 1) * 0.6);
    }

    if (bricks.every((b) => !b.alive)) {
      const clearedLevel = level;
      startLevel(level + 1);
      state = 'levelcleared';
      showOverlay(`레벨 ${clearedLevel} 클리어!`, [`점수: ${score}`], '다음 레벨 시작');
    }
  }

  // --- Draw ---
  function draw() {
    ctx.clearRect(0, 0, W, H);

    // bricks
    for (const brick of bricks) {
      if (!brick.alive) continue;
      ctx.fillStyle = brick.color;
      ctx.fillRect(brick.x, brick.y, brick.w, brick.h);
    }

    // paddle
    ctx.fillStyle = '#4fd1c5';
    ctx.fillRect(paddle.x, PADDLE_Y, PADDLE_WIDTH, PADDLE_HEIGHT);

    // ball
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  function loop() {
    if (state === 'playing') {
      update();
    }
    draw();
    requestAnimationFrame(loop);
  }

  startLevel(1);
  draw();
  requestAnimationFrame(loop);
})();
