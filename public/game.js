// Configuração do Canvas
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Socket.io
const socket = io();

// Variáveis do jogo
let player = null;
let players = {};
let enemies = [];
let coins = [];
let powerUps = [];
let particles = [];
let projectiles = [];
let bossEnemy = null;
let gameLevel = 1;
let platforms = [];
let keys = {};
let lastJumpTime = 0;
let shootCooldown = 0;

// Constantes
const GRAVITY = 0.5;
const JUMP_FORCE = -12;
const MOVE_SPEED = 5;
const GROUND_Y = 550;

// Inicializar plataformas
function initPlatforms() {
    platforms = [
        { x: 0, y: 570, width: 1200, height: 30 }, // Chão
        { x: 250, y: 450, width: 150, height: 20 },
        { x: 450, y: 350, width: 150, height: 20 },
        { x: 650, y: 300, width: 150, height: 20 },
        { x: 850, y: 350, width: 150, height: 20 },
        { x: 100, y: 250, width: 120, height: 20 }
    ];
}

initPlatforms();

// Eventos do Socket
socket.on('init', (data) => {
    player = data.player;
    players = data.players;
    enemies = data.enemies;
    coins = data.coins;
    powerUps = data.powerUps || [];
    bossEnemy = data.bossEnemy;
    gameLevel = data.gameLevel || 1;
    updateUI();
});

socket.on('newPlayer', (newPlayer) => {
    players[newPlayer.id] = newPlayer;
});

socket.on('playerMoved', (data) => {
    if (players[data.id]) {
        players[data.id].x = data.x;
        players[data.id].y = data.y;
    }
});

socket.on('playerDisconnected', (playerId) => {
    delete players[playerId];
});

socket.on('gameState', (data) => {
    enemies = data.enemies;
    coins = data.coins;
    powerUps = data.powerUps || [];
    particles = data.particles || [];
    
    // Detectar quando o boss aparece
    if (data.bossEnemy && !bossEnemy) {
        showNotification('⚠️ BOSS APARECEU! ⚠️', '#FF00FF');
        console.log('BOSS spawnou!', data.bossEnemy);
    }
    
    bossEnemy = data.bossEnemy;
    gameLevel = data.gameLevel || 1;
});

socket.on('coinCollected', (data) => {
    if (data.playerId === player.id) {
        player.score = data.score;
        updateUI();
    }
});

socket.on('powerUpCollected', (data) => {
    if (data.playerId === player.id) {
        // Aplicar o power-up ao jogador local
        player.powerUp = data.type;
        player.powerUpEnd = Date.now() + (data.duration || 5000);
        
        if (data.type === 'double_jump') {
            player.canDoubleJump = true;
        } else if (data.type === 'invincible') {
            player.isInvincible = true;
        } else if (data.type === 'shooter') {
            player.canShoot = true;
        }
        
        showNotification(`Power-up: ${data.type.toUpperCase()}!`, '#FFD700');
        console.log('Power-up ativado:', data.type, 'Duração:', data.duration);
    }
});

socket.on('enemyDefeated', (data) => {
    if (data.playerId === player.id) {
        player.score = data.score;
        updateUI();
        showNotification('+50 pontos!', '#00FF00');
    }
});

socket.on('bossDefeated', (data) => {
    if (data.playerId === player.id) {
        player.score = data.score;
        updateUI();
        showNotification(`BOSS DERROTADO! NÍVEL ${data.newLevel}!`, '#FF00FF');
    }
});

socket.on('playerDied', (data) => {
    if (data.playerId === player.id) {
        player.lives = data.lives;
        if (data.score !== undefined) {
            player.score = data.score;
        }
        player.x = 100;
        player.y = 300;
        player.velocityY = 0;
        player.isInvincible = true;
        player.powerUpEnd = Date.now() + 2000;
        updateUI();
        showNotification('Você morreu! -1 vida', '#FF0000');
        console.log('Jogador morreu. Vidas:', player.lives, 'Score:', player.score);
    }
});

socket.on('allCoinsCollected', (data) => {
    if (data.playerId === player.id) {
        showNotification('TODAS AS MOEDAS COLETADAS! +100 bônus!', '#FFD700');
    }
});

