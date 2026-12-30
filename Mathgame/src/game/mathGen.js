import { WEAPON_TIERS } from './weapons.js';

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generates N unique plausible wrong answers distinct from the correct answer.
 */
function makeDistractors(answer, op, count = 1) {
  const candidates = new Set();

  if (op === '×') {
    const offsets = [-6, -4, -3, -2, -1, 1, 2, 3, 4, 6, 8, -8, 10, -10, 5, -5];
    for (const d of offsets) {
      const v = answer + d;
      if (v > 0 && v !== answer) candidates.add(v);
    }
  } else if (op === '÷') {
    const offsets = [-3, -2, -1, 1, 2, 3, 4, 5, -4];
    for (const d of offsets) {
      const v = answer + d;
      if (v > 0 && v !== answer) candidates.add(v);
    }
  } else {
    const offsets = [-10, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 10, 6, -6];
    for (const d of offsets) {
      const v = answer + d;
      if (v >= 0 && v !== answer) candidates.add(v);
    }
  }

  const arr = Array.from(candidates);
  arr.sort((a, b) => Math.abs(a - answer) - Math.abs(b - answer));
  const pool = arr.slice(0, Math.min(7, arr.length));

  // Shuffle pool and take `count` unique wrong values
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const chosen = pool.slice(0, count);
  while (chosen.length < count) {
    let fallback = answer + chosen.length + 2;
    while (fallback === answer || chosen.includes(fallback)) fallback++;
    chosen.push(fallback);
  }
  return chosen;
}

/**
 * Generates a 2-lane or 3-lane math problem suited to difficulty and stage.
 * @param {'easy'|'medium'|'hard'|'expert'} difficulty
 * @param {number} stage
 * @param {2|3} lanes
 * @param {{ blitz?: boolean, vault?: boolean }} opts
 */
