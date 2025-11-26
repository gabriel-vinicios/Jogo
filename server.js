const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const path = require('path');

const PORT = 3000;

// Servir arquivos estáticos
app.use(express.static('public'));

// Rota principal
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Estado do jogo
let players = {};
let enemies = [];
let coins = [];
let powerUps = [];
let particles = [];
let gameLevel = 1;
let bossEnemy = null;
let nextEnemyId = 10;
let enemySpawnTimer = 0;

// Inicializar inimigos
function initEnemies() {
  const baseSpeed = 1 + (gameLevel * 0.3);
  enemies = [
    { id: 1, x: 400, y: 350, width: 40, height: 40, direction: 1, speed: baseSpeed + 1, health: 1, type: 'normal' },
    { id: 2, x: 600, y: 250, width: 40, height: 40, direction: -1, speed: baseSpeed + 0.5, health: 1, type: 'normal' },
    { id: 3, x: 900, y: 350, width: 40, height: 40, direction: 1, speed: baseSpeed + 1.5, health: 1, type: 'normal' }
  ];
  
  // Adicionar inimigos extras conforme o nível aumenta
  if (gameLevel >= 2) {
    enemies.push({ id: 4, x: 200, y: 450, width: 40, height: 40, direction: 1, speed: baseSpeed + 2, health: 1, type: 'fast' });
  }
  if (gameLevel >= 3) {
    enemies.push({ id: 5, x: 750, y: 200, width: 50, height: 50, direction: -1, speed: baseSpeed, health: 2, type: 'tank' });
  }
}

// Inicializar moedas
function initCoins() {
  coins = [
    { id: 1, x: 300, y: 300, collected: false },
    { id: 2, x: 500, y: 200, collected: false },
    { id: 3, x: 700, y: 250, collected: false },
    { id: 4, x: 850, y: 300, collected: false },
    { id: 5, x: 1000, y: 200, collected: false }
  ];
}

// Inicializar power-ups
function initPowerUps() {
  powerUps = [
    { id: 1, x: 450, y: 300, type: 'speed', active: true, duration: 5000 },
    { id: 2, x: 750, y: 250, type: 'jump', active: true, duration: 5000 },
    { id: 3, x: 150, y: 200, type: 'invincible', active: true, duration: 4000 },
    { id: 4, x: 950, y: 300, type: 'double_jump', active: true, duration: 6000 }
  ];
}

// Spawn boss
function spawnBoss() {
  bossEnemy = {
    id: 'boss',
    x: 1000,
    y: 450,
    width: 80,
    height: 80,
    direction: -1,
    speed: 1.5,
    health: 10 * gameLevel,
    maxHealth: 10 * gameLevel,
    type: 'boss',
    attackCooldown: 0
  };
}

// Criar partículas
function createParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    particles.push({
      id: Date.now() + Math.random(),
      x: x,
      y: y,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 8,
      color: color,
      life: 1,
      size: Math.random() * 5 + 2
    });
  }
}

// Atualizar partículas
function updateParticles() {
  particles = particles.filter(p => p.life > 0);
  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.2; // Gravidade
    p.life -= 0.02;
  });
}

// Verificar progressão de nível baseada em score
function checkLevelProgression() {
  const scores = Object.values(players).map(p => p.score);
  const maxScore = Math.max(...scores, 0);
  
  // A cada 200 pontos, aumenta o nível
  const calculatedLevel = Math.floor(maxScore / 200) + 1;
  
  if (calculatedLevel > gameLevel) {
    gameLevel = calculatedLevel;
    console.log(`Nível aumentado para ${gameLevel}!`);
    io.emit('levelUp', { newLevel: gameLevel });
    
    // Respawn de moedas ao subir de nível
    coins.forEach(c => c.collected = false);
  }
}

// Spawn de novos inimigos
function spawnEnemies() {
  enemySpawnTimer++;
  
  // Spawn rate baseado no nível (mais rápido conforme avança)
  const spawnRate = Math.max(300 - (gameLevel * 30), 120); // 5 segundos a 2 segundos
  
  if (enemySpawnTimer >= spawnRate && enemies.length < 10) {
    enemySpawnTimer = 0;
    
    const baseSpeed = 1 + (gameLevel * 0.3);
    const types = ['normal', 'normal', 'fast', 'tank']; // mais normais
    const selectedType = types[Math.floor(Math.random() * types.length)];
    
    let width = 40;
    let height = 40;
    let health = 1;
    let speed = baseSpeed + 1 + Math.random();
    
    if (selectedType === 'tank') {
      width = 50;
      height = 50;
      health = 2;
      speed = baseSpeed + 0.5;
    } else if (selectedType === 'fast') {
      speed = baseSpeed + 2.5;
    }
    
    // Garantir que a direção seja correta baseada na posição inicial
    const spawnOnRight = Math.random() > 0.5;
    
    const newEnemy = {
      id: nextEnemyId++,
      x: spawnOnRight ? 950 : 350,  // Spawn dentro da área segura
      y: 200 + Math.random() * 200,
      width: width,
      height: height,
      direction: spawnOnRight ? -1 : 1, // Se spawnar à direita, vai para esquerda
      speed: speed,
      health: health,
      type: selectedType
    };
    
    enemies.push(newEnemy);
    console.log(`Novo inimigo spawnou: ${selectedType} (ID: ${newEnemy.id})`);
  }
}

