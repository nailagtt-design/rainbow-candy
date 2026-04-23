/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  RotateCcw, Trophy, Timer, Settings, 
  Plane, Hammer, Bomb, CheckCircle2, XCircle
} from 'lucide-react';

// --- Constants ---
const GRID_SIZE = 8;
const INITIAL_TIME = 120; // Base time for level 1
const INITIAL_BOOSTER_COUNT = 3;

// Helper to get time based on level
const getTimeForLevel = (l: number) => 90 + l * 30;

type CandyType = 'heart' | 'square' | 'circle' | 'star' | 'triangle' | 'orange';
type ToolType = 'plane' | 'hammer' | 'bomb' | null;

interface Candy {
  id: string;
  type: CandyType;
  className: string;
  isFrozen?: boolean;
}

const CANDY_CONFIG: Record<CandyType, { className: string }> = {
  heart: { className: 'candy-red' },
  square: { className: 'candy-blue' },
  circle: { className: 'candy-green' },
  star: { className: 'candy-yellow' },
  triangle: { className: 'candy-purple' },
  orange: { className: 'candy-orange' },
};

const CANDY_TYPES: CandyType[] = ['heart', 'square', 'circle', 'star', 'triangle', 'orange'];

interface MathQuestion {
  question: string;
  answer: number;
}

// --- Helper Functions ---

const createCandy = (type?: CandyType, level: number = 1): Candy => {
  const candyType = type || CANDY_TYPES[Math.floor(Math.random() * CANDY_TYPES.length)];
  // Randomly freeze candies in higher levels
  const isFrozen = level > 5 && Math.random() < 0.05;
  return {
    id: Math.random().toString(36).substring(2, 9),
    type: candyType,
    ...CANDY_CONFIG[candyType],
    isFrozen
  };
};

const generateInitialGrid = (level: number = 1): (Candy | null)[][] => {
  let grid: (Candy | null)[][] = [];
  let hasMatch = true;
  while (hasMatch) {
    grid = Array.from({ length: GRID_SIZE }, () =>
      Array.from({ length: GRID_SIZE }, () => createCandy(undefined, level))
    );
    
    hasMatch = false;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (c < GRID_SIZE - 2 && 
            grid[r][c]?.type === grid[r][c+1]?.type && 
            grid[r][c]?.type === grid[r][c+2]?.type) {
          hasMatch = true;
          break;
        }
        if (r < GRID_SIZE - 2 && 
            grid[r][c]?.type === grid[r+1][c]?.type && 
            grid[r][c]?.type === grid[r+2][c]?.type) {
          hasMatch = true;
          break;
        }
      }
      if (hasMatch) break;
    }
  }
  return grid;
};

