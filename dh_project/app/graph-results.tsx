'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import styles from './chat.module.css';

export type Evidence = {
  id: string;
  name: string;
  category: string;
  participation: string;
  festival: string;
  year: number;
  day: string;
};

export type Result = {
  answer: string;
  evidence: Evidence[];
  cypher?: string;
  params?: object;
  relationship?: string;
  label?: string;
  title?: string;
  genreShares?: {
    year: number;
    total: number;
    shares: { category: string; count: number; percent: string }[];
  }[];
};

const kinds = { festival: '축제', day: '일자', participant: '참여 주체' };
type NodeKind = keyof typeof kinds;
type GraphNode = { id: string; kind: NodeKind; name: string; x: number; y: number };

const dayLabel = (day: string) => day.replace(/ day(\d+)$/, '년 $1일차');
const nodeIds = (row: Evidence) => [`festival:${row.year}`, `day:${row.day}`, `participant:${row.id}`];

function layoutNetwork(rows: Evidence[]) {
  const festivals = new Map<number, { name: string; dates: Map<string, Evidence[]> }>();
  const placed = new Set<string>();
  for (const row of rows) {
    if (!festivals.has(row.year)) festivals.set(row.year, { name: row.festival, dates: new Map() });
    const dates = festivals.get(row.year)!.dates;
    if (!dates.has(row.day)) dates.set(row.day, []);
    if (!placed.has(row.id)) {
      dates.get(row.day)!.push(row);
      placed.add(row.id);
    }
  }

  const nodes = new Map<string, GraphNode>();
  const addNode = (id: string, kind: NodeKind, name: string, x: number, y: number) =>
    nodes.set(id, { id, kind, name, x, y });
  let width = 0;
  let top = 0;
  for (const [year, { name, dates }] of festivals) {
    const largest = Math.max(...[...dates.values()].map((members) => members.length));
    const rings = largest <= 8 ? 1 : Math.ceil((largest - 8) / 14) + 1;
    const radiusY = 78 + (rings - 1) * 67;
    const centerY = top + radiusY + 42;
    addNode(`festival:${year}`, 'festival', name, 65, centerY);

    let left = 125;
    for (const [day, members] of dates) {
      const ringCount = members.length <= 8 ? 1 : Math.ceil((members.length - 8) / 14) + 1;
      const halfWidth = members.length ? 175 + (ringCount - 1) * 107 : 72;
      const centerX = left + halfWidth;
      addNode(`day:${day}`, 'day', dayLabel(day), centerX, centerY);
      let cursor = 0;
      for (let ring = 0; cursor < members.length; ring++) {
        const count = Math.min(ring === 0 ? 8 : 14, members.length - cursor);
        for (let index = 0; index < count; index++) {
          const row = members[cursor++];
          const angle = (index / count - .25) * 2 * Math.PI + (ring % 2) * .12;
          addNode(`participant:${row.id}`, 'participant', row.name,
            centerX + Math.cos(angle) * (120 + ring * 107),
            centerY + Math.sin(angle) * (78 + ring * 67));
        }
      }
      left += halfWidth * 2;
    }
    width = Math.max(width, left + 20);
    top += 2 * radiusY + 84;
  }
  return { nodes, width, height: top };
}

