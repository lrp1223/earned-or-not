const SUITS = ['C', 'D', 'S', 'H']; // 梅花, 方片, 黑桃, 红桃
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SUIT_MAP = { 'S': '♠', 'H': '♥', 'C': '♣', 'D': '♦' };

// 内部逻辑全部改用英文 key
// 红桃 2、3、4 为 0 分，不计入 SCORE_CARDS
const SCORE_CARDS = {
  'SQ': -100, // 猪
  'DJ': 100,  // 羊
  'HA': -50, 'HK': -40, 'HQ': -30, 'HJ': -20,
  'H10': -10, 'H9': -10, 'H8': -10, 'H7': -10, 'H6': -10, 'H5': -10
};

Page({
  data: {
    suitMap: SUIT_MAP, // 传给 wxml 使用
    gameState: 'ready',
    currentPlayer: 0,
    currentRound: 1,
    tableCards: [],
    playerHand: [],
    aiHands: [[], [], []],
    rawScores: [0, 0, 0, 0],
    displayScores: [0, 0, 0, 0],
    teams: null,
    selectedCard: null,
    leadSuit: null,
    gameResult: null,
    collectedScoreCards: [[], [], [], []],
    pigPlayer: -1,
    sheepPlayer: -1,
    initialPigPlayer: -1,  // 初始猪持有者
    initialSheepPlayer: -1, // 初始羊持有者
    totalScores: [0, 0, 0, 0],
    gameCount: 0
  },

  onLoad() { this.initGame(); },

  initGame() {
    this.setData({
      gameState: 'ready', currentPlayer: 0, currentRound: 1,
      tableCards: [], playerHand: [], aiHands: [[], [], []],
      rawScores: [0, 0, 0, 0], displayScores: [0, 0, 0, 0],
      teams: null, selectedCard: null, leadSuit: null, gameResult: null,
      collectedScoreCards: [[], [], [], []],
      pigPlayer: -1, sheepPlayer: -1,
      initialPigPlayer: -1, initialSheepPlayer: -1,
      totalScores: [0, 0, 0, 0], gameCount: 0
    });
  },

  createDeck() {
    const deck = [];
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        // id 统一格式：SQ, DJ, C10
        deck.push({ suit, rank, id: `${suit}${rank}` });
      }
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  },

  startGame() {
    const deck = this.createDeck();
    const hands = this.dealCards(deck);
    const teams = this.determineTeamsInitial(hands);
    
    // 获取初始猪羊持有者
    let initialPig = -1, initialSheep = -1;
    for (let i = 0; i < 4; i++) {
      if (hands[i].some(c => c.id === 'SQ')) initialPig = i;
      if (hands[i].some(c => c.id === 'DJ')) initialSheep = i;
    }
    
    this.setData({
      gameState: 'playing',
      currentRound: 1,  // 重置轮次
      playerHand: hands[0].sort((a, b) => this.cardSortValue(a) - this.cardSortValue(b)),
      aiHands: [hands[1], hands[2], hands[3]],
      currentPlayer: this.findFirstPlayer(hands),
      teams: teams,
      tableCards: [], rawScores: [0, 0, 0, 0], displayScores: [0, 0, 0, 0],
      collectedScoreCards: [[], [], [], []],
      pigPlayer: -1, sheepPlayer: -1,
      initialPigPlayer: initialPig, initialSheepPlayer: initialSheep,
      gameCount: this.data.gameCount + 1
    });

    if (this.data.currentPlayer !== 0) setTimeout(() => this.aiPlay(), 1000);
  },

  determineTeamsInitial(hands) {
    let pigOwner = -1, sheepOwner = -1;
    for (let i = 0; i < 4; i++) {
      if (hands[i].some(c => c.id === 'SQ')) pigOwner = i;
      if (hands[i].some(c => c.id === 'DJ')) sheepOwner = i;
    }
    const teams = {};
    if (pigOwner === sheepOwner) {
      teams[pigOwner] = (pigOwner + 2) % 4; teams[(pigOwner + 2) % 4] = pigOwner;
      const o1 = (pigOwner + 1) % 4, o2 = (pigOwner + 3) % 4;
      teams[o1] = o2; teams[o2] = o1;
    } else {
      teams[pigOwner] = sheepOwner; teams[sheepOwner] = pigOwner;
      const others = [0,1,2,3].filter(i => i !== pigOwner && i !== sheepOwner);
      teams[others[0]] = others[1]; teams[others[1]] = others[0];
    }
    return teams;
  },

  dealCards(deck) {
    const hands = [[], [], [], []];
    for (let i = 0; i < 52; i++) hands[i % 4].push(deck[i]);
    return hands;
  },

  findFirstPlayer(hands) {
    // 黑桃 J 先出
    for (let i = 0; i < 4; i++) {
      if (hands[i].some(c => c.id === 'SJ')) return i;
    }
    return 0;
  },

  cardSortValue(card) {
    const suitOrder = { 'S': 0, 'C': 1, 'D': 2, 'H': 3 };
    const rankOrder = { 'A': 12, 'K': 11, 'Q': 10, 'J': 9, '10': 8, '9': 7, '8': 6, '7': 5, '6': 4, '5': 3, '4': 2, '3': 1, '2': 0 };
    return suitOrder[card.suit] * 13 + rankOrder[card.rank];
  },

  selectCard(e) {
    if (this.data.currentPlayer !== 0 || this.data.gameState !== 'playing') return;
    const index = e.currentTarget.dataset.index;
    const card = this.data.playerHand[index];
    if (!this.isValidPlay(card, this.data.playerHand)) {
      wx.showToast({ title: '请跟花色', icon: 'none' });
      return;
    }
    this.setData({ selectedCard: index });
  },

  isValidPlay(card, hand) {
    const { tableCards, leadSuit, currentRound } = this.data;
    // 第 1 轮第 1 张强制黑桃 J
    if (currentRound === 1 && tableCards.length === 0) return card.id === 'SJ';
    if (tableCards.length === 0) return true;
    if (card.suit === leadSuit) return true;
    return !hand.some(c => c.suit === leadSuit);
  },

  confirmPlay() {
    if (this.data.selectedCard === null) return;
    const card = this.data.playerHand[this.data.selectedCard];
    this.playCard(0, card);
  },

  playCard(playerIndex, card) {
    const tableCards = [...this.data.tableCards, { player: playerIndex, card }];
    let playerHand = this.data.playerHand;
    let aiHands = this.data.aiHands;
    
    if (playerIndex === 0) {
      playerHand = playerHand.filter((c, i) => i !== this.data.selectedCard);
    } else {
      aiHands[playerIndex - 1] = aiHands[playerIndex - 1].filter(c => c.id !== card.id);
    }
    
    const leadSuit = tableCards.length === 1 ? card.suit : this.data.leadSuit;
    
    let pigPlayer = this.data.pigPlayer;
    let sheepPlayer = this.data.sheepPlayer;
    if (card.id === 'SQ') pigPlayer = playerIndex;
    if (card.id === 'DJ') sheepPlayer = playerIndex;

    this.setData({ tableCards, playerHand, aiHands, leadSuit, selectedCard: null, pigPlayer, sheepPlayer });
    
    if (tableCards.length === 4) {
      setTimeout(() => this.endRound(), 1500);
    } else {
      // 这里的 3, 2, 1 对应下家、对家、上家
      const nextPlayer = playerIndex === 0 ? 3 : playerIndex === 3 ? 2 : playerIndex === 2 ? 1 : 0;
      this.setData({ currentPlayer: nextPlayer });
      if (nextPlayer !== 0) setTimeout(() => this.aiPlay(), 800);
    }
  },

  aiPlay() {
    const playerIndex = this.data.currentPlayer;
    const hand = this.data.aiHands[playerIndex - 1];
    const { tableCards, currentRound } = this.data;
    const validCards = hand.filter(c => this.isValidPlay(c, hand));
    const card = this.chooseAiCard(playerIndex, validCards, tableCards, currentRound);
    this.playCard(playerIndex, card);
  },

  // AI 出牌策略：与后端 GameServiceImpl.chooseAiCard 同口径
  // 首攻：有羊且方块充足时出大牌争收羊；否则最小非分牌；只剩分牌时损失最小的先甩。
  // 跟牌：桌上有羊（且无猪）或吃变压器无负分时尝试赢（出最大）；否则出最小。
  // 垫牌：猪 > 最大分红桃 > 最小杂牌 > 损失最大分牌；变压器不主动垫。
  chooseAiCard(playerIndex, validCards, tableCards, currentRound) {
    const hand = this.data.aiHands[playerIndex - 1];
    // 第一轮首攻必须出黑桃J
    if (currentRound === 1 && tableCards.length === 0) {
      const sj = hand.find(c => c.id === 'SJ');
      if (sj) return sj;
    }

    const tablePig = tableCards.some(tc => tc.card.id === 'SQ');
    const tableSheep = tableCards.some(tc => tc.card.id === 'DJ');
    const tableC10 = tableCards.some(tc => tc.card.id === 'C10');

    // 合并评估：若赢下本轮，将连同桌面牌一起收进
    const myCollected = this.data.collectedScoreCards[playerIndex];
    const wouldCollect = myCollected.concat(tableCards.map(tc => tc.card));
    const wouldHaveNonZero = wouldCollect.some(c => SCORE_CARDS[c.id] !== undefined);

    const rankMin = (a, b) => this.cardRankValue(a.rank) - this.cardRankValue(b.rank);
    const lossAsc = (a, b) => (SCORE_CARDS[a.id] || 0) - (SCORE_CARDS[b.id] || 0); // 损失小的先出
    const notC10 = c => c.id !== 'C10';
    const safeCards = validCards.filter(c => SCORE_CARDS[c.id] === undefined && notC10(c));

    if (tableCards.length === 0) {
      // 首攻：有羊且方块充足时出大牌争收羊
      const sheep = hand.find(c => c.id === 'DJ');
      if (sheep && hand.filter(c => c.suit === 'D').length >= 4) {
        const lead = hand.find(c => c.id === 'DA') || hand.find(c => c.id === 'DK') || sheep;
        if (validCards.some(c => c.id === lead.id)) return lead;
      }
      if (safeCards.length > 0) return safeCards.sort(rankMin)[0];
      return validCards.filter(notC10).sort(lossAsc)[0] || validCards[0];
    }

    if (validCards.some(c => c.suit === this.data.leadSuit)) {
      const follow = validCards.filter(c => c.suit === this.data.leadSuit);
      const wantWin = (tableSheep && !tablePig) || (tableC10 && !wouldHaveNonZero);
      if (wantWin) return follow.sort((a, b) => this.cardRankValue(b.rank) - this.cardRankValue(a.rank))[0];
      return follow.sort(rankMin)[0];
    }

    // 垫牌：猪 > 最大分红桃 > 最小杂牌 > 损失最大分牌（变压器不主动垫）
    const pig = validCards.find(c => c.id === 'SQ');
    if (pig) return pig;
    const scoringHearts = validCards.filter(c => c.suit === 'H' && SCORE_CARDS[c.id] !== undefined);
    if (scoringHearts.length > 0) {
      return scoringHearts.sort((a, b) => this.cardRankValue(b.rank) - this.cardRankValue(a.rank))[0];
    }
    if (safeCards.length > 0) return safeCards.sort(rankMin)[0];
    return validCards.filter(notC10).sort(lossAsc)[0] || validCards[0];
  },

  endRound() {
    const { tableCards, leadSuit, rawScores, collectedScoreCards, currentRound, totalScores } = this.data;
    let winner = tableCards[0].player;
    let maxRank = this.cardRankValue(tableCards[0].card.rank);
    for (let i = 1; i < 4; i++) {
      if (tableCards[i].card.suit === leadSuit) {
        const val = this.cardRankValue(tableCards[i].card.rank);
        if (val > maxRank) { maxRank = val; winner = tableCards[i].player; }
      }
    }
    
    // 找出得分牌 + C10 + 所有红桃（用于全红判断和 C10 判断）
    const roundScoreCards = tableCards.filter(tc => 
      SCORE_CARDS[tc.card.id] || 
      tc.card.id === 'C10' || 
      tc.card.suit === 'H'
    ).map(tc => tc.card);
    const newCollected = [...collectedScoreCards];
    newCollected[winner] = [...newCollected[winner], ...roundScoreCards];
    
    let roundRaw = 0;
    tableCards.forEach(tc => {
      if (SCORE_CARDS[tc.card.id]) roundRaw += SCORE_CARDS[tc.card.id];
    });

    const newRawScores = [...rawScores];
    newRawScores[winner] += roundRaw;
    
    const isOver = currentRound >= 13;
    let finalThisGameScores = [0,0,0,0];
    let optimizedThisGameScores = [0,0,0,0];
    let newTotalScores = [...totalScores];

    if (isOver) {
      const result = this.calculateFinalAverage(newRawScores, newCollected);
      optimizedThisGameScores = result.optimizedScores;  // 收牌分数（含 C10/全红加成）
      finalThisGameScores = result.finalScores;         // 本局分数（与队友平均后）
      for (let i = 0; i < 4; i++) newTotalScores[i] += finalThisGameScores[i];
    }

    // 构建排序后的排行榜（按总分从高到低，处理并列）
    let sortedRank = [];
    if (isOver) {
      const sorted = [0, 1, 2, 3]
        .map(idx => ({ idx, optimized: optimizedThisGameScores[idx], thisGame: finalThisGameScores[idx], total: newTotalScores[idx] }))
        .sort((a, b) => b.total - a.total);
      
      // 计算排名（1224竞赛排名法：同分并列，后续排名跳过）
      for (let index = 0; index < sorted.length; index++) {
        const item = sorted[index];
        let rank = index + 1;
        if (index > 0 && item.total === sorted[index - 1].total) {
          rank = sortedRank[index - 1].rank;
        }
        sortedRank.push({ ...item, rank, isLast: index === 3 });
      }
    }

    this.setData({
      tableCards: [], currentPlayer: winner, leadSuit: null,
      collectedScoreCards: newCollected,
      rawScores: newRawScores,
      displayScores: newRawScores,
      currentRound: currentRound + 1,
      totalScores: newTotalScores,
      gameState: isOver ? 'over' : 'playing',
      gameResult: isOver ? { 
        thisGameScores: finalThisGameScores,
        sortedRank: sortedRank,
        initialPigPlayer: this.data.initialPigPlayer,
        initialSheepPlayer: this.data.initialSheepPlayer
      } : null
    });
    
    if (!isOver && winner !== 0) setTimeout(() => this.aiPlay(), 800);
  },

  // 结算规则基准与后端 GameServiceImpl.settlePlayerScore 同口径（见 AGENTS.md「拱猪规则基准」）
  settlePlayerScore(raw, myCollected) {
    const hasPig = myCollected.some(c => c.id === 'SQ');
    const hasSheep = myCollected.some(c => c.id === 'DJ');
    const hasC10 = myCollected.some(c => c.id === 'C10');
    const heartCount = myCollected.filter(c => c.suit === 'H').length;
    // 非零分牌：只有 SCORE_CARDS 登记的牌计分，0 分红桃（H2/H3/H4）不算
    const hasNonZeroScore = myCollected.some(c => SCORE_CARDS[c.id] !== undefined);

    let settled;
    if (heartCount === 13 && hasPig && hasSheep) {
      settled = 400; // 大满贯：猪+100、羊+100、红桃+200
    } else {
      settled = raw;
      if (heartCount === 13) settled += 400; // 满红：-200 + 400 = 净 +200
      if (hasC10 && !hasNonZeroScore) settled += 50; // 变压器单独收下
    }
    if (hasC10 && hasNonZeroScore) settled *= 2; // 变压器翻倍
    return settled;
  },

  calculateFinalAverage(rawScores, collected) {
    const teams = this.data.teams;
    const final = [0,0,0,0];
    const processed = new Set();
    const optimizedScores = rawScores.map((score, idx) => this.settlePlayerScore(score, collected[idx]));

    for (let i = 0; i < 4; i++) {
      if (processed.has(i)) continue;
      const mate = teams[i];
      const avg = Math.round((optimizedScores[i] + optimizedScores[mate]) / 2);
      final[i] = final[mate] = avg;
      processed.add(i); processed.add(mate);
    }
    // 返回优化后的分数（收牌）和平均后的分数（本局）
    return { optimizedScores, finalScores: final };
  },

  cardRankValue(rank) {
    const values = { '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14 };
    return values[rank];
  },

  nextGame() { this.startGame(); },
  restart() { this.initGame(); }
});
