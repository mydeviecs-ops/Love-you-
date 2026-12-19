import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Gamepad2, RotateCcw, Sparkles, Trophy } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import { HasiColors, HasiRadii } from '../theme/theme';

type Cell = 'X' | 'O' | null;

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const MEMORY_EMOJIS = ['🌸', '💖', '☁️', '✨', '🍓', '🦋'];

function checkWinner(board: Cell[]): Cell | 'DRAW' | null {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  return board.every(Boolean) ? 'DRAW' : null;
}

export const GamesScreen: React.FC = () => {
  const { sendChatPrompt, setActiveRoute, isAiReady, openSettings } = useApp();

  // Tic-Tac-Toe state
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [scores, setScores] = useState({ you: 0, hasi: 0 });
  const tttResult = useMemo(() => checkWinner(board), [board]);

  // Memory Match state
  const [cards, setCards] = useState(() => createShuffledDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);

  const handleCellPress = (idx: number) => {
    if (board[idx] || tttResult) return;
    const next = [...board];
    next[idx] = 'X';
    const afterPlayer = checkWinner(next);
    if (afterPlayer === 'X') {
      setBoard(next);
      setScores((s) => ({ ...s, you: s.you + 1 }));
      return;
    }
    if (afterPlayer === 'DRAW') {
      setBoard(next);
      return;
    }

    // Hasi AI move (win/block/center/random)
    const emptyIndices = next
      .map((v, i) => (v === null ? i : -1))
      .filter((i) => i !== -1);
    let move = emptyIndices[0];
    if (next[4] === null) move = 4;
    else {
      for (const candidate of emptyIndices) {
        const test = [...next];
        test[candidate] = 'O';
        if (checkWinner(test) === 'O') {
          move = candidate;
          break;
        }
      }
    }
    if (move !== undefined) {
      next[move] = 'O';
      if (checkWinner(next) === 'O') {
        setScores((s) => ({ ...s, hasi: s.hasi + 1 }));
      }
    }
    setBoard(next);
  };

  const resetTtt = () => setBoard(Array(9).fill(null));

  const handleFlipCard = (idx: number) => {
    if (flipped.includes(idx) || matched.includes(idx) || flipped.length === 2)
      return;
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const [first, second] = nextFlipped;
      if (cards[first] === cards[second]) {
        setMatched((m) => [...m, first, second]);
        setFlipped([]);
      } else {
        setTimeout(() => setFlipped([]), 650);
      }
    }
  };

  const resetMemory = () => {
    setCards(createShuffledDeck());
    setFlipped([]);
    setMatched([]);
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* Tic-Tac-Toe */}
      <GlassCard strong style={styles.card}>
        <View style={styles.headerRow}>
          <Gamepad2 size={20} color={HasiColors.hotPink} />
          <Text style={styles.title}>Tic-Tac-Toe vs Hasi</Text>
          <View style={styles.scorePill}>
            <Trophy size={13} color={HasiColors.hotPink} />
            <Text style={styles.scoreText}>
              You {scores.you} - {scores.hasi} Hasi
            </Text>
          </View>
        </View>

        <View style={styles.tttGrid}>
          {board.map((cell, idx) => (
            <Pressable
              key={idx}
              onPress={() => handleCellPress(idx)}
              style={styles.tttCell}
            >
              <Text
                style={[
                  styles.tttText,
                  cell === 'O' && { color: HasiColors.deepPurple },
                ]}
              >
                {cell || ''}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.rowBetween}>
          <Text style={styles.statusMsg}>
            {tttResult === 'X'
              ? '🎉 You won this round!'
              : tttResult === 'O'
              ? '💖 Hasi won this round!'
              : tttResult === 'DRAW'
              ? '🤝 Friendly draw!'
              : 'Your turn (X)'}
          </Text>
          <PinkButton
            label="Reset"
            variant="soft"
            onPress={resetTtt}
            icon={<RotateCcw size={14} color={HasiColors.deepPurple} />}
          />
        </View>
      </GlassCard>

      {/* Pastel Memory Match */}
      <GlassCard strong style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Pastel Memory Match</Text>
          <Text style={styles.scoreText}>
            {matched.length / 2}/{MEMORY_EMOJIS.length} Pairs
          </Text>
        </View>

        <View style={styles.memGrid}>
          {cards.map((emoji, idx) => {
            const open = flipped.includes(idx) || matched.includes(idx);
            return (
              <Pressable
                key={idx}
                onPress={() => handleFlipCard(idx)}
                style={[styles.memCard, open && styles.memCardOpen]}
              >
                <Text style={styles.memEmoji}>{open ? emoji : '💕'}</Text>
              </Pressable>
            );
          })}
        </View>

        <PinkButton
          label="Shuffle New Deck"
          variant="soft"
          onPress={resetMemory}
        />
      </GlassCard>

      {/* Built-in Pink Reflex Tap Game */}
      <PinkReflexGame />

      {/* Live AI Word & Trivia Challenge */}
      <GlassCard style={styles.card}>
        <Text style={styles.title}>Live Trivia & Riddle with Hasi</Text>
        <Text style={styles.sub}>
          Launch an interactive riddle or trivia round powered by Gemini 3.8 Live.
        </Text>
        <PinkButton
          label="Start Gemini 3.8 Live Trivia"
          onPress={() => {
            if (!isAiReady) {
              openSettings('Personal');
              return;
            }
            setActiveRoute('Chat');
            sendChatPrompt(
              "Let's play a fun 3-question trivia game! Ask me question 1 first and wait for my answer."
            );
          }}
          icon={<Sparkles size={16} color="#FFFFFF" />}
        />
      </GlassCard>
    </ScrollView>
  );
};

