'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import styles from './chat.module.css';
import { YearComparison } from './year-comparison';
import { DataOverview } from './data-overview';
import { examples } from './questions';
import { GraphResults, type Result } from './graph-results';

type SearchResult = { question: string; result?: Result; error?: string };

const historyKey = 'seoktap.search-history.v1';
const maxHistory = 5;

const scope = [
  ['2025 KUdyssey', '1~3일차'],
  ['2026 Kulimax', '1~3일차'],
  ['참여 기록', '연예인·학생 공연, 조직·학생 부스'],
];

export default function Home() {
  const [query, setQuery] = useState('');
  const [current, setCurrent] = useState<SearchResult>();
  const [history, setHistory] = useState<SearchResult[]>([]);
  const [pending, setPending] = useState(false);
  const answerHeading = useRef<HTMLHeadingElement>(null);
  const result = current?.result;

  useEffect(() => {
    if (current) answerHeading.current?.focus();
  }, [current]);

  useEffect(() => {
    try {
      const items: unknown = JSON.parse(localStorage.getItem(historyKey) ?? '[]');
      if (Array.isArray(items)) {
        setHistory(items.filter((item): item is SearchResult => item
          && typeof item.question === 'string'
          && (typeof item.error === 'string' || Array.isArray(item.result?.evidence))).slice(0, maxHistory));
      }
    } catch {
      // Search still works if this browser cannot read local storage.
    }
  }, []);

  async function ask(value: string) {
    const question = value.trim();
    if (!question || pending) return;
    setPending(true);
    setCurrent(undefined);
    let entry: SearchResult;
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      const body = await response.json();
      entry = response.ok ? { question, result: body } : { question, error: body.error };
    } catch {
      entry = { question, error: '연결이 끊겼어요. 잠시 후 다시 시도해 주세요.' };
    } finally {
      setPending(false);
    }
    setCurrent(entry);
    const updated = [entry, ...history.filter((item) => item.question !== question)].slice(0, maxHistory);
    setHistory(updated);
    try {
      localStorage.setItem(historyKey, JSON.stringify(updated));
    } catch {
      // Keep the current session's history even when local storage is unavailable.
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(query);
  }

  return (
    <main className={styles.shell} id="top">
      <header className={styles.header}>
        <div className={styles.wrap}>
          <a className={styles.brand} href="#top"><span aria-hidden="true">石</span> 석탑대동제 <small>지식그래프</small></a>
          <nav aria-label="주 메뉴"><a href="#search">검색</a>{current && <a href="#answer">답변</a>}{Boolean(result?.evidence.length) && <a href="#graph">그래프</a>}</nav>
        </div>
      </header>

      <section className={styles.hero} aria-labelledby="title">
        <div className={styles.wrap}>
          <p className={styles.eyebrow}>고려대학교 디지털인문학응용 · D팀 <span style={{ display: 'inline-block' }}>· 웹 개발 · 심성민</span></p>
          <h1 id="title">석탑대동제 <span>지식그래프</span></h1>
          <p className={styles.intro}>누가 무대에 올랐고, 누가 부스를 운영했을까요? 고려대학교 두 해의 축제 참여 기록을 따라가 보세요.</p>
          <div className={styles.scope} aria-label="데이터 범위">
            <strong>DATA SCOPE <span>데이터 범위</span></strong>
            <dl>{scope.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          </div>
          <DataOverview />
        </div>
      </section>

      <div className={`${styles.wrap} ${styles.sections}`}>
        <YearComparison />
        <section className={styles.section} id="search" aria-labelledby="search-title">
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>Text-to-Cypher</p>
            <h2 id="search-title">그래프로 검색</h2>
            <p>자연어로 질문하거나 추천 질문을 골라 축제 기록을 찾아보세요.</p>
          </div>
          <div className={styles.card}>
            <form className={styles.form} onSubmit={submit}>
              <label htmlFor="question">축제 참여 기록에 대해 물어보세요</label>
              <textarea id="question" rows={2} maxLength={360} placeholder="예: 2026년 전체 연예인 출연팀 중 걸그룹 비중은 얼마야?" value={query} onChange={(event) => setQuery(event.target.value)} />
              <button className={styles.primary} type="submit" disabled={pending || !query.trim()}>그래프로 검색</button>
            </form>
            <div className={styles.examples} aria-label="추천 질문">
              {examples.map(({ question, label }) => <button type="button" key={question} disabled={pending} onClick={() => { setQuery(question); void ask(question); }}>{label}</button>)}
            </div>
            <div className={styles.searchStatus} aria-live="polite">
              {pending ? '질문에 답할 축제 기록을 조회하고 있어요.' : ''}
            </div>
          </div>
        </section>

        {current && (
          <section key={current.question} className={styles.section} id="answer" aria-labelledby="answer-title">
            <div className={styles.sectionHeading}>
              <h2 id="answer-title" className={styles.answerTitle} tabIndex={-1} ref={answerHeading}>답변</h2>
              <p>{current.question}</p>
            </div>
            <div className={`${styles.card} ${styles.answer}`}>
              <p>{current.error ?? result?.answer}</p>
              {Boolean(result?.genreShares?.length) && <small>
                {result?.relationship === 'OPERATED_BOOTH_IN'
                  ? '같은 조직이 한 해에 여러 번 부스를 운영해도 한 번만 집계했어요.'
                  : '같은 팀이 한 해에 여러 날 공연해도 한 번만 집계했어요.'}
              </small>}
            </div>
            {result && result.evidence.length > 0 && <GraphResults result={result} />}
            {result?.cypher && (
              <details className={styles.queryPanel}>
                <summary>
                  <span>실행된 Cypher</span>
                  <code>{result.cypher.trim().split('\n')[0]}</code>
                </summary>
                <pre className={styles.code} tabIndex={0} aria-label="전체 Cypher 및 조회 조건">
                  <code>{result.cypher.trim()}{'\n\n'}{JSON.stringify(result.params, null, 2)}</code>
                </pre>
              </details>
            )}
          </section>
        )}
        <section className={styles.section} aria-labelledby="history-title">
          <div className={styles.sectionHeading}>
            <h2 id="history-title">최근 질문</h2>
            <p>이 브라우저에 최대 5개까지 남아요.</p>
          </div>
          {history.length ? (
            <ol className={styles.historyList}>
              {history.map((entry) => (
                <li key={entry.question}>
                  <button type="button" disabled={pending} onClick={() => {
                    setQuery(entry.question);
                    if (entry === current) answerHeading.current?.focus();
                    else setCurrent(entry);
                  }}>
                    {entry.question}
                  </button>
                </li>
              ))}
            </ol>
          ) : <p className={styles.historyEmpty}>질문을 보내면 여기에 기록돼요.</p>}
        </section>
      </div>

      <footer className={styles.footer}><div className={styles.wrap}>고려대학교 석탑대동제 지식그래프 · 디지털인문학응용 D팀 <span style={{ display: 'inline-block' }}>· 웹 개발 · 심성민</span></div></footer>
    </main>
  );
}
