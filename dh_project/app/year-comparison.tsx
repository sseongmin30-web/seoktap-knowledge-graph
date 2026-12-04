'use client';

import { useEffect, useRef, useState } from 'react';
import { mountYearGraph } from './year-graph';
import styles from './chat.module.css';
import './year-graph.css';

export function YearComparison() {
  const host = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'error' | 'empty' | 'ready'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    let dispose: (() => void) | undefined;
    async function load() {
      try {
        const res = await fetch('/api/chat', { signal: controller.signal });
        if (!res.ok) throw new Error('graph');
        const { records } = await res.json();
        if (controller.signal.aborted || !host.current) return;
        if (!records.length) { setStatus('empty'); return; }
        dispose = mountYearGraph(host.current, records);
        setStatus('ready');
      } catch {
        if (!controller.signal.aborted) setStatus('error');
      }
    }
    void load();
    return () => { controller.abort(); dispose?.(); };
  }, [attempt]);

  return <section id="comparison" className={styles.section} aria-labelledby="comparison-title">
    <div className={styles.sectionHeading}>
      <h2 id="comparison-title">한눈에 보는 그래프 비교</h2>
      <p>축제 이름을 눌러 일차별 공연과 부스를 펼치거나, 두 해 모두 참여한 단체를 비교해 보세요.</p>
    </div>
    {status === 'loading' && <p role="status">축제 참여 기록을 불러오는 중이에요.</p>}
    {status === 'empty' && <p>표시할 축제 참여 기록이 없어요.</p>}
    {status === 'error' && <p role="alert">축제 참여 기록을 불러오지 못했어요. <button onClick={() => {
      setStatus('loading'); setAttempt(value => value + 1);
    }}>다시 시도</button></p>}
    <div ref={host} id="seoktap-year-comparison" />
  </section>;
}
