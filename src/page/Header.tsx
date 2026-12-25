import { Button } from '../shared/ui/Button';
import { otherTheme, type Theme } from './theme';

export function Header({ theme, onToggleTheme }: { theme: Theme; onToggleTheme: () => void }) {
  return (
    <header className="top">
      <a className="brand" href="/">
        Math Toys
      </a>
      <nav className="toc" aria-label="Toys">
        <a href="#fourier" aria-current="true">
          <i className="toc__square" aria-hidden="true" />
          01 Fourier
        </a>
      </nav>
      <Button variant="ghost" onClick={onToggleTheme}>
        {otherTheme(theme) === 'dark' ? 'Dark' : 'Light'}
      </Button>
    </header>
  );
}