socket.on('gameOver', (data) => {
    if (data.playerId === player.id) {
        if (data.score !== undefined) {
            player.score = data.score;
            updateUI();
        }
        
        // Mostrar tela de Game Over
        if (data.disconnect) {
            showGameOverScreen(data.finalScore || player.score);
        } else {
            showNotification('GAME OVER! Perdeu metade dos pontos!', '#FF0000');
        }
        console.log('Game Over! Novo score:', player.score);
    }
});

socket.on('playerGameOver', (data) => {
    console.log('Jogador teve Game Over:', data.playerId);
});

socket.on('bossSpawned', (data) => {
    showNotification(`⚠️ BOSS NÍVEL ${data.level}! ⚠️`, '#FF00FF');
    console.log('Boss spawnou no nível:', data.level);
});

socket.on('levelUp', (data) => {
    gameLevel = data.newLevel;
    showNotification(`🎊 NÍVEL ${data.newLevel}! 🎊`, '#00FFFF');
    updateUI();
    console.log('Subiu para o nível:', data.newLevel);
});

// Input do teclado
window.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    
    // Atirar com X
    if (e.key === 'x' || e.key === 'X') {
        if (player && player.canShoot && shootCooldown <= 0) {
            shoot();
            shootCooldown = 30;
        }
    }
    
    // Spawnar boss com B (debug)
    if (e.key === 'b' || e.key === 'B') {
        socket.emit('spawnBossNow');
        console.log('Comando de spawn de boss enviado');
    }
    
    if (e.key === ' ' || e.key === 'ArrowUp') {
        e.preventDefault();
    }
});

window.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

// Função de atirar
function shoot() {
    if (!player) return;
    
    const direction = keys['ArrowLeft'] ? -1 : 1;
    projectiles.push({
        x: player.x + player.width / 2,
        y: player.y + player.height / 2,
        vx: direction * 10,
        vy: 0,
        size: 8,
        color: player.color
    });
}

// Atualizar projéteis
function updateProjectiles() {
    projectiles = projectiles.filter(p => p.x > 0 && p.x < canvas.width);
    
    projectiles.forEach((proj, index) => {
        proj.x += proj.vx;
        
        // Verificar colisão com inimigos
        enemies.forEach(enemy => {
            const dx = proj.x - (enemy.x + enemy.width/2);
            const dy = proj.y - (enemy.y + enemy.height/2);
            const dist = Math.sqrt(dx*dx + dy*dy);
            
            if (dist < 30) {
                socket.emit('attackEnemy', { enemyId: enemy.id });
                projectiles.splice(index, 1);
            }
        });
        
        // Verificar colisão com boss
        if (bossEnemy) {
            const dx = proj.x - (bossEnemy.x + bossEnemy.width/2);
            const dy = proj.y - (bossEnemy.y + bossEnemy.height/2);
            const dist = Math.sqrt(dx*dx + dy*dy);
            
            if (dist < 50) {
                socket.emit('attackEnemy', { enemyId: 'boss' });
                projectiles.splice(index, 1);
            }
        }
    });
    
    if (shootCooldown > 0) shootCooldown--;
}

// Atualizar UI
function updateUI() {
    if (!player) return;
    document.getElementById('score').textContent = `Pontuação: ${player.score} | Vidas: ${player.lives} | Nível: ${gameLevel}`;
}

// Mostrar notificações
let notifications = [];
function showNotification(text, color) {
    notifications.push({
        text: text,
        color: color,
        alpha: 1,
        y: 50
    });
    
    setTimeout(() => notifications.shift(), 3000);
}

// Mostrar tela de Game Over
function showGameOverScreen(finalScore) {
    const gameOverScreen = document.getElementById('gameOverScreen');
    const finalScoreEl = document.getElementById('finalScore');
    const countdownEl = document.getElementById('countdown');
    
    finalScoreEl.textContent = finalScore;
    gameOverScreen.classList.add('show');
    
    let countdown = 5;
    const countdownInterval = setInterval(() => {
        countdown--;
        countdownEl.textContent = countdown;
        
        if (countdown <= 0) {
            clearInterval(countdownInterval);
            // Fechar a janela/aba
            window.close();
            
            // Se não conseguir fechar (por restrições do navegador), recarrega
            setTimeout(() => {
                if (!window.closed) {
                    window.location.reload();
                }
            }, 500);
        }
    }, 1000);
}

