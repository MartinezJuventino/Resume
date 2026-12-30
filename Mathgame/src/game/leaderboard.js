// Persistent Endless Rush Leaderboard separated by Math Difficulty (Easy / Medium / Hard)

const STORAGE_KEY = 'math_squad_3d_leaderboard_v1';
const LAST_NAME_KEY = 'math_squad_3d_last_player_v1';
const MAX_ENTRIES_PER_DIFF = 10;
const DIFFS = ['easy', 'medium', 'hard', 'expert'];

function emptyBoard() {
  return { easy: [], medium: [], hard: [], expert: [] };
}

export function loadLeaderboard() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyBoard();
    const parsed = JSON.parse(raw);
    const board = emptyBoard();
    for (const d of DIFFS) {
      if (Array.isArray(parsed[d])) {
        board[d] = parsed[d];
      }
    }
    return board;
  } catch {
    return emptyBoard();
  }
}

function saveLeaderboard(board) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(board));
  } catch {
    // Ignore storage quota errors
  }
}

export function getLastPlayerName() {
  try {
    return localStorage.getItem(LAST_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function getScoresForDifficulty(difficulty) {
  const diff = DIFFS.includes(difficulty) ? difficulty : 'medium';
  const board = loadLeaderboard();
  return board[diff];
}

export function isNewHighScore(difficulty, score) {
  if (score <= 0) return false;
  const list = getScoresForDifficulty(difficulty);
  return list.length === 0 || score > list[0].score;
}

/**
 * Saves an Endless Rush score under the given difficulty and returns { entry, rank, isTop1, entries }.
 */
export function recordEndlessScore({
  difficulty = 'medium',
  name = '',
  score = 0,
  kills = 0,
  accuracy = 100,
  weaponName = 'Assault Rifle'
}) {
  const diff = DIFFS.includes(difficulty) ? difficulty : 'medium';
  const cleanName = (name || '').trim().slice(0, 16) || 'Player';

  try {
    localStorage.setItem(LAST_NAME_KEY, cleanName);
  } catch {
    // Ignore
  }

  const board = loadLeaderboard();
  const entry = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    score: Math.max(0, Math.round(score)),
    kills: Math.max(0, Math.round(kills)),
    accuracy: Math.max(0, Math.min(100, Math.round(accuracy))),
    weaponName,
    date: new Date().toISOString()
  };

  board[diff].push(entry);
  board[diff].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    return b.kills - a.kills;
  });

  board[diff] = board[diff].slice(0, MAX_ENTRIES_PER_DIFF);
  saveLeaderboard(board);

  const rankIndex = board[diff].findIndex((item) => item.id === entry.id);
  const rank = rankIndex >= 0 ? rankIndex + 1 : null;

  return {
    entry,
    rank,
    isTop1: rank === 1,
    entries: board[diff]
  };
}
