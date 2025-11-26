# 🎮 Jogo de Plataforma 2D com Node.js

Um jogo de plataforma multiplayer em tempo real desenvolvido com Node.js, Express, Socket.IO e Canvas API para computação gráfica.

## 🚀 Características

- **Computação Gráfica**: Renderização 2D usando Canvas API com efeitos visuais avançados
- **Multiplayer**: Vários jogadores podem jogar simultaneamente em tempo real
- **Física**: Sistema de gravidade, pulo e colisão
- **Sistema de Power-ups**: 5 tipos diferentes de power-ups com efeitos únicos
- **Sistema de Combate**: Atire projéteis para derrotar inimigos
- **Sistema de Vidas**: 3 vidas por jogador com invencibilidade temporária
- **Sistema de Níveis**: Dificuldade progressiva com bosses a cada 3 níveis
- **Elementos do Jogo**:
  - Plataformas com diferentes alturas
  - Moedas animadas para coletar
  - 3 tipos de inimigos + Boss
  - Sistema de pontuação com bônus
  - Sistema de partículas e efeitos visuais
  - Notificações em tempo real

## 📋 Pré-requisitos

- Node.js (v14 ou superior)
- npm (gerenciador de pacotes do Node.js)

## 🔧 Instalação

1. Instale as dependências:
```bash
npm install
```

## ▶️ Como Executar

1. Inicie o servidor:
```bash
npm start
```

2. Abra seu navegador e acesse:
```
http://localhost:3000
```

3. Para jogar com vários jogadores, abra várias abas/janelas do navegador!

## 🎮 Controles

- **Seta Esquerda (←)**: Mover para a esquerda
- **Seta Direita (→)**: Mover para a direita
- **Espaço ou Seta para Cima (↑)**: Pular
- **X**: Atirar projéteis (quando tiver o power-up de Atirador)

## 🎯 Objetivo

- Colete o máximo de moedas possível (10 pontos cada)
- Colete todas as moedas para ganhar bônus de 100 pontos
- Pegue power-ups para ganhar habilidades especiais
- Derrote inimigos para ganhar 50 pontos
- Enfrente o BOSS a cada 3 níveis (500 pontos)
- Sobreviva com suas 3 vidas!

## 🎁 Power-ups Disponíveis

- **⚡ Velocidade**: Aumente sua velocidade de movimento
- **↑ Super Pulo**: Pule mais alto
- **⭐ Invencível**: Fique imune a danos por alguns segundos
- **⇈ Duplo Pulo**: Habilidade de pular no ar
- **➤ Atirador**: Atire projéteis para derrotar inimigos (tecla X)

## 👾 Tipos de Inimigos

- **Normal** (vermelho): Inimigo padrão
- **Rápido** (laranja): Move-se mais rápido
- **Tanque** (vermelho escuro): Maior e com mais vida
- **BOSS** (roxo/rosa): Aparece a cada 3 níveis, muito resistente!

## ⚔️ Sistema de Combate

- Colete o power-up "Atirador" para ganhar a habilidade de atirar
- Pressione **X** para disparar projéteis
- Acerte inimigos para derrotá-los e ganhar pontos
- O Boss requer múltiplos acertos para ser derrotado

## 💖 Sistema de Vidas

- Você começa com 3 vidas
- Cada colisão com inimigo remove 1 vida
- Ao perder todas as vidas, você perde metade da pontuação
- Você ganha invencibilidade temporária após morrer

## 🛠️ Tecnologias Utilizadas

- **Node.js**: Runtime JavaScript
- **Express**: Framework web
- **Socket.IO**: Comunicação em tempo real
- **Canvas API**: Renderização gráfica 2D
- **HTML5/CSS3**: Interface do usuário

## 📊 Arquitetura

- **server.js**: Servidor Node.js com lógica do jogo e WebSocket
- **public/game.js**: Lógica do cliente e renderização gráfica
- **public/index.html**: Interface HTML do jogo

## 🎨 Recursos Gráficos

- Sistema de partículas para efeitos
- Gradientes e sombras
- Animações suaves
- Background com nuvens
- Texturas nas plataformas
- Efeitos de brilho nas moedas