// Física do jogador
function updatePlayer() {
    if (!player) return;
    
    // Verificar expiração de power-ups
    if (player.powerUpEnd && Date.now() > player.powerUpEnd) {
        player.powerUp = null;
        player.canDoubleJump = false;
        player.isInvincible = false;
        player.canShoot = false;
    }
    
    // Velocidade de movimento (com power-up)
    const moveSpeed = player.powerUp === 'speed' ? MOVE_SPEED * 1.8 : MOVE_SPEED;
    
    // Movimento horizontal
    if (keys['ArrowLeft']) {
        player.velocityX = -moveSpeed;
    } else if (keys['ArrowRight']) {
        player.velocityX = moveSpeed;
    } else {
        player.velocityX = 0;
    }
    
    // Aplicar gravidade
    player.velocityY += GRAVITY;
    
    // Força de pulo (com power-up)
    const jumpForce = player.powerUp === 'jump' ? JUMP_FORCE * 1.3 : JUMP_FORCE;
    
    // Pulo normal
    if ((keys[' '] || keys['ArrowUp']) && isOnPlatform() && Date.now() - lastJumpTime > 200) {
        player.velocityY = jumpForce;
        player.hasDoubleJumped = false;
        lastJumpTime = Date.now();
    }
    // Duplo pulo
    else if ((keys[' '] || keys['ArrowUp']) && player.canDoubleJump && !player.hasDoubleJumped && !isOnPlatform() && Date.now() - lastJumpTime > 200) {
        player.velocityY = jumpForce * 0.8;
        player.hasDoubleJumped = true;
        lastJumpTime = Date.now();
        createLocalParticles(player.x + player.width/2, player.y + player.height, '#00FFFF', 10);
    }
    
    // Atualizar posição
    player.x += player.velocityX;
    player.y += player.velocityY;
    
    // Limites horizontais
    if (player.x < 0) player.x = 0;
    if (player.x > canvas.width - player.width) player.x = canvas.width - player.width;
    
    // Colisão com plataformas
    handlePlatformCollision();
    
    // Verificar colisão com moedas
    checkCoinCollision();
    
    // Verificar colisão com power-ups
    checkPowerUpCollision();
    
    // Verificar colisão com inimigos
    if (!player.isInvincible) {
        checkEnemyCollision();
    }
    
    // Enviar posição para o servidor
    socket.emit('move', {
        x: player.x,
        y: player.y,
        velocityY: player.velocityY,
        velocityX: player.velocityX
    });
}

// Verificar se está em uma plataforma
function isOnPlatform() {
    for (let platform of platforms) {
        if (player.x + player.width > platform.x &&
            player.x < platform.x + platform.width &&
            player.y + player.height >= platform.y &&
            player.y + player.height <= platform.y + 10) {
            return true;
        }
    }
    return false;
}

// Colisão com plataformas
function handlePlatformCollision() {
    for (let platform of platforms) {
        if (player.x + player.width > platform.x &&
            player.x < platform.x + platform.width &&
            player.y + player.height > platform.y &&
            player.y < platform.y + platform.height) {
            
            // Colisão por cima
            if (player.velocityY > 0) {
                player.y = platform.y - player.height;
                player.velocityY = 0;
            }
            // Colisão por baixo
            else if (player.velocityY < 0) {
                player.y = platform.y + platform.height;
                player.velocityY = 0;
            }
        }
    }
}

// Verificar colisão com moedas
function checkCoinCollision() {
    coins.forEach(coin => {
        const dx = (player.x + player.width / 2) - (coin.x + 15);
        const dy = (player.y + player.height / 2) - (coin.y + 15);
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < player.width / 2 + 15) {
            socket.emit('collectCoin', coin.id);
        }
    });
}