const PinkReflexGame: React.FC = () => {
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [activeIdx, setActiveIdx] = useState(() => Math.floor(Math.random() * 6));
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setActiveIdx(Math.floor(Math.random() * 6));
    }, 950);
    return () => clearInterval(t);
  }, [playing]);

  const tapCell = (i: number) => {
    if (!playing) return;
    if (i === activeIdx) {
      setScore((s) => {
        const n = s + 1;
        setBest((b) => Math.max(b, n));
        return n;
      });
      setActiveIdx(Math.floor(Math.random() * 6));
    } else {
      setScore(0);
      setPlaying(false);
    }
  };

  return (
    <GlassCard strong style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Pink Heart Reflex (In-App)</Text>
        <Text style={styles.scoreText}>
          Score: {score} • Best: {best}
        </Text>
      </View>
      <View style={styles.memGrid}>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const hit = playing && i === activeIdx;
          return (
            <Pressable
              key={i}
              onPress={() => tapCell(i)}
              style={[styles.memCard, hit && styles.memCardOpen]}
            >
              <Text style={styles.memEmoji}>{hit ? '💖' : '☁️'}</Text>
            </Pressable>
          );
        })}
      </View>
      <PinkButton
        label={playing ? 'Stop Reflex' : 'Start Reflex Game'}
        variant="soft"
        onPress={() => {
          if (playing) {
            setPlaying(false);
          } else {
            setScore(0);
            setPlaying(true);
          }
        }}
      />
    </GlassCard>
  );
};

function createShuffledDeck(): string[] {
  const deck = [...MEMORY_EMOJIS, ...MEMORY_EMOJIS];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingBottom: 20,
    gap: 12,
  },
  card: {
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    flex: 1,
  },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.8)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: HasiRadii.pill,
  },
  scoreText: {
    fontSize: 12,
    fontWeight: '800',
    color: HasiColors.hotPink,
  },
  tttGrid: {
    alignSelf: 'center',
    width: 222,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tttCell: {
    width: 70,
    height: 70,
    borderRadius: HasiRadii.md,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1.5,
    borderColor: HasiColors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tttText: {
    fontSize: 28,
    fontWeight: '900',
    color: HasiColors.hotPink,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusMsg: {
    fontSize: 13.5,
    fontWeight: '700',
    color: HasiColors.deepPurple,
  },
  memGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  memCard: {
    width: 68,
    height: 68,
    borderRadius: HasiRadii.md,
    backgroundColor: HasiColors.hotPinkLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  memCardOpen: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderColor: HasiColors.hotPink,
  },
  memEmoji: {
    fontSize: 26,
  },
  sub: {
    fontSize: 12.5,
    color: HasiColors.textSecondary,
  },
});
