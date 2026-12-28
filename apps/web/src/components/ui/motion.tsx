import { useEffect, useRef, useState, type ReactNode } from 'react';

export function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || !('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={`motion-reveal ${visible ? 'is-visible' : ''} ${className}`}>
      {children}
    </div>
  );
}

export function AnimatedNumber({ value }: { value?: number }) {
  const [display, setDisplay] = useState(value ?? 0);
  const previous = useRef(value ?? 0);
  useEffect(() => {
    if (value === undefined || value === previous.current) return;
    const start = previous.current;
    const started = performance.now();
    const frame = (now: number) => {
      const progress = Math.min((now - started) / 360, 1);
      setDisplay(Math.round(start + (value - start) * (1 - (1 - progress) ** 3)));
      if (progress < 1) requestAnimationFrame(frame);
      else previous.current = value;
    };
    const id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <span aria-live="off">{value === undefined ? '—' : display}</span>;
}
