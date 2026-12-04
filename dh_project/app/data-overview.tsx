'use client';

import { useEffect, useState } from 'react';
import styles from './chat.module.css';

type Overview = {
  festivals: number;
  days: number;
  artists: number;
  students: number;
  organizations: number;
  relationships: number;
  artists2025: number;
  artists2026: number;
  studentStages2025: number;
  studentStages2026: number;
  students2025: number;
  students2026: number;
  organizations2025: number;
  organizations2026: number;
};

type Count = [label: string, value: number];

function CountBars({ rows, comparison = false }: { rows: Count[]; comparison?: boolean }) {
  const maximum = Math.max(1, ...rows.map(([, value]) => value));
  return (
    <dl className={`${styles.overviewBars} ${comparison ? styles.overviewComparisonBars : ''}`}>
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd><span aria-hidden="true"><i style={{ width: `${100 * value / maximum}%` }} /></span><strong>{value}</strong></dd>
        </div>
      ))}
    </dl>
  );
}

export function DataOverview() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<Overview | 'loading' | 'error'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/chat?view=overview', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Overview unavailable');
        return response.json() as Promise<Overview>;
      })
      .then(setState)
      .catch(() => {
        if (!controller.signal.aborted) setState('error');
      });
    return () => controller.abort();
  }, [attempt]);

  const data = typeof state === 'object' ? state : null;
  const nodes: Count[] = data ? [
    ['축제', data.festivals], ['일자', data.days], ['연예인', data.artists],
    ['학생 참여 주체', data.students], ['외부 조직', data.organizations],
  ] : [];
  const total = (rows: Count[]) => rows.reduce((sum, [, count]) => sum + count, 0);

  return (
    <details className={styles.overview}>
      <summary>
        <span className={styles.overviewLabel}>
          <strong>데이터 개요</strong>
          <span className={styles.overviewMeta} aria-live="polite">
            {data
              ? `축제 ${data.festivals}개 · 노드 ${total(nodes)}개 · 관계 ${data.relationships}건`
              : state === 'loading' ? '집계 중…' : '집계 확인 필요'}
          </span>
        </span>
        <span className={styles.overviewToggle}>
          <span>자세히 보기</span><span>접기</span><i aria-hidden="true" />
        </span>
      </summary>
      <div className={styles.overviewBody}>
        {data ? (
          <>
            <p>2025·2026년 축제의 전체 수록 기록 기준</p>
            <div className={styles.overviewGrid}>
              <section aria-labelledby="overview-nodes">
                <h2 id="overview-nodes">노드 구성</h2>
                <CountBars rows={nodes} />
              </section>
              <section aria-labelledby="overview-performers">
                <h2 id="overview-performers">두 해의 공연 참여 주체 비교</h2>
                <p>같은 해에 여러 날 공연한 주체는 한 번만 집계했어요.</p>
                <CountBars comparison rows={[
                  ['연예인 · 2025', data.artists2025], ['연예인 · 2026', data.artists2026],
                  ['학생 공연팀 · 2025', data.studentStages2025], ['학생 공연팀 · 2026', data.studentStages2026],
                ]} />
              </section>
            </div>
            <section className={styles.overviewCompare} aria-labelledby="overview-booths">
              <h2 id="overview-booths">두 해의 부스 운영 주체 비교</h2>
              <p>같은 해에 여러 날 운영한 주체는 한 번만 집계했어요.</p>
              <CountBars comparison rows={[
                ['학생 참여 주체 · 2025', data.students2025], ['학생 참여 주체 · 2026', data.students2026],
                ['외부 조직 · 2025', data.organizations2025], ['외부 조직 · 2026', data.organizations2026],
              ]} />
            </section>
          </>
        ) : state === 'error' ? (
          <div className={styles.overviewError}>
            <p>데이터 개요를 불러오지 못했어요.</p>
            <button type="button" className={styles.graphAction} onClick={() => {
              setState('loading');
              setAttempt((previous) => previous + 1);
            }}>다시 시도</button>
          </div>
        ) : <p>축제 기록을 집계하고 있어요.</p>}
      </div>
    </details>
  );
}
