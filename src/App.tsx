import { Footer } from './page/Footer';
import { FourierSection } from './page/FourierSection';
import { Header } from './page/Header';
import { Intro } from './page/Intro';
import { useTheme } from './page/useTheme';

export function App() {
  const { theme, toggle } = useTheme();
  return (
    <div className="site">
      <Header theme={theme} onToggleTheme={toggle} />
      <main>
        <Intro />
        <FourierSection theme={theme} />
      </main>
      <Footer />
    </div>
  );
}