// Verificar colisão com power-ups
function checkPowerUpCollision() {
    powerUps.forEach(powerUp => {
        const dx = (player.x + player.width / 2) - (powerUp.x + 15);
        const dy = (player.y + player.height / 2) - (powerUp.y + 15);
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < player.width / 2 + 20) {
            console.log('Coletando power-up:', powerUp.id, powerUp.type);
            socket.emit('collectPowerUp', powerUp.id);
            createLocalParticles(powerUp.x + 15, powerUp.y + 15, '#FFD700', 15);
        }
    });
}

// Criar partículas locais
let localParticles = [];
function createLocalParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
        localParticles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.5) * 6,
            color: color,
            life: 1,
            size: Math.random() * 4 + 2
        });
    }
}

function updateLocalParticles() {
    localParticles = localParticles.filter(p => p.life > 0);
    localParticles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.2;
        p.life -= 0.02;
    });
}

// Verificar colisão com inimigos
let lastDeathTime = 0;
function checkEnemyCollision() {
    // Evitar múltiplas mortes em sequência rápida
    if (Date.now() - lastDeathTime < 2000) return;
    
    enemies.forEach(enemy => {
        if (player.x < enemy.x + enemy.width &&
            player.x + player.width > enemy.x &&
            player.y < enemy.y + enemy.height &&
            player.y + player.height > enemy.y) {
            
            console.log('Colisão com inimigo! Invencível:', player.isInvincible);
            lastDeathTime = Date.now();
            socket.emit('playerDied');
            createLocalParticles(player.x + player.width/2, player.y + player.height/2, '#FF0000', 30);
        }
    });
    
    // Colisão com boss
    if (bossEnemy) {
        if (player.x < bossEnemy.x + bossEnemy.width &&
            player.x + player.width > bossEnemy.x &&
            player.y < bossEnemy.y + bossEnemy.height &&
            player.y + player.height > bossEnemy.y) {
            
            console.log('Colisão com BOSS! Invencível:', player.isInvincible);
            lastDeathTime = Date.now();
            socket.emit('playerDied');
            createLocalParticles(player.x + player.width/2, player.y + player.height/2, '#FF0000', 30);
        }
    }
}

// Renderização
function drawPlatforms() {
    ctx.fillStyle = '#228B22';
    ctx.strokeStyle = '#006400';
    ctx.lineWidth = 2;
    
    platforms.forEach(platform => {
        ctx.fillRect(platform.x, platform.y, platform.width, platform.height);
        ctx.strokeRect(platform.x, platform.y, platform.width, platform.height);
        
        // Textura de grama
        ctx.fillStyle = '#32CD32';
        for (let i = 0; i < platform.width; i += 10) {
            ctx.fillRect(platform.x + i, platform.y, 5, 3);
        }
        ctx.fillStyle = '#228B22';
    });
}

function drawPlayer(p, isMainPlayer = false) {
    // Sombra
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(p.x + p.width / 2, p.y + p.height + 2, p.width / 2, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Efeito de invencibilidade
    if (isMainPlayer && p.isInvincible) {
        const time = Date.now() / 100;
        if (Math.floor(time) % 2 === 0) {
            ctx.globalAlpha = 0.5;
        }
    }
    
    // Corpo do jogador
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.width, p.height);
    
    // Borda
    ctx.strokeStyle = isMainPlayer ? '#FFD700' : '#000';
    ctx.lineWidth = isMainPlayer ? 3 : 2;
    ctx.strokeRect(p.x, p.y, p.width, p.height);
    
    // Indicador de power-up
    if (isMainPlayer && p.powerUp) {
        const colors = {
            speed: '#00FFFF',
            jump: '#00FF00',
            invincible: '#FFD700',
            double_jump: '#FF00FF',
            shooter: '#FF4444'
        };
        
        ctx.fillStyle = colors[p.powerUp];
        ctx.fillRect(p.x - 2, p.y - 2, p.width + 4, 3);
    }
    
    ctx.globalAlpha = 1;
    
    // Olhos
    ctx.fillStyle = '#fff';
    ctx.fillRect(p.x + 8, p.y + 8, 6, 6);
    ctx.fillRect(p.x + 16, p.y + 8, 6, 6);
    
    ctx.fillStyle = '#000';
    ctx.fillRect(p.x + 10, p.y + 10, 3, 3);
    ctx.fillRect(p.x + 18, p.y + 10, 3, 3);
}

