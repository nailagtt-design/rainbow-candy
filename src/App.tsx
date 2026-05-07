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
const INITIAL_TIME = 180; // More generous base time
const INITIAL_BOOSTER_COUNT = 3;

// Helper to get time based on level - add 30s per level
const getTimeForLevel = (l: number) => 60 + l * 30;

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
  const [showSettings, setShowSettings] = useState(false);
  const [isGameStarted, setIsGameStarted] = useState(false);
  
  const [mathWrongAttempts, setMathWrongAttempts] = useState(0);
  const [mathError, setMathError] = useState(false);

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
    if (timeLeft > 0 && !gameOver && !showMathQuiz && !levelComplete && isGameStarted) {
      const timer = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
      return () => clearInterval(timer);
    } else if (timeLeft === 0 && !gameOver && !levelComplete && isGameStarted) {
      setGameOver(true);
    }
  }, [timeLeft, gameOver, showMathQuiz, levelComplete, isGameStarted]);

  // Target Score per Level - even more accessible
  const targetScore = 100 + level * 50;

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

  // Reshuffle if no moves are possible
  const checkPossibleMoves = useCallback((currentGrid: (Candy | null)[][]) => {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (!currentGrid[r][c]) continue;
        
        // Try swap with right
        if (c < GRID_SIZE - 1) {
          const tempGrid = currentGrid.map(row => [...row]);
          const temp = tempGrid[r][c];
          tempGrid[r][c] = tempGrid[r][c+1];
          tempGrid[r][c+1] = temp;
          if (checkMatches(tempGrid).length > 0) return true;
        }
        
        // Try swap with down
        if (r < GRID_SIZE - 1) {
          const tempGrid = currentGrid.map(row => [...row]);
          const temp = tempGrid[r][c];
          tempGrid[r][c] = tempGrid[r+1][c];
          tempGrid[r+1][c] = temp;
          if (checkMatches(tempGrid).length > 0) return true;
        }
      }
    }
    return false;
  }, [checkMatches]);

  const processGrid = useCallback(async (initialGrid?: (Candy | null)[][]) => {
    setIsProcessing(true);
    let currentGrid = [...(initialGrid || grid).map(row => [...row])];
    let iterations = 0;

    try {
      let hasMatches = true;
      while (hasMatches && iterations < 15) {
        iterations++;
        const matches = checkMatches(currentGrid);
        
        if (matches.length === 0) {
          hasMatches = false;
          break;
        }

        const uniqueMatches = Array.from(new Set(matches.map(m => `${m.r},${m.c}`)))
          .map(s => {
            const [r, c] = (s as string).split(',').map(Number);
            return { r, c };
          });

        setScore(prev => prev + uniqueMatches.length);
        
        // Clear and refill at once for "langsung muncul kembali" feel
        uniqueMatches.forEach(({ r, c }) => { 
          currentGrid[r][c] = createCandy(undefined, level); 
        });
        
        setGrid([...currentGrid]);
        await new Promise(resolve => setTimeout(resolve, 300));
      }

      // Final check for moves
      if (!checkPossibleMoves(currentGrid)) {
        console.log("No more moves! Reshuffling...");
        setGrid(generateInitialGrid(level));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsProcessing(false);
    }
  }, [grid, checkMatches, level, checkPossibleMoves]);

  useEffect(() => {
    if (isGameStarted && !isProcessing) {
      processGrid();
    }
  }, [isGameStarted, processGrid]);

  const executeSwap = async (r1: number, c1: number, r2: number, c2: number) => {
    if (isProcessing) return;
    setIsProcessing(true);
    const currentGrid = [...grid.map(row => [...row])];
    
    // Check if either is frozen
    if (currentGrid[r1][c1]?.isFrozen || currentGrid[r2][c2]?.isFrozen) {
      setIsProcessing(false);
      return;
    }

    const swapGrid = [...currentGrid.map(row => [...row])];
    const temp = swapGrid[r1][c1];
    swapGrid[r1][c1] = swapGrid[r2][c2];
    swapGrid[r2][c2] = temp;
    
    setGrid(swapGrid);

    const matches = checkMatches(swapGrid);
    if (matches.length > 0) {
      await new Promise(resolve => setTimeout(resolve, 300));
      processGrid(swapGrid);
    } else {
      await new Promise(resolve => setTimeout(resolve, 300));
      // Swap back
      setGrid(currentGrid);
      setIsProcessing(false);
    }
  };

  const handleCandyClick = async (r: number, c: number) => {
    if (isProcessing || gameOver || showMathQuiz || !isGameStarted) return;

    // Use Boosters - Only click for boosters
    if (activeTool) {
      if (boosters[activeTool] <= 0) {
        setActiveTool(null);
        return;
      }

      setIsProcessing(true);
      setBoosters(prev => ({ ...prev, [activeTool!]: prev[activeTool!] - 1 }));
      const activeToolType = activeTool;
      setActiveTool(null);

      // Step 1: CLEAR affected area
      let clearingGrid = [...grid.map(row => [...row])];
      const targetCandy = clearingGrid[r][c];
      const affectedCells: {r: number, c: number}[] = [];

      if (activeToolType === 'hammer') {
        // Hammer: clears horizontal row (sebaris saja sejajar)
        for (let j = 0; j < GRID_SIZE; j++) {
          affectedCells.push({ r, c: j });
        }
      } else if (activeToolType === 'bomb') {
        // Bomb radius: 1 (sekelilingnya saja)
        for (let i = r - 1; i <= r + 1; i++) {
          for (let j = c - 1; j <= c + 1; j++) {
            if (i >= 0 && i < GRID_SIZE && j >= 0 && j < GRID_SIZE) {
              affectedCells.push({ r: i, c: j });
            }
          }
        }
      } else if (activeToolType === 'plane') {
        // Plane: same type (sama bentuk dan warnanya)
        if (targetCandy) {
          const targetType = targetCandy.type;
          for (let i = 0; i < GRID_SIZE; i++) {
            for (let j = 0; j < GRID_SIZE; j++) {
              if (clearingGrid[i][j]?.type === targetType) {
                affectedCells.push({ r: i, c: j });
              }
            }
          }
        }
      }

      // Apply clear
      setScore(prev => prev + affectedCells.length);
      affectedCells.forEach(cell => {
        clearingGrid[cell.r][cell.c] = null;
      });
      setGrid(clearingGrid);
      
      // Wait for "menghilang" effect
      await new Promise(resolve => setTimeout(resolve, 350));

      // Step 2: REFILL immediately
      let refillingGrid = [...clearingGrid.map(row => [...row])];
      affectedCells.forEach(cell => {
        refillingGrid[cell.r][cell.c] = createCandy(undefined, level);
      });
      setGrid(refillingGrid);

      // Wait for "muncul" effect
      await new Promise(resolve => setTimeout(resolve, 350));
      
      setIsProcessing(false);
      return;
    }

    // Two-click selection/swap
    if (!selected) {
      if (grid[r][c]?.isFrozen) {
        setSelected({ r, c });
        setTimeout(() => setSelected(null), 500); 
        return;
      }
      setSelected({ r, c });
      return;
    }

    // Cancel selection if clicking the same candy
    if (selected.r === r && selected.c === c) {
      setSelected(null);
      return;
    }

    const isAdjacent = (Math.abs(selected.r - r) === 1 && selected.c === c) || (Math.abs(selected.c - c) === 1 && selected.r === r);
    
    if (!isAdjacent) {
      setSelected({ r, c });
      return;
    }

    const r1 = selected.r;
    const c1 = selected.c;
    setSelected(null);
    executeSwap(r1, c1, r, c);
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
      setBoosters({ 
        plane: INITIAL_BOOSTER_COUNT, 
        hammer: INITIAL_BOOSTER_COUNT, 
        bomb: INITIAL_BOOSTER_COUNT 
      });
      setScore(0);
      setShowMathQuiz(false);
      setLevelComplete(false);
      setUserMathAnswer('');
      setIsProcessing(false);
      setIsGameStarted(false);
      setMathWrongAttempts(0);
      setMathError(false);
    } else {
      // Fail
      const newAttempts = mathWrongAttempts + 1;
      if (newAttempts >= 2) {
        // Demote level if possible
        const prevLevel = Math.max(1, level - 1);
        setLevel(prevLevel);
        setGrid(generateInitialGrid(prevLevel));
        setTimeLeft(getTimeForLevel(prevLevel));
        setBoosters({ 
          plane: INITIAL_BOOSTER_COUNT, 
          hammer: INITIAL_BOOSTER_COUNT, 
          bomb: INITIAL_BOOSTER_COUNT 
        });
        setScore(0);
        setShowMathQuiz(false);
        setLevelComplete(false);
        setUserMathAnswer('');
        setIsProcessing(false);
        setIsGameStarted(false);
        setMathWrongAttempts(0);
        setMathError(false);
      } else {
        setMathWrongAttempts(newAttempts);
        setMathError(true);
        setMathQuestion(generateMathQuestion());
        setUserMathAnswer('');
        setTimeout(() => setMathError(false), 2000);
      }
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
    setIsGameStarted(false);
  };

  return (
    <div 
      className="min-h-screen flex flex-col items-center justify-center p-4 font-sans overflow-hidden select-none touch-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      
      {!isGameStarted && !gameOver && (
        <motion.div 
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-md px-4"
        >
          <div className="bg-white/90 p-8 rounded-[40px] text-center shadow-2xl border-4 border-white max-w-sm w-full">
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ repeat: Infinity, duration: 2 }}
            >
              <Trophy className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
            </motion.div>
            <h1 className="text-4xl font-black text-slate-800 mb-1 leading-tight">LEVEL {level}</h1>
            <p className="text-slate-500 mb-6 font-medium text-lg uppercase tracking-widest">Siap Bermain?</p>
            
            <div className="bg-slate-100 rounded-3xl p-4 mb-8 space-y-2">
              <div className="flex justify-between items-center text-slate-600 font-bold px-2">
                <span>Target Skor:</span>
                <span className="text-indigo-600 text-xl font-black">{targetScore}</span>
              </div>
              <div className="flex justify-between items-center text-slate-600 font-bold px-2">
                <span>Waktu:</span>
                <span className="text-indigo-600 text-xl font-black">{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
              </div>
            </div>

            <button 
              onClick={() => setIsGameStarted(true)}
              className="w-full bg-indigo-600 text-white font-black py-5 px-12 rounded-full text-2xl hover:bg-indigo-500 transition-all hover:scale-105 active:scale-95 shadow-[0_10px_0_rgb(49,46,129)] mb-2"
            >
              MULAI
            </button>
          </div>
        </motion.div>
      )}
      {/* Top HUD */}
      <div className="w-full max-w-xl mb-3 grid grid-cols-3 gap-1 items-center bg-white/10 backdrop-blur-md p-2 rounded-2xl border border-white/20 shadow-xl">
        <div className="flex flex-col items-center">
          <Trophy className="w-4 h-4 text-yellow-400 mb-0.5" />
          <span className="text-[8px] uppercase font-black text-white/50">Score</span>
          <span className="text-sm sm:text-lg font-mono font-bold text-white">{score}</span>
        </div>
        
        <div className="flex flex-col items-center bg-white/5 py-1 px-2 rounded-xl border border-white/10 shadow-inner">
          <Timer className="w-4 h-4 text-cyan-400 mb-0.5" />
          <span className="text-[8px] uppercase font-black text-white/50">Lvl {level}</span>
          <span className={`text-sm sm:text-xl font-mono font-black ${timeLeft < 20 ? 'text-red-500 animate-pulse' : 'text-cyan-400'}`}>
            {Math.floor(timeLeft / 60).toString().padStart(2, '0')}:{(timeLeft % 60).toString().padStart(2, '0')}
          </span>
        </div>

        <div className="flex flex-col items-center">
          <button onClick={() => setShowSettings(true)} className="group">
            <Settings className="w-4 h-4 text-purple-400 mb-0.5 group-hover:rotate-90 transition-transform duration-500" />
          </button>
          <span className="text-[8px] uppercase font-black text-white/50">Target</span>
          <span className="text-sm sm:text-lg font-mono font-bold text-white">{targetScore}</span>
        </div>
      </div>

      {/* Game Board Container */}
      <div 
        className="relative bg-white/5 p-1 rounded-[24px] shadow-2xl border border-white/20 touch-none mb-4"
      >
        <div 
          className="grid gap-0.5 sm:gap-1"
          style={{ 
            gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
            width: 'min(92vw, 85vh, 420px)',
            height: 'min(92vw, 85vh, 420px)',
            touchAction: 'none'
          }}
        >
          {grid.map((row, r) => 
            row.map((candy, c) => (
              <div 
                key={`${r}-${c}`}
                data-cell
                data-row={r}
                data-col={c}
                onClick={() => handleCandyClick(r, c)}
                className={`
                  relative aspect-square rounded-2xl flex items-center justify-center cursor-pointer transition-all duration-300
                  ${selected?.r === r && selected?.c === c ? 'bg-white/20 scale-110 z-10 shadow-[0_0_20px_rgba(255,255,255,0.4)] ring-4 ring-white/50' : 'bg-black/20 hover:bg-white/10'}
                  ${activeTool ? 'cursor-crosshair ring-2 ring-purple-500 ring-dashed' : ''}
                  ${candy?.isFrozen ? 'frozen' : ''}
                `}
              >
                <AnimatePresence mode="popLayout">
                  {candy && (
                      <motion.div
                        key={candy.id}
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ 
                          scale: 1, 
                          opacity: 1,
                          x: selected?.r === r && selected?.c === c && grid[r][c]?.isFrozen ? [0, -4, 4, -4, 4, 0] : 0
                        }}
                        exit={{ scale: 1.5, opacity: 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                        layout
                        className="w-full h-full flex items-center justify-center pointer-events-none"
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
                  className="bg-white text-indigo-700 font-black py-4 px-12 rounded-full text-xl shadow-xl hover:scale-110 transition-transform active:scale-95 animate-bounce"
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
              <div className="bg-white p-6 sm:p-10 rounded-[32px] sm:rounded-[50px] w-full max-w-md text-center shadow-[0_0_100px_rgba(255,255,255,0.2)]">
                <span className="text-indigo-600 font-black text-xs sm:text-sm uppercase tracking-[2px] sm:tracking-[4px] mb-4 block">Math Challenge</span>
                <h2 className="text-3xl sm:text-5xl font-black text-slate-800 mb-6 sm:mb-8 font-mono">{mathQuestion?.question}</h2>
                {mathError && (
                  <motion.p 
                    initial={{ scale: 0.5, opacity: 0 }} 
                    animate={{ scale: 1, opacity: 1 }} 
                    className="text-red-500 font-black mb-4 text-xl"
                  >
                    SALAH! Coba lagi.
                  </motion.p>
                )}
                <input 
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={userMathAnswer}
                  onChange={(e) => setUserMathAnswer(e.target.value)}
                  placeholder="..."
                  className="w-full bg-slate-100 border-2 sm:border-4 border-slate-200 rounded-2xl sm:rounded-3xl p-4 sm:p-6 text-2xl sm:text-4xl font-mono font-black text-center text-black mb-6 sm:mb-8 focus:border-indigo-500 outline-none transition-colors"
                  onKeyDown={(e) => e.key === 'Enter' && checkMathAnswer()}
                  autoFocus
                />
                <button 
                  onClick={checkMathAnswer}
                  className="w-full bg-indigo-600 py-4 sm:py-6 px-4 sm:px-8 rounded-full text-white font-black text-xl sm:text-2xl shadow-xl shadow-indigo-200 hover:bg-indigo-700 active:scale-95 transition-all"
                >
                  SUBMIT
                </button>
              </div>
            </motion.div>
          )}

          {showSettings && (
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-xl px-4"
            >
              <div className="bg-white p-10 rounded-[50px] w-full max-w-sm text-center">
                <h2 className="text-3xl font-black text-slate-800 mb-6">PENGATURAN</h2>
                <div className="space-y-4 mb-8">
                  <p className="text-slate-500 font-medium">Suara: Aktif</p>
                  <p className="text-slate-500 font-medium">Bantuan: Aktif</p>
                  <p className="text-slate-500 font-medium">Tingkat Kesulitan: Normal</p>
                </div>
                <button 
                  onClick={() => setShowSettings(false)}
                  className="w-full bg-slate-800 py-4 rounded-full text-white font-black text-xl hover:bg-slate-700 transition-colors"
                >
                  TUTUP
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Tools / Boosters */}
      <div className="mt-4 sm:mt-8 flex gap-4 sm:gap-6">
        <div className="flex flex-col items-center">
          <button 
            onClick={() => setActiveTool(activeTool === 'hammer' ? null : 'hammer')}
            className={`
              w-12 h-12 sm:w-16 sm:h-16 rounded-2xl sm:rounded-3xl flex items-center justify-center border-2 sm:border-4 transition-all
              ${activeTool === 'hammer' ? 'bg-purple-600 border-white scale-110 sm:scale-125 shadow-2xl' : 'bg-white/10 border-white/20 hover:bg-white/20'}
            `}
          >
            <Hammer className={`w-6 h-6 sm:w-8 sm:h-8 ${activeTool === 'hammer' ? 'text-white' : 'text-purple-400'}`} />
          </button>
          <span className="mt-2 text-[10px] sm:text-xs font-black text-white/50 uppercase tracking-widest">{boosters.hammer}</span>
        </div>

        <div className="flex flex-col items-center">
          <button 
            onClick={() => setActiveTool(activeTool === 'plane' ? null : 'plane')}
            className={`
              w-12 h-12 sm:w-16 sm:h-16 rounded-2xl sm:rounded-3xl flex items-center justify-center border-2 sm:border-4 transition-all
              ${activeTool === 'plane' ? 'bg-cyan-600 border-white scale-110 sm:scale-125 shadow-2xl' : 'bg-white/10 border-white/20 hover:bg-white/20'}
            `}
          >
            <Plane className={`w-6 h-6 sm:w-8 sm:h-8 ${activeTool === 'plane' ? 'text-white' : 'text-cyan-400'}`} />
          </button>
          <span className="mt-2 text-[10px] sm:text-xs font-black text-white/50 uppercase tracking-widest">{boosters.plane}</span>
        </div>

        <div className="flex flex-col items-center">
          <button 
            onClick={() => setActiveTool(activeTool === 'bomb' ? null : 'bomb')}
            className={`
              w-12 h-12 sm:w-16 sm:h-16 rounded-2xl sm:rounded-3xl flex items-center justify-center border-2 sm:border-4 transition-all
              ${activeTool === 'bomb' ? 'bg-red-600 border-white scale-110 sm:scale-125 shadow-2xl' : 'bg-white/10 border-white/20 hover:bg-white/20'}
            `}
          >
            <Bomb className={`w-6 h-6 sm:w-8 sm:h-8 ${activeTool === 'bomb' ? 'text-white' : 'text-red-400'}`} />
          </button>
          <span className="mt-2 text-[10px] sm:text-xs font-black text-white/50 uppercase tracking-widest">{boosters.bomb}</span>
        </div>
      </div>
    </div>
  );
}