export function generateMathProblem(difficulty = 'medium', stage = 1, lanes = 2, opts = {}) {
  const boost = opts.blitz ? 0 : Math.min(stage - 1, 6);
  let op = '+';
  let expression = '';
  let a, b, c, answer;

  if (opts.blitz) {
    // Fast punchy mental math for Math Blitz events!
    const r = Math.random();
    if (difficulty === 'easy' || r < 0.45) {
      op = '+';
      a = randInt(4, 15);
      b = randInt(3, 12);
      answer = a + b;
      expression = `${a} + ${b} = ?`;
    } else if (r < 0.75) {
      op = '−';
      a = randInt(12, 26);
      b = randInt(3, a - 2);
      answer = a - b;
      expression = `${a} − ${b} = ?`;
    } else {
      op = '×';
      a = randInt(2, 8);
      b = randInt(2, 7);
      answer = a * b;
      expression = `${a} × ${b} = ?`;
    }
  } else if (opts.vault) {
    // Missing-factor / crisp target vault lock equation (always 3 targets!)
    const r = Math.random();
    if (difficulty === 'easy') {
      op = '+';
      a = randInt(4, 14 + boost);
      answer = randInt(3, 12 + boost);
      expression = `${a} + ? = ${a + answer}`;
    } else if (r < 0.55) {
      op = '×';
      a = randInt(3, 9 + Math.floor(boost / 2));
      answer = randInt(3, 9 + Math.floor(boost / 2));
      expression = `${a} × ? = ${a * answer}`;
    } else {
      op = '−';
      answer = randInt(6, 18 + boost * 2);
      b = randInt(5, 16 + boost);
      expression = `? − ${b} = ${answer - b}`;
    }
  } else if (difficulty === 'easy') {
    op = Math.random() < 0.58 ? '+' : '−';
    if (op === '+') {
      a = randInt(2, 10 + boost * 2);
      b = randInt(2, 9 + boost * 2);
      answer = a + b;
    } else {
      a = randInt(7, 18 + boost * 3);
      b = randInt(2, a - 1);
      answer = a - b;
    }
    expression = `${a} ${op} ${b} = ?`;
  } else if (difficulty === 'medium') {
    const r = Math.random();
    if (r < 0.34) {
      op = '+';
      a = randInt(8, 25 + boost * 4);
      b = randInt(5, 22 + boost * 3);
      answer = a + b;
    } else if (r < 0.64) {
      op = '−';
      a = randInt(16, 42 + boost * 5);
      b = randInt(6, a - 3);
      answer = a - b;
    } else {
      op = '×';
      a = randInt(3, 9 + Math.floor(boost / 2));
      b = randInt(2, 9);
      answer = a * b;
    }
    expression = `${a} ${op} ${b} = ?`;
  } else if (difficulty === 'expert') {
    const r = Math.random();
    if (r < 0.42) {
      op = '×';
      a = randInt(3, 18 + boost * 2);
      b = randInt(2, 8);
      c = randInt(2, 7);
      answer = a + b * c;
      expression = `${a} + ${b} × ${c} = ?`;
    } else if (r < 0.72) {
      op = '÷';
      const k = randInt(3, 9);
      answer = randInt(4, 13 + boost);
      expression = `${k}x = ${k * answer},  x = ?`;
    } else {
      op = '−';
      a = randInt(9, 28 + boost * 3);
      answer = randInt(8, 32 + boost * 3);
      expression = `x + ${a} = ${answer + a},  x = ?`;
    }
  } else {
    const r = Math.random();
    if (r < 0.25) {
      op = '+';
      a = randInt(18, 55 + boost * 6);
      b = randInt(14, 48 + boost * 5);
      answer = a + b;
    } else if (r < 0.5) {
      op = '−';
      a = randInt(35, 85 + boost * 6);
      b = randInt(13, a - 7);
      answer = a - b;
    } else if (r < 0.78) {
      op = '×';
      a = randInt(4, 12 + Math.floor(boost / 2));
      b = randInt(3, 12);
      answer = a * b;
    } else {
      op = '÷';
      b = randInt(3, 11);
      answer = randInt(3, 12 + Math.floor(boost / 2));
      a = b * answer;
    }
    expression = `${a} ${op} ${b} = ?`;
  }

  const laneCount = lanes === 3 ? 3 : 2;
  const wrongs = makeDistractors(answer, op, laneCount - 1);

  if (laneCount === 3) {
    const sides = ['left', 'center', 'right'];
    const correctSide = pick(sides);
    const values = {};
    let wIdx = 0;
    for (const s of sides) {
      values[s] = s === correctSide ? answer : wrongs[wIdx++];
    }
    return {
      lanes: 3,
      expression,
      correctAnswer: answer,
      correctSide,
      leftValue: values.left,
      centerValue: values.center,
      rightValue: values.right
    };
  }

  const correctSide = Math.random() < 0.5 ? 'left' : 'right';
  return {
    lanes: 2,
    expression,
    correctAnswer: answer,
    wrongAnswer: wrongs[0],
    correctSide,
    leftValue: correctSide === 'left' ? answer : wrongs[0],
    centerValue: null,
    rightValue: correctSide === 'right' ? answer : wrongs[0]
  };
}

export function generateGateReward(gateIndex, currentWeaponLevel, currentSquadCount) {
  const canUpgradeWeapon = currentWeaponLevel < WEAPON_TIERS.length;

  const offerWeapon =
    canUpgradeWeapon &&
    (gateIndex === 1 || (gateIndex > 1 && gateIndex % 2 === 1 && Math.random() < 0.72));

  if (offerWeapon) {
    const nextWeapon = WEAPON_TIERS[currentWeaponLevel];
    return {
      type: 'weapon',
      nextLevel: nextWeapon.level,
      label: `UPGRADE: ${nextWeapon.shortName}`,
      shortBadge: `🔫 ${nextWeapon.shortName}`,
      popupText: `WEAPON UP! ${nextWeapon.shortName}`
    };
  }

  if (!canUpgradeWeapon && gateIndex % 3 === 2) {
    return {
      type: 'overcharge',
      amount: 0.2,
      label: 'POWER +20%',
      shortBadge: '⚡ POWER +20%',
      popupText: 'OVERCHARGE! +20% DMG'
    };
  }

  if (currentSquadCount >= 3 && currentSquadCount <= 16 && gateIndex >= 2 && Math.random() < 0.28) {
    return {
      type: 'multiply',
      factor: 2,
      label: '×2 TROOPS',
      shortBadge: '👥 ×2 TROOPS',
      popupText: '×2 SQUAD BOOST!'
    };
  }

  const addAmount = pick([3, 4, 5, 6]);
  return {
    type: 'troops',
    amount: addAmount,
    label: `+${addAmount} TROOPS`,
    shortBadge: `👥 +${addAmount} TROOPS`,
    popupText: `+${addAmount} TROOPS!`
  };
}