initEnemies();
initCoins();
initPowerUps();

// Verificar se deve spawnar boss inicial
if (gameLevel >= 3 && gameLevel % 3 === 0) {
  console.log(`Iniciando com BOSS no nível ${gameLevel}`);
  spawnBoss();
}

// Atualizar posição dos inimigos
function updateEnemies() {
  enemies.forEach(enemy => {
    enemy.x += enemy.speed * enemy.direction;
    
    // Inverter direção nas bordas
    if (enemy.x <= 300 || enemy.x >= 1000) {
      enemy.direction *= -1;
    }
  });
  
  // Atualizar boss
  if (bossEnemy) {
    bossEnemy.x += bossEnemy.speed * bossEnemy.direction;
    
    if (bossEnemy.x <= 100 || bossEnemy.x >= 1000) {
      bossEnemy.direction *= -1;
    }
    
    // Boss ataca ocasionalmente
    if (bossEnemy.attackCooldown > 0) {
      bossEnemy.attackCooldown--;
    }
  }
  
  // Remover inimigos mortos
  enemies = enemies.filter(e => e.health > 0);
}

// Respawn power-ups
function respawnPowerUps() {
  if (Math.random() < 0.005) { // 0.5% de chance por frame
    const types = ['speed', 'jump', 'invincible', 'double_jump', 'shooter'];
    const newPowerUp = {
      id: Date.now(),
      x: Math.random() * 1000 + 100,
      y: Math.random() * 300 + 150,
      type: types[Math.floor(Math.random() * types.length)],
      active: true,
      duration: 5000
    };
    powerUps.push(newPowerUp);
  }
}

// Atualizar power-ups dos jogadores
function updatePlayerPowerUps() {
  Object.values(players).forEach(player => {
    if (player.powerUpEnd && Date.now() > player.powerUpEnd) {
      player.powerUp = null;
      player.canDoubleJump = false;
      player.isInvincible = false;
      player.canShoot = false;
      player.powerUpEnd = 0;
    }
  });
}

// Verificar se deve spawnar boss
function checkBossSpawn() {
  if (gameLevel >= 3 && gameLevel % 3 === 0 && !bossEnemy) {
    console.log(`Spawnando BOSS no nível ${gameLevel}!`);
    spawnBoss();
  }
}

// Loop do jogo
setInterval(() => {
  updateEnemies();
  updateParticles();
  respawnPowerUps();
  updatePlayerPowerUps();
  spawnEnemies();
  checkBossSpawn();
  checkLevelProgression();
  
  io.emit('gameState', {
    enemies: enemies,
    coins: coins.filter(c => !c.collected),
    powerUps: powerUps.filter(p => p.active),
    particles: particles,
    bossEnemy: bossEnemy,
    gameLevel: gameLevel
  });
}, 1000 / 60); // 60 FPS

