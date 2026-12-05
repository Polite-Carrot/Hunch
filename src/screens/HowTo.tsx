import { useRef, useState } from 'preact/hooks';
import { Header } from '../components/Header.tsx';
import { ArrowRight, Close } from '../components/Icons.tsx';

const CARDS = [
  {
    n: '01',
    title: 'Pick your answer',
    body: 'Eight questions a day, the same for everyone. Each has four options and one right answer, and they get harder as you go. You have 15 seconds per question: if the clock runs out with nothing picked, you lose 10 chips.',
    demo: (
      <div class="demo-tiles">
        <span>Paris</span>
        <span class="on">Canberra</span>
        <span>Sydney</span>
        <span>Perth</span>
      </div>
    ),
  },
  {
    n: '02',
    title: 'Back yourself',
    body: 'Then stake chips on being right — 10 minimum, up to all in. Harder questions pay better odds. Right: win stake × odds. Wrong: lose the stake. Torn between two? Hedge: split your stake across both.',
    demo: (
      <div class="demo-odds">
        <span>
          <b>Evens</b>40 → +40
        </span>
        <span>
          <b>2/1</b>40 → +80
        </span>
        <span>
          <b>3/1</b>40 → +120
        </span>
      </div>
    ),
  },
  {
    n: '03',
    title: 'Know your limits',
    body: 'You start with 100 chips. Hit zero and you’re bust. A careful player who knows what they don’t know beats a reckless genius.',
    demo: (
      <div class="demo-legend">
        <span>🟢 right</span>
        <span>🔥 right, big bet</span>
        <span>🟡 played it safe</span>
        <span>🔴 wrong</span>
        <span>💀 wrong, big bet</span>
      </div>
    ),
  },
];

export function HowTo({ onClose, cta }: { onClose(): void; cta: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const go = (n: number) => track.current?.children[n]?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
  const onScroll = () => {
    const el = track.current;
    if (el) setI(Math.round(el.scrollLeft / el.clientWidth));
  };
  const last = i === CARDS.length - 1;
  return (
    <div class="screen howto">
      <Header
        left={<span class="bar-title">How to play</span>}
        right={
          <button class="icon-btn" aria-label="Close" onClick={onClose}>
            <Close />
          </button>
        }
      />
      <div class="cards" ref={track} onScroll={onScroll}>
        {CARDS.map((c) => (
          <article class="how-card" key={c.n}>
            <span class="how-n">{c.n}</span>
            <h2>{c.title}</h2>
            <p>{c.body}</p>
            {c.demo}
          </article>
        ))}
      </div>
      <footer class="how-foot">
        <div class="dots" role="tablist">
          {CARDS.map((c, n) => (
            <button key={c.n} class={'dot' + (n === i ? ' on' : '')} aria-label={`Card ${n + 1}`} aria-selected={n === i} role="tab" onClick={() => go(n)} />
          ))}
        </div>
        <button class="btn btn-primary" onClick={() => (last ? onClose() : go(i + 1))}>
          {last ? cta : 'Next'} <ArrowRight />
        </button>
      </footer>
    </div>
  );
}