function drawEnemies() {
    enemies.forEach(enemy => {
        // Sombra
        ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.beginPath();
        ctx.ellipse(enemy.x + enemy.width / 2, enemy.y + enemy.height + 2, enemy.width / 2, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Cor baseada no tipo
        let color = '#FF4444';
        if (enemy.type === 'fast') color = '#FF8800';
        if (enemy.type === 'tank') color = '#880000';
        
        // Corpo do inimigo
        ctx.fillStyle = color;
        ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
        
        // Detalhes baseados no tipo
        if (enemy.type === 'tank') {
            ctx.fillStyle = '#660000';
            ctx.fillRect(enemy.x + 5, enemy.y + 5, enemy.width - 10, enemy.height - 10);
        } else {
            ctx.fillStyle = enemy.type === 'fast' ? '#CC6600' : '#CC0000';
            ctx.fillRect(enemy.x + 5, enemy.y + 5, 10, 10);
            ctx.fillRect(enemy.x + enemy.width - 15, enemy.y + 5, 10, 10);
        }
        
        // Olhos malvados
        ctx.fillStyle = '#fff';
        const eyeSize = enemy.type === 'tank' ? 8 : 5;
        ctx.fillRect(enemy.x + 10, enemy.y + 12, eyeSize, 8);
        ctx.fillRect(enemy.x + enemy.width - 10 - eyeSize, enemy.y + 12, eyeSize, 8);
        
        ctx.fillStyle = '#000';
        ctx.fillRect(enemy.x + 12, enemy.y + 15, 2, 4);
        ctx.fillRect(enemy.x + enemy.width - 10 - eyeSize + 2, enemy.y + 15, 2, 4);
    });
}

function drawCoins() {
    coins.forEach(coin => {
        const time = Date.now() / 1000;
        const bounce = Math.sin(time * 3 + coin.id) * 5;
        
        // Brilho
        const gradient = ctx.createRadialGradient(
            coin.x + 15, coin.y + 15 + bounce, 5,
            coin.x + 15, coin.y + 15 + bounce, 20
        );
        gradient.addColorStop(0, 'rgba(255, 215, 0, 0.5)');
        gradient.addColorStop(1, 'rgba(255, 215, 0, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(coin.x + 15, coin.y + 15 + bounce, 20, 0, Math.PI * 2);
        ctx.fill();
        
        // Moeda
        ctx.fillStyle = '#FFD700';
        ctx.beginPath();
        ctx.arc(coin.x + 15, coin.y + 15 + bounce, 12, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = '#FFA500';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // Símbolo
        ctx.fillStyle = '#FFA500';
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', coin.x + 15, coin.y + 15 + bounce);
    });
}

function drawPowerUps() {
    powerUps.forEach(powerUp => {
        const time = Date.now() / 1000;
        const float = Math.sin(time * 2 + powerUp.id) * 8;
        const rotate = time * 2;
        
        ctx.save();
        ctx.translate(powerUp.x + 15, powerUp.y + 15 + float);
        ctx.rotate(rotate);
        
        // Brilho
        const colors = {
            speed: '#00FFFF',
            jump: '#00FF00',
            invincible: '#FFD700',
            double_jump: '#FF00FF',
            shooter: '#FF4444'
        };
        
        const gradient = ctx.createRadialGradient(0, 0, 5, 0, 0, 25);
        gradient.addColorStop(0, colors[powerUp.type] + '80');
        gradient.addColorStop(1, colors[powerUp.type] + '00');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, 25, 0, Math.PI * 2);
        ctx.fill();
        
        // Ícone do power-up
        ctx.fillStyle = colors[powerUp.type];
        ctx.fillRect(-12, -12, 24, 24);
        
        ctx.strokeStyle = '#FFF';
        ctx.lineWidth = 2;
        ctx.strokeRect(-12, -12, 24, 24);
        
        // Símbolo
        ctx.fillStyle = '#FFF';
        ctx.font = 'bold 18px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const symbols = { speed: '⚡', jump: '↑', invincible: '★', double_jump: '⇈', shooter: '➤' };
        ctx.fillText(symbols[powerUp.type], 0, 0);
        
        ctx.restore();
    });
}

function drawBoss() {
    if (!bossEnemy) return;
    
    const boss = bossEnemy;
    
    // Sombra
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(boss.x + boss.width / 2, boss.y + boss.height + 5, boss.width / 2, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Corpo do boss
    const gradient = ctx.createLinearGradient(boss.x, boss.y, boss.x, boss.y + boss.height);
    gradient.addColorStop(0, '#FF0080');
    gradient.addColorStop(1, '#8000FF');
    ctx.fillStyle = gradient;
    ctx.fillRect(boss.x, boss.y, boss.width, boss.height);
    
    // Detalhes
    ctx.fillStyle = '#FF00FF';
    for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
            ctx.fillRect(boss.x + 10 + i * 25, boss.y + 10 + j * 25, 15, 15);
        }
    }
    
    // Olhos brilhantes
    ctx.fillStyle = '#FFFF00';
    ctx.fillRect(boss.x + 15, boss.y + 20, 15, 20);
    ctx.fillRect(boss.x + 50, boss.y + 20, 15, 20);
    
    // Barra de vida
    const healthBarWidth = boss.width;
    const healthPercent = boss.health / boss.maxHealth;
    
    ctx.fillStyle = '#333';
    ctx.fillRect(boss.x, boss.y - 15, healthBarWidth, 8);
    
    ctx.fillStyle = healthPercent > 0.5 ? '#00FF00' : healthPercent > 0.25 ? '#FFFF00' : '#FF0000';
    ctx.fillRect(boss.x, boss.y - 15, healthBarWidth * healthPercent, 8);
    
    ctx.strokeStyle = '#FFF';
    ctx.lineWidth = 2;
    ctx.strokeRect(boss.x, boss.y - 15, healthBarWidth, 8);
}

function drawBackground() {
    // Céu
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#87CEEB');
    gradient.addColorStop(1, '#E0F6FF');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Nuvens
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    drawCloud(100, 80, 60);
    drawCloud(300, 120, 80);
    drawCloud(600, 60, 70);
    drawCloud(900, 100, 90);
}

function drawCloud(x, y, size) {
    ctx.beginPath();
    ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
    ctx.arc(x + size * 0.4, y, size * 0.6, 0, Math.PI * 2);
    ctx.arc(x + size * 0.8, y, size * 0.5, 0, Math.PI * 2);
    ctx.fill();
}

// Loop principal do jogo
function gameLoop() {
    // Limpar canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Desenhar elementos
    drawBackground();
    drawPlatforms();
    drawCoins();
    drawPowerUps();
    drawBoss();
    drawEnemies();
    
    // Desenhar projéteis
    projectiles.forEach(proj => {
        ctx.fillStyle = proj.color;
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, proj.size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = '#FFF';
        ctx.lineWidth = 2;
        ctx.stroke();
    });
    
    // Desenhar partículas do servidor
    particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    });
    
    // Desenhar partículas locais
    localParticles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    });
    
    // Desenhar todos os jogadores
    Object.values(players).forEach(p => {
        if (p.id !== player?.id) {
            drawPlayer(p, false);
        }
    });
    
    // Desenhar jogador principal por último (fica em cima)
    if (player) {
        updatePlayer();
        updateProjectiles();
        updateLocalParticles();
        drawPlayer(player, true);
    }
    
    // Desenhar notificações
    notifications.forEach((notif, index) => {
        notif.alpha -= 0.01;
        notif.y -= 0.5;
        
        ctx.fillStyle = notif.color;
        ctx.globalAlpha = notif.alpha;
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        ctx.strokeText(notif.text, canvas.width / 2, notif.y);
        ctx.fillText(notif.text, canvas.width / 2, notif.y);
        ctx.globalAlpha = 1;
    });
    
    requestAnimationFrame(gameLoop);
}

// Iniciar o jogo
gameLoop();