const generateMathQuestion = (): MathQuestion => {
  const ops = ['+', '-', '*', '/'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a, b, answer;

  if (op === '+') {
    a = Math.floor(Math.random() * 20) + 1;
    b = Math.floor(Math.random() * 20) + 1;
    answer = a + b;
  } else if (op === '-') {
    a = Math.floor(Math.random() * 20) + 10;
    b = Math.floor(Math.random() * a) + 1;
    answer = a - b;
  } else if (op === '*') {
    a = Math.floor(Math.random() * 10) + 1;
    b = Math.floor(Math.random() * 5) + 1;
    answer = a * b;
  } else {
    // Division: ensure integer result
    b = Math.floor(Math.random() * 5) + 1;
    answer = Math.floor(Math.random() * 10) + 1;
    a = b * answer;
  }

  return { question: `${a} ${op === '*' ? 'x' : op === '/' ? '÷' : op} ${b} = ?`, answer };
};

// --- Components ---

export default function App() {
  // Game State
  const [grid, setGrid] = useState<(Candy | null)[][]>([]);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [timeLeft, setTimeLeft] = useState(INITIAL_TIME);
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  
  // Modals / Flow
  const [gameOver, setGameOver] = useState(false);
  const [showMathQuiz, setShowMathQuiz] = useState(false);
  const [mathQuestion, setMathQuestion] = useState<MathQuestion | null>(null);
  const [userMathAnswer, setUserMathAnswer] = useState('');
  const [levelComplete, setLevelComplete] = useState(false);
  
  // Boosters
  const [boosters, setBoosters] = useState({
    plane: INITIAL_BOOSTER_COUNT,
    hammer: INITIAL_BOOSTER_COUNT,
    bomb: INITIAL_BOOSTER_COUNT
  });
  const [activeTool, setActiveTool] = useState<ToolType>(null);

  // Initialize
  useEffect(() => {
    setGrid(generateInitialGrid(level));
  }, []);

  // Timer
  useEffect(() => {
    if (timeLeft > 0 && !gameOver && !showMathQuiz && !levelComplete) {
      const timer = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
      return () => clearInterval(timer);
    } else if (timeLeft === 0 && !gameOver && !levelComplete) {
      setGameOver(true);
    }
  }, [timeLeft, gameOver, showMathQuiz, levelComplete]);

  // Target Score per Level
  const targetScore = level * 1000;

  useEffect(() => {
    if (score >= targetScore && !levelComplete) {
      setLevelComplete(true);
    }
  }, [score, targetScore, levelComplete]);

  const checkMatches = useCallback((currentGrid: (Candy | null)[][]) => {
    const matches: { r: number; c: number }[] = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      let matchCount = 1;
      for (let c = 0; c < GRID_SIZE; c++) {
        if (c < GRID_SIZE - 1 && currentGrid[r][c]?.type === currentGrid[r][c + 1]?.type && currentGrid[r][c] !== null) {
          matchCount++;
        } else {
          if (matchCount >= 3) {
            for (let i = 0; i < matchCount; i++) matches.push({ r, c: c - i });
          }
          matchCount = 1;
        }
      }
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      let matchCount = 1;
      for (let r = 0; r < GRID_SIZE; r++) {
        if (r < GRID_SIZE - 1 && currentGrid[r][c]?.type === currentGrid[r + 1][c]?.type && currentGrid[r][c] !== null) {
          matchCount++;
        } else {
          if (matchCount >= 3) {
            for (let i = 0; i < matchCount; i++) matches.push({ r: r - i, c });
          }
          matchCount = 1;
        }
      }
    }
    return matches;
  }, []);

  const processGrid = useCallback(async (initialGrid?: (Candy | null)[][]) => {
    let currentGrid = [...(initialGrid || grid).map(row => [...row])];
    let hasChanges = true;

    while (hasChanges) {
      const matches = checkMatches(currentGrid);
      if (matches.length === 0) {
        hasChanges = false;
        break;
      }

      const uniqueMatches = Array.from(new Set(matches.map(m => `${m.r},${m.c}`)))
        .map(s => {
          const [r, c] = (s as string).split(',').map(Number);
          return { r, c };
        });

      setScore(prev => prev + uniqueMatches.length * 10);
      uniqueMatches.forEach(({ r, c }) => { currentGrid[r][c] = null; });
      setGrid([...currentGrid]);
      await new Promise(resolve => setTimeout(resolve, 300));

      // Gravity
      for (let c = 0; c < GRID_SIZE; c++) {
        let emptySpot = GRID_SIZE - 1;
        for (let r = GRID_SIZE - 1; r >= 0; r--) {
          if (currentGrid[r][c] !== null) {
            if (r !== emptySpot) {
              currentGrid[emptySpot][c] = currentGrid[r][c];
              currentGrid[r][c] = null;
            }
            emptySpot--;
          }
        }
      }
      setGrid([...currentGrid]);
      await new Promise(resolve => setTimeout(resolve, 200));

      // Refill
      for (let c = 0; c < GRID_SIZE; c++) {
        for (let r = 0; r < GRID_SIZE; r++) {
          if (currentGrid[r][c] === null) {
            currentGrid[r][c] = createCandy(undefined, level);
          }
        }
      }
      setGrid([...currentGrid]);
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    setIsProcessing(false);
  }, [grid, checkMatches, level]);

  const handleCandyClick = async (r: number, c: number) => {
    if (isProcessing || gameOver || showMathQuiz) return;

    // Use Boosters
    if (activeTool) {
      if (boosters[activeTool] <= 0) {
        setActiveTool(null);
        return;
      }

      setIsProcessing(true);
      const newGrid = [...grid.map(row => [...row])];

      if (activeTool === 'hammer') {
        newGrid[r][c] = null;
      } else if (activeTool === 'bomb') {
        for (let i = r - 1; i <= r + 1; i++) {
          for (let j = c - 1; j <= c + 1; j++) {
            if (i >= 0 && i < GRID_SIZE && j >= 0 && j < GRID_SIZE) {
              newGrid[i][j] = null;
            }
          }
        }
      } else if (activeTool === 'plane') {
        // Plane effect: just pop the target
        newGrid[r][c] = null;
      }

      setBoosters(prev => ({ ...prev, [activeTool!]: prev[activeTool!] - 1 }));
      setActiveTool(null);
      setGrid(newGrid);
      await new Promise(resolve => setTimeout(resolve, 300));
      processGrid(newGrid);
      return;
    }

    // Normal Swap
    if (!selected) {
      setSelected({ r, c });
      return;
    }

    const isAdjacent = (Math.abs(selected.r - r) === 1 && selected.c === c) || (Math.abs(selected.c - c) === 1 && selected.r === r);
    if (!isAdjacent) {
      setSelected({ r, c });
      return;
    }

    // Frozen candies can sparingly be swapped if level is high, but usually blocked
    if (grid[r][c]?.isFrozen || grid[selected.r][selected.c]?.isFrozen) {
      setSelected(null);
      return;
    }

    setIsProcessing(true);
    const newGrid = [...grid.map(row => [...row])];
    const temp = newGrid[r][c];
    newGrid[r][c] = newGrid[selected.r][selected.c];
    newGrid[selected.r][selected.c] = temp;
    
    setGrid(newGrid);
    setSelected(null);

    const matches = checkMatches(newGrid);
    if (matches.length > 0) {
      await new Promise(resolve => setTimeout(resolve, 300));
      processGrid(newGrid);
    } else {
      await new Promise(resolve => setTimeout(resolve, 300));
      setGrid([...grid.map(row => [...row])]);
      setIsProcessing(false);
    }
  };

  const handleLevelComplete = () => {
    setMathQuestion(generateMathQuestion());
    setShowMathQuiz(true);
  };

  const checkMathAnswer = () => {
    if (mathQuestion && parseInt(userMathAnswer) === mathQuestion.answer) {
      // Success - Move to next level
      const nextLevel = level + 1;
      setLevel(nextLevel);
      setGrid(generateInitialGrid(nextLevel));
      setTimeLeft(getTimeForLevel(nextLevel));
      setScore(0);
      setShowMathQuiz(false);
      setLevelComplete(false);
      setUserMathAnswer('');
      setIsProcessing(false);
    } else {
      // Fail - keep trying or give penalty?
      alert('Wrong answer! Try again.');
    }
  };

  const resetGame = () => {
    setGrid(generateInitialGrid(1));
    setScore(0);
    setLevel(1);
    setTimeLeft(getTimeForLevel(1));
    setGameOver(false);
    setLevelComplete(false);
    setShowMathQuiz(false);
    setBoosters({ plane: INITIAL_BOOSTER_COUNT, hammer: INITIAL_BOOSTER_COUNT, bomb: INITIAL_BOOSTER_COUNT });
    setSelected(null);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 font-sans overflow-hidden">
      
      {/* Top HUD */}
      <div className="w-full max-w-xl mb-6 grid grid-cols-3 gap-4 items-center bg-white/10 backdrop-blur-md p-4 rounded-3xl border border-white/20 shadow-2xl">
        <div className="flex flex-col items-center">
          <Trophy className="w-6 h-6 text-yellow-400 mb-1" />
          <span className="text-xs uppercase font-black text-white/60">Score</span>
          <span className="text-xl font-mono font-bold text-white">{score}</span>
        </div>
        
        <div className="flex flex-col items-center bg-white/5 py-2 px-6 rounded-2xl border border-white/10 shadow-inner">
          <Timer className="w-6 h-6 text-cyan-400 mb-1" />
          <span className="text-xs uppercase font-black text-white/60">Level {level}</span>
          <span className={`text-2xl font-mono font-black ${timeLeft < 20 ? 'text-red-500 animate-pulse' : 'text-cyan-400'}`}>
            {Math.floor(timeLeft / 60).toString().padStart(2, '0')}:{(timeLeft % 60).toString().padStart(2, '0')}
          </span>
        </div>

        <div className="flex flex-col items-center">
          <Settings className="w-6 h-6 text-purple-400 mb-1" />
          <span className="text-xs uppercase font-black text-white/60">Target</span>
          <span className="text-xl font-mono font-bold text-white">{targetScore}</span>
        </div>
      </div>

      {/* Game Board Container */}
      <div className="relative bg-white/5 p-4 rounded-[40px] shadow-[0_0_80px_rgba(0,0,0,0.5)] border-4 border-white/20 backdrop-blur-xl group">
        <div 
          className="grid gap-2"
          style={{ 
            gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
            width: 'min(90vw, 500px)',
            height: 'min(90vw, 500px)'
          }}
        >
          {grid.map((row, r) => 
            row.map((candy, c) => (
              <div 
                key={`${r}-${c}`}
                className={`
                  relative aspect-square rounded-2xl flex items-center justify-center cursor-pointer transition-all duration-300
                  ${selected?.r === r && selected?.c === c ? 'bg-white/20 scale-110 z-10 shadow-[0_0_20px_rgba(255,255,255,0.4)] ring-4 ring-white/50' : 'bg-black/20 hover:bg-white/10'}
                  ${activeTool ? 'cursor-crosshair ring-2 ring-purple-500 ring-dashed' : ''}
                  ${candy?.isFrozen ? 'frozen' : ''}
                `}
                onClick={() => handleCandyClick(r, c)}
              >
                <AnimatePresence mode="popLayout">
                  {candy && (
                    <motion.div
                      key={candy.id}
                      initial={{ scale: 0, rotate: -45, opacity: 0 }}
                      animate={{ scale: 1.1, rotate: 0, opacity: 1 }}
                      exit={{ scale: 1.8, opacity: 0, filter: 'brightness(2)' }}
                      transition={{ type: 'spring', stiffness: 400, damping: 15 }}
                      layout
                      className="w-full h-full flex items-center justify-center"
                    >
                      <div className={`candy-shape ${candy.className}`} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))
          )}
        </div>

        {/* Level Complete / Game Over Overlays */}
        <AnimatePresence>
          {levelComplete && !showMathQuiz && (
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md rounded-[36px]"
            >
              <div className="text-center p-8 bg-gradient-to-b from-purple-600 to-indigo-700 rounded-[40px] border-4 border-white/30 shadow-2xl">
                <Trophy className="w-20 h-20 text-yellow-400 mx-auto mb-4 drop-shadow-lg" />
                <h2 className="text-4xl font-black text-white mb-2 uppercase italic tracking-tighter">Level Complete!</h2>
                <p className="text-white/80 mb-8 font-medium">Solve the challenge to proceed</p>
                <button
                  onClick={handleLevelComplete}
                  className="bg-white text-indigo-700 font-black py-4 px-12 rounded-full text-xl shadow-xl hover:scale-110 transition-transform active:scale-95"
                >
                  NEXT
                </button>
              </div>
            </motion.div>
          )}

          {gameOver && (
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xl rounded-[36px]"
            >
              <div className="text-center p-12 max-w-sm">
                <XCircle className="w-24 h-24 text-red-500 mx-auto mb-6" />
                <h2 className="text-5xl font-black text-white mb-4 uppercase italic">Time Up!</h2>
                <div className="bg-white/10 p-6 rounded-3xl mb-8 border border-white/20">
                  <span className="text-xs uppercase font-black text-white/50 block mb-2 tracking-widest text-center">Score</span>
                  <span className="text-6xl font-mono font-black text-white">{score}</span>
                </div>
                <button
                  onClick={resetGame}
                  className="w-full bg-gradient-to-r from-red-500 to-pink-500 py-4 px-8 rounded-full text-white font-black text-xl shadow-lg hover:brightness-110 transition-all flex items-center justify-center gap-3"
                >
                  <RotateCcw className="w-6 h-6" />
                  TRY AGAIN
                </button>
              </div>
            </motion.div>
          )}

          {showMathQuiz && (
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-2xl px-4"
            >
              <div className="bg-white p-10 rounded-[50px] w-full max-w-md text-center shadow-[0_0_100px_rgba(255,255,255,0.2)]">
                <span className="text-indigo-600 font-black text-sm uppercase tracking-[4px] mb-4 block">Math Challenge</span>
                <h2 className="text-5xl font-black text-slate-800 mb-8 font-mono">{mathQuestion?.question}</h2>
                <input 
                  type="number"
                  value={userMathAnswer}
                  onChange={(e) => setUserMathAnswer(e.target.value)}
                  placeholder="Enter answer..."
                  className="w-full bg-slate-100 border-4 border-slate-200 rounded-3xl p-6 text-4xl font-mono font-black text-center mb-8 focus:border-indigo-500 outline-none transition-colors"
                  onKeyDown={(e) => e.key === 'Enter' && checkMathAnswer()}
                  autoFocus
                />
                <button 
                  onClick={checkMathAnswer}
                  className="w-full bg-indigo-600 py-6 px-8 rounded-full text-white font-black text-2xl shadow-xl shadow-indigo-200 hover:bg-indigo-700 active:scale-95 transition-all"
                >
                  SUBMIT
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Tools / Boosters */}
      <div className="mt-8 flex gap-6">
        <div className="flex flex-col items-center">
          <button 
            onClick={() => setActiveTool(activeTool === 'hammer' ? null : 'hammer')}
            className={`
              w-16 h-16 rounded-3xl flex items-center justify-center border-4 transition-all
              ${activeTool === 'hammer' ? 'bg-purple-600 border-white scale-125 shadow-2xl' : 'bg-white/10 border-white/20 hover:bg-white/20'}
            `}
          >
            <Hammer className={`w-8 h-8 ${activeTool === 'hammer' ? 'text-white' : 'text-purple-400'}`} />
          </button>
          <span className="mt-2 text-xs font-black text-white/50 uppercase tracking-widest">{boosters.hammer}</span>
        </div>

        <div className="flex flex-col items-center">
          <button 
            onClick={() => setActiveTool(activeTool === 'plane' ? null : 'plane')}
            className={`
              w-16 h-16 rounded-3xl flex items-center justify-center border-4 transition-all
              ${activeTool === 'plane' ? 'bg-cyan-600 border-white scale-125 shadow-2xl' : 'bg-white/10 border-white/20 hover:bg-white/20'}
            `}
          >
            <Plane className={`w-8 h-8 ${activeTool === 'plane' ? 'text-white' : 'text-cyan-400'}`} />
          </button>
          <span className="mt-2 text-xs font-black text-white/50 uppercase tracking-widest">{boosters.plane}</span>
        </div>

        <div className="flex flex-col items-center">
          <button 
            onClick={() => setActiveTool(activeTool === 'bomb' ? null : 'bomb')}
            className={`
              w-16 h-16 rounded-3xl flex items-center justify-center border-4 transition-all
              ${activeTool === 'bomb' ? 'bg-red-600 border-white scale-125 shadow-2xl' : 'bg-white/10 border-white/20 hover:bg-white/20'}
            `}
          >
            <Bomb className={`w-8 h-8 ${activeTool === 'bomb' ? 'text-white' : 'text-red-400'}`} />
          </button>
          <span className="mt-2 text-xs font-black text-white/50 uppercase tracking-widest">{boosters.bomb}</span>
        </div>
      </div>
    </div>
  );
}
