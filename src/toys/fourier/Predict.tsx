import { Chip } from '../../shared/ui/Chip';
import { CLEAR_AT, GUESS_RANGES, isGuessInRange, type GuessRange, type ShapeId } from './math';

/** The word each shape goes by in the prompt: the π keeps its symbol, the others are plain words. */
const SHAPE_NAME: Record<ShapeId, string> = { pi: 'π', star: 'star', heart: 'heart' };
const SHAPES: readonly ShapeId[] = ['pi', 'star', 'heart'];

/** One round of the prediction: the range the visitor chose, and whether the reveal has shown. */
export interface PredictRound {
  readonly guess: GuessRange;
  readonly revealed: boolean;
}

function predictQuestion(shape: ShapeId): string {
  return `How many circles does it take to draw a clear ${SHAPE_NAME[shape]}?`;
}

function guessReply(shape: ShapeId, guess: GuessRange): string {
  const name = SHAPE_NAME[shape];
  return `Your guess: ${guess.label}. The slider is back at 1 circle. Drag it up and watch for the moment the ${name} appears.`;
}

function revealReply(shape: ShapeId, guess: GuessRange): string {
  const verdict = isGuessInRange(guess, CLEAR_AT[shape]) ? 'you were right' : 'not quite this time';
  return `The ${SHAPE_NAME[shape]} became clear at ${CLEAR_AT[shape]} circles. You guessed ${guess.label}, so ${verdict}.`;
}

// The longest range label makes the longest reply; every text a reply can take is kept, unseen,
// in the same grid cell, so the prompt always has room for the longest of them (D-026).
const LONGEST_RANGE = GUESS_RANGES.reduce((a, b) => (b.label.length > a.label.length ? b : a));
const QUESTION_SIZERS = SHAPES.map(predictQuestion);
const REPLY_SIZERS = SHAPES.flatMap((shape) => [
  guessReply(shape, LONGEST_RANGE),
  revealReply(shape, GUESS_RANGES[0]),
  revealReply(shape, LONGEST_RANGE),
]);

/**
 * The predict prompt (D-017): a tag, the question, one chip per range and a reply line that is a
 * live region. The round's state lives in the parent, which also owns the slider.
 *
 * `shape` is the preset on the stage; null means the visitor's own drawing, when the whole prompt
 * is hidden, also from the keyboard and screen readers, but keeps its space (D-025).
 */
export function Predict({
  shape,
  round,
  onGuess,
}: {
  shape: ShapeId | null;
  round: PredictRound | null;
  onGuess: (range: GuessRange) => void;
}) {
  const hidden = shape === null;
  const named = shape ?? 'pi';
  const reply = round
    ? round.revealed
      ? revealReply(named, round.guess)
      : guessReply(named, round.guess)
    : '';
  return (
    <div
      className={hidden ? 'predict predict--hidden' : 'predict'}
      aria-hidden={hidden ? true : undefined}
      inert={hidden}
    >
      <span className="predict-tag">Predict</span>
      <div className="predict-stack">
        <p className="predict-q">{predictQuestion(named)}</p>
        {QUESTION_SIZERS.map((text) => (
          <p key={text} className="predict-q predict-sizer" aria-hidden="true">
            {text}
          </p>
        ))}
      </div>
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
      <div className="predict-stack">
        <p className="predict-reply" role="status" aria-live="polite">
          {reply}
        </p>
        {REPLY_SIZERS.map((text) => (
          <p key={text} className="predict-reply predict-sizer" aria-hidden="true">
            {text}
          </p>
        ))}
      </div>
    </div>
  );
}
