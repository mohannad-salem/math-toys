import { Chip } from '../../shared/ui/Chip';
import { GUESS_RANGES, clearAt, isGuessInRange, type GuessRange } from './math';

const PREDICT_QUESTION = 'How many circles does it take to draw a clear π?';

/** One round of the prediction: the range the visitor chose, and whether the reveal has shown. */
export interface PredictRound {
  readonly guess: GuessRange;
  readonly revealed: boolean;
}

function guessReply(guess: GuessRange): string {
  return `Your guess: ${guess.label}. The slider is back at 1 circle. Drag it up and watch for the moment the π appears.`;
}

function revealReply(guess: GuessRange): string {
  const verdict = isGuessInRange(guess) ? 'you were right' : 'not quite this time';
  return `The π became clear at ${clearAt} circles. You guessed ${guess.label}, so ${verdict}.`;
}

/**
 * The predict prompt (D-017): a tag, the question, one chip per range and a reply line that is a
 * live region. The round's state lives in the parent, which also owns the slider.
 */
export function Predict({
  round,
  onGuess,
}: {
  round: PredictRound | null;
  onGuess: (range: GuessRange) => void;
}) {
  const reply = round ? (round.revealed ? revealReply(round.guess) : guessReply(round.guess)) : '';
  return (
    <div className="predict">
      <span className="predict-tag">Predict</span>
      <p className="predict-q">{PREDICT_QUESTION}</p>
      <div className="guesses" role="group" aria-label="Your guess">
        {GUESS_RANGES.map((range) => (
          <Chip
            key={range.label}
            pressed={round?.guess.label === range.label}
            onClick={() => onGuess(range)}
          >
            {range.label}
          </Chip>
        ))}
      </div>
      <p className="predict-reply" role="status" aria-live="polite">
        {reply}
      </p>
    </div>
  );
}