// Socket.io eventos
io.on('connection', (socket) => {
  console.log('Novo jogador conectado:', socket.id);
  
  // Criar novo jogador
  players[socket.id] = {
    id: socket.id,
    x: 100,
    y: 300,
    width: 30,
    height: 30,
    velocityY: 0,
    velocityX: 0,
    score: 0,
    lives: 3,
    powerUp: null,
    powerUpEnd: 0,
    canDoubleJump: false,
    hasDoubleJumped: false,
    isInvincible: false,
    canShoot: false,
    color: `hsl(${Math.random() * 360}, 70%, 50%)`
  };
  
  // Enviar estado inicial
  socket.emit('init', {
    player: players[socket.id],
    players: players,
    enemies: enemies,
    coins: coins.filter(c => !c.collected),
    powerUps: powerUps.filter(p => p.active),
    bossEnemy: bossEnemy,
    gameLevel: gameLevel
  });
  
  // Broadcast novo jogador para outros
  socket.broadcast.emit('newPlayer', players[socket.id]);
  
  // Receber movimento do jogador
  socket.on('move', (data) => {
    if (players[socket.id]) {
      players[socket.id].x = data.x;
      players[socket.id].y = data.y;
      players[socket.id].velocityY = data.velocityY;
      players[socket.id].velocityX = data.velocityX;
      
      // Broadcast para outros jogadores
      socket.broadcast.emit('playerMoved', {
        id: socket.id,
        x: data.x,
        y: data.y
      });
    }
  });
  
  // Coletar power-up
  socket.on('collectPowerUp', (powerUpId) => {
    const powerUp = powerUps.find(p => p.id === powerUpId);
    if (powerUp && powerUp.active && players[socket.id]) {
      powerUp.active = false;
      players[socket.id].powerUp = powerUp.type;
      players[socket.id].powerUpEnd = Date.now() + powerUp.duration;
      
      // Aplicar efeitos
      if (powerUp.type === 'double_jump') {
        players[socket.id].canDoubleJump = true;
      } else if (powerUp.type === 'invincible') {
        players[socket.id].isInvincible = true;
      } else if (powerUp.type === 'shooter') {
        players[socket.id].canShoot = true;
      }
      
      createParticles(powerUp.x, powerUp.y, '#FFD700', 20);
      
      // Enviar para o jogador com todos os dados
      socket.emit('powerUpCollected', { 
        powerUpId, 
        playerId: socket.id, 
        type: powerUp.type,
        duration: powerUp.duration
      });
      
      // Broadcast para outros jogadores
      socket.broadcast.emit('powerUpCollected', { 
        powerUpId, 
        playerId: socket.id, 
        type: powerUp.type,
        duration: powerUp.duration
      });
    }
  });
  
  // Atacar inimigo
  socket.on('attackEnemy', (data) => {
    const enemy = enemies.find(e => e.id === data.enemyId);
    if (enemy) {
      enemy.health--;
      createParticles(enemy.x + enemy.width/2, enemy.y + enemy.height/2, '#FF0000', 15);
      
      if (enemy.health <= 0) {
        players[socket.id].score += 50;
        io.emit('enemyDefeated', { enemyId: enemy.id, playerId: socket.id, score: players[socket.id].score });
      }
    }
    
    // Atacar boss
    if (bossEnemy && data.enemyId === 'boss') {
      bossEnemy.health--;
      createParticles(bossEnemy.x + bossEnemy.width/2, bossEnemy.y + bossEnemy.height/2, '#FF00FF', 20);
      
      if (bossEnemy.health <= 0) {
        players[socket.id].score += 500;
        gameLevel++;
        console.log(`BOSS derrotado! Novo nível: ${gameLevel}`);
        io.emit('bossDefeated', { playerId: socket.id, score: players[socket.id].score, newLevel: gameLevel });
        bossEnemy = null;
        
        // Reiniciar nível
        setTimeout(() => {
          initEnemies();
          initCoins();
          console.log(`Nível reiniciado. Próximo boss no nível ${gameLevel + (3 - gameLevel % 3)}`);
        }, 3000);
      }
    }
  });
  
  // Jogador morreu
  socket.on('playerDied', () => {
    if (players[socket.id] && !players[socket.id].isInvincible) {
      players[socket.id].lives--;
      
      console.log(`Jogador ${socket.id} morreu. Vidas restantes: ${players[socket.id].lives}`);
      
      if (players[socket.id].lives <= 0) {
        const finalScore = players[socket.id].score;
        players[socket.id].lives = 3;
        players[socket.id].score = Math.floor(players[socket.id].score / 2);
        
        // Enviar Game Over e desconectar após 5 segundos
        socket.emit('gameOver', { 
          playerId: socket.id, 
          finalScore: finalScore,
          disconnect: true
        });
        
        socket.broadcast.emit('playerGameOver', { playerId: socket.id });
        
        // Desconectar jogador após 5 segundos
        setTimeout(() => {
          console.log(`Desconectando jogador ${socket.id} após Game Over`);
          socket.disconnect(true);
        }, 5000);
        
        return; // Não continuar processamento
      }
      
      // Resetar posição
      players[socket.id].x = 100;
      players[socket.id].y = 300;
      players[socket.id].velocityY = 0;
      players[socket.id].isInvincible = true;
      players[socket.id].powerUp = 'invincible';
      players[socket.id].powerUpEnd = Date.now() + 2000;
      
      // Enviar para o jogador
      socket.emit('playerDied', { 
        playerId: socket.id, 
        lives: players[socket.id].lives,
        score: players[socket.id].score
      });
      
      // Broadcast para outros jogadores
      socket.broadcast.emit('playerDied', { 
        playerId: socket.id, 
        lives: players[socket.id].lives,
        score: players[socket.id].score
      });
    }
  });
  
  // Coletar moeda
  socket.on('collectCoin', (coinId) => {
    const coin = coins.find(c => c.id === coinId);
    if (coin && !coin.collected) {
      coin.collected = true;
      if (players[socket.id]) {
        players[socket.id].score += 10;
        createParticles(coin.x, coin.y, '#FFD700', 8);
        io.emit('coinCollected', { coinId, playerId: socket.id, score: players[socket.id].score });
        
        // Verificar se coletou todas as moedas
        const allCoinsCollected = coins.every(c => c.collected);
        if (allCoinsCollected) {
          players[socket.id].score += 100;
          setTimeout(() => {
            initCoins();
          }, 2000);
          io.emit('allCoinsCollected', { playerId: socket.id, bonus: 100 });
        }
      }
    }
  });
  
  // Jogador desconectou
  socket.on('disconnect', () => {
    console.log('Jogador desconectado:', socket.id);
    delete players[socket.id];
    socket.broadcast.emit('playerDisconnected', socket.id);
  });
  
  // Comando para forçar spawn do boss (debug)
  socket.on('spawnBossNow', () => {
    if (!bossEnemy) {
      gameLevel = Math.max(3, gameLevel);
      spawnBoss();
      io.emit('bossSpawned', { level: gameLevel });
      console.log('Boss forçado a spawnar por comando do jogador');
    }
  });
});

http.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