function NetworkView({
  layout, edges, activeEdges, highlighted, selected, onSelect,
}: {
  layout: ReturnType<typeof layoutNetwork>;
  edges: Map<string, [string, string]>;
  activeEdges: Set<string>;
  highlighted: Set<string>;
  selected: string;
  onSelect: (id: string) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number }>(null);
  const [available, setAvailable] = useState(0);
  const [zoom, setZoom] = useState<number>();
  const { nodes, width, height } = layout;

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setAvailable(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const fit = Math.min(1, (available || width) / width, 500 / height);
  const scale = zoom ?? Math.max(.68, fit);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    const element = event.currentTarget;
    if (event.pointerType !== 'mouse' || event.button !== 0 || (event.target as Element).closest('button')) return;
    drag.current = { x: event.clientX, y: event.clientY, left: element.scrollLeft, top: element.scrollTop };
    element.setPointerCapture(event.pointerId);
  }

  return (
    <div className={styles.graphCanvas}>
      <div className={styles.zoomControls} role="group" aria-label="그래프 확대 및 축소">
        <button type="button" aria-label="축소" disabled={scale <= .3} onClick={() => setZoom(Math.max(.3, scale / 1.25))}>−</button>
        <button type="button" aria-label="확대" disabled={scale >= 2} onClick={() => setZoom(Math.min(2, scale * 1.25))}>+</button>
        <button type="button" onClick={() => { setZoom(fit); viewport.current?.scrollTo(0, 0); }}>전체 보기</button>
      </div>
      <div ref={viewport} className={styles.graphScroll} tabIndex={0} aria-label="검색 결과 네트워크"
        onPointerDown={startDrag} onLostPointerCapture={() => { drag.current = null; }}
        onPointerMove={(event) => {
          if (drag.current) event.currentTarget.scrollTo(
            drag.current.left + drag.current.x - event.clientX,
            drag.current.top + drag.current.y - event.clientY);
        }}>
        <div className={styles.networkSize} style={{ width: width * scale, height: height * scale }}>
          <div className={styles.network} style={{ width, height, transform: `scale(${scale})` }}>
            <svg className={styles.edges} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
              <defs>
                <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
                </marker>
              </defs>
              {[...edges].map(([key, [from, to]]) => {
                const start = nodes.get(from)!;
                const end = nodes.get(to)!;
                const dx = end.x - start.x;
                const dy = end.y - start.y;
                const inset = Math.min(49 / Math.abs(dx), 17 / Math.abs(dy), .42);
                return <path key={key} data-highlight={activeEdges.has(key)}
                  data-dim={selected !== '' && !activeEdges.has(key)}
                  d={`M${start.x},${start.y} L${end.x - dx * inset},${end.y - dy * inset}`} markerEnd="url(#arrow)" />;
              })}
            </svg>
            {[...nodes.values()].map(({ id, kind, name, x, y }) =>
              <button type="button" key={id} className={styles.node}
                data-node={kind} data-dim={selected !== '' && !highlighted.has(id)}
                style={{ left: x, top: y }} aria-pressed={selected === id} title={name}
                onClick={() => onSelect(selected === id ? '' : id)}>{name}</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function GraphResults({ result }: { result: Result }) {
  const [day, setDay] = useState('');
  const [selected, setSelected] = useState('');

  const days = [...new Set(result.evidence.map((row) => row.day))];
  const rows = day ? result.evidence.filter((row) => row.day === day) : result.evidence;
  const related = rows.filter((row) => nodeIds(row).includes(selected));
  const highlighted = new Set(related.flatMap(nodeIds));
  const layout = layoutNetwork(rows);
  const edges = new Map<string, [string, string]>();
  for (const row of rows) {
    const [festival, date, person] = nodeIds(row);
    edges.set(`${festival}/${date}`, [festival, date]);
    edges.set(`${person}/${date}`, [person, date]);
  }
  const activeEdges = new Set(related.flatMap((row) => {
    const [festival, date, person] = nodeIds(row);
    return [`${festival}/${date}`, `${person}/${date}`];
  }));
  const genreShares = result.genreShares;
  const detail = related[0];
  const selectedName = layout.nodes.get(selected)?.name;

  return (
    <>
      <section className={styles.resultSection} aria-labelledby="table-title">
        <h3 id="table-title">결과 표</h3>
        <div className={styles.tableWrap} tabIndex={0} aria-label={genreShares ? '장르별 출연 비율 표' : '참여 기록 표'}>
          {genreShares ? (
            <table>
              <thead><tr><th scope="col">장르</th>{genreShares.map(({ year, total }) =>
                <th key={year} scope="col">{year}년 · 총 {total}팀</th>)}</tr></thead>
              <tbody>{genreShares[0].shares.map(({ category }, index) => (
                <tr key={category}><th scope="row">{category}</th>{genreShares.map(({ year, shares }) =>
                  <td key={year}>{shares[index].count}팀 · {shares[index].percent}%</td>)}</tr>
              ))}</tbody>
            </table>
          ) : (
            <table><thead><tr><th scope="col">축제</th><th scope="col">일자</th><th scope="col">참여 주체</th><th scope="col">분류</th></tr></thead>
              <tbody>{result.evidence.map((row) => <tr key={`${row.id}/${row.day}`}><td>{row.festival}</td><td>{dayLabel(row.day)}</td><td>{row.name}</td><td>{row.category}</td></tr>)}</tbody>
            </table>
          )}
        </div>
      </section>
      <section className={styles.resultSection} id="graph" aria-labelledby="graph-title">
        <div className={styles.toolbar}>
          <h3 id="graph-title">검색 결과 그래프</h3>
          <label className={styles.filter}>그래프 일자
            <select value={day} onChange={(event) => { setDay(event.target.value); setSelected(''); }}>
              <option value="">전체 일자</option>
              {days.map((value) => <option key={value} value={value}>{dayLabel(value)}</option>)}
            </select>
          </label>
        </div>
        <p className={styles.resultMeta}>{result.title} · 노드 {layout.nodes.size}개 · 관계 {edges.size}개</p>
        <div className={styles.graphFrame}>
          <div className={styles.graphMain}>
            <NetworkView key={day} layout={layout} edges={edges} activeEdges={activeEdges}
              highlighted={highlighted} selected={selected} onSelect={setSelected} />
            <aside className={styles.inspector} aria-label="노드 상세" aria-live="polite">
              <h3>노드 상세</h3>
              {detail ? (
                <>
                  <strong>{selectedName}</strong>
                  <dl>
                    <dt>분류</dt>
                    <dd>{selected.startsWith('participant:') ? `${result.label} · ${detail.category}` : selected.startsWith('day:') ? '일자' : '축제'}</dd>
                    {selected.startsWith('participant:') && <><dt>식별자</dt><dd>{detail.id}</dd></>}
                    <dt>연결된 일자</dt>
                    <dd>{[...new Set(related.map((row) => dayLabel(row.day)))].join(', ')}</dd>
                    {selected.startsWith('participant:') && detail.participation && <><dt>참여 유형</dt><dd>{detail.participation}</dd></>}
                    <dt>참여 기록</dt><dd>{related.length}건</dd>
                  </dl>
                </>
              ) : <p>노드를 선택하면 연결된 경로와 상세 정보를 볼 수 있어요.</p>}
            </aside>
          </div>
          <div className={styles.legend}>
            {Object.entries(kinds).map(([kind, label]) => <span key={kind} data-node={kind}>{kind === 'participant' ? result.label ?? label : label}</span>)}
            <span>HAS_DAY · {result.relationship}</span>
          </div>
        </div>
      </section>
      <details className={styles.rawData}>
        <summary>조회 기록 JSON</summary>
        <pre className={styles.code} tabIndex={0} aria-label="참여 기록 JSON">{JSON.stringify(result.evidence, null, 2)}</pre>
      </details>
    </>
  );
}
