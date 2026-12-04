'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import styles from './chat.module.css';

export type Evidence = {
  kind?: ParticipantKind;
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
  interpretation?: string;
  evidence: Evidence[];
  cypher?: string;
  params?: object;
  relationship?: string;
  label?: string;
  title?: string;
  rates?: { label: string; total: number; repeat: number; rate: number | null }[];
  boothDays?: { days: number[]; series: { year: number; counts: number[]; periods: number[] }[]; change: string; insight: string };
  boothBreakdown?: { years: number[]; rows: { group: string; category: string; counts: Record<number, number> }[] };
  returningGroups?: { category: string; names: string[]; singleYear: number }[];
  genreShares?: {
    year: number;
    total: number;
    shares: { category: string; count: number; percent: string }[];
  }[];
};

const festivalCalendar = [
  { year: 2025, name: 'KUdyssey' },
  { year: 2026, name: 'Kulimax' },
];

const kinds = {
  festival: '축제', day: '일자', performance: '공연', booth: '부스',
  artist: '연예인', student: '학생참여주체', organization: '외부 조직', participant: '참여 주체',
};
type NodeKind = keyof typeof kinds;
type ParticipantKind = 'artist' | 'student' | 'organization';
type ExplorerRecord = Evidence & { kind: ParticipantKind; relationship: 'PERFORMED_IN' | 'OPERATED_BOOTH_IN' };
type ExplorerData = { state: 'loading' | 'error' } | { state: 'ready'; records: ExplorerRecord[] };
type GraphNode = { id: string; kind: NodeKind; name: string; x: number; y: number; record?: ExplorerRecord };
type GraphLayout = { nodes: Map<string, GraphNode>; edges: Map<string, [string, string]>; width: number; height: number };

const dayLabel = (day: string) => day.replace(/ day(\d+)$/, '년 $1일차');
const nodeIds = (row: Evidence) => [`festival:${row.year}`, `day:${row.day}`, `participant:${row.id}`];
const resultKind = (label?: string) => ({ 연예인: 'artist', 학생참여주체: 'student', 조직: 'organization' } as const)[label as '연예인' | '학생참여주체' | '조직'] ?? 'participant';

function layoutNetwork(rows: Evidence[], participantKind: NodeKind): GraphLayout {
  const festivals = new Map<number, { name: string; dates: Map<string, Evidence[]> }>();
  const edges = new Map<string, [string, string]>();
  const placed = new Set<string>();
  for (const row of rows) {
    if (!festivals.has(row.year)) festivals.set(row.year, { name: row.festival, dates: new Map() });
    const dates = festivals.get(row.year)!.dates;
    if (!dates.has(row.day)) dates.set(row.day, []);
    const [, date, person] = nodeIds(row);
    edges.set(`${person}/${date}`, [person, date]);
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
    const largest = Math.max(0, ...[...dates.values()].map((members) => members.length));
    const rings = largest <= 8 ? 1 : Math.ceil((largest - 8) / 14) + 1;
    const radiusY = 78 + (rings - 1) * 67;
    const centerY = top + radiusY + 42;
    addNode(`festival:${year}`, 'festival', name, 65, centerY);

    let left = 125;
    for (const [day, members] of dates) {
      const ringCount = members.length <= 8 ? 1 : Math.ceil((members.length - 8) / 14) + 1;
      const halfWidth = members.length ? 175 + (ringCount - 1) * 107 : 72;
      const centerX = left + halfWidth;
      const festivalId = `festival:${year}`;
      const dayId = `day:${day}`;
      addNode(dayId, 'day', dayLabel(day), centerX, centerY);
      edges.set(`${festivalId}/${dayId}`, [festivalId, dayId]);
      let cursor = 0;
      for (let ring = 0; cursor < members.length; ring++) {
        const count = Math.min(ring === 0 ? 8 : 14, members.length - cursor);
        for (let index = 0; index < count; index++) {
          const row = members[cursor++];
          const angle = (index / count - .25) * 2 * Math.PI + (ring % 2) * .12;
          addNode(`participant:${row.id}`, row.kind ?? participantKind, row.name,
            centerX + Math.cos(angle) * (120 + ring * 107),
            centerY + Math.sin(angle) * (78 + ring * 67));
        }
      }
      left += halfWidth * 2;
    }
    width = Math.max(width, left + 20);
    top += 2 * radiusY + 84;
  }
  return { nodes, edges, width, height: top };
}

const activities = [
  { kind: 'performance', relationship: 'PERFORMED_IN', groups: [
    { kind: 'artist', title: '연예인' },
    { kind: 'student', title: '학생 공연팀' },
  ] },
  { kind: 'booth', relationship: 'OPERATED_BOOTH_IN', groups: [
    { kind: 'organization', title: '외부 조직' },
    { kind: 'student', title: '학생 부스 운영 주체' },
  ] },
] as const;

function layoutExplorer(expanded: Set<string>, records: ExplorerRecord[], loading: boolean) {
  const nodes = new Map<string, GraphNode>();
  const edges = new Map<string, [string, string]>();
  const branchIds = new Set<string>();
  const addRoots = () => festivalCalendar.forEach(({ year, name }, index) => {
    const id = `festival:${year}`;
    nodes.set(id, { id, kind: 'festival', name, x: 95 + index * 160, y: 112 });
    branchIds.add(id);
  });
  if (expanded.size === 0) {
    addRoots();
    return { layout: { nodes, edges, width: 350, height: 224 }, branchIds };
  }

  let bottom = 32;
  let maxX = 0;
  function addBranch(id: string, kind: NodeKind, name: string, depth: number, addChildren?: () => void, record?: ExplorerRecord) {
    const top = bottom;
    if (addChildren) {
      branchIds.add(id);
      if (expanded.has(id)) addChildren();
    }
    if (top === bottom) bottom += 48;
    const x = 76 + depth * 162;
    maxX = Math.max(maxX, x);
    nodes.set(id, { id, kind, name, x, y: (top + bottom) / 2, record });
    const separator = id.lastIndexOf('/');
    if (separator !== -1) edges.set(id, [id.slice(0, separator), id]);
  }

  for (const { year, name } of festivalCalendar) {
    const festivalId = `festival:${year}`;
    addBranch(festivalId, 'festival', name, 0, () => {
      for (const day of [1, 2, 3]) {
        const date = `${year} day${day}`;
        const dayId = `${festivalId}/${day}`;
        const dayRows = records.filter((row) => row.day === date);
        // Keep the day expandable while its participation records are on the way.
        addBranch(dayId, 'day', dayLabel(date), 1, loading || dayRows.length ? () => {
          if (loading) return;
          for (const activity of activities) {
            const activityId = `${dayId}/${activity.kind}`;
            const activityRows = dayRows.filter((row) => row.relationship === activity.relationship);
            addBranch(activityId, activity.kind, kinds[activity.kind], 2, activityRows.length ? () => {
              for (const group of activity.groups) {
                const groupId = `${activityId}/${group.kind}`;
                const members = activityRows.filter((row) => row.kind === group.kind);
                addBranch(groupId, group.kind, group.title, 3, members.length ? () => {
                  for (const member of members) {
                    addBranch(`${groupId}/${member.id}`, member.kind, member.name, 4, undefined, member);
                  }
                } : undefined);
              }
            } : undefined);
          }
        } : undefined);
      }
    });
    bottom += 28;
  }

  return { layout: { nodes, edges, width: maxX + 76, height: Math.max(224, bottom) }, branchIds };
}

function NetworkView({
  layout, activeEdges, highlighted, selected, onSelect, branchIds, expanded, onToggleBranch, onReset,
}: {
  layout: GraphLayout;
  activeEdges: Set<string>;
  highlighted: Set<string>;
  selected: string;
  onSelect: (id: string) => void;
  branchIds: Set<string>;
  expanded: Set<string> | null;
  onToggleBranch: (id: string) => void;
  onReset: () => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number }>(null);
  const [available, setAvailable] = useState(0);
  const [zoom, setZoom] = useState<number>();
  const [hoveredId, setHovered] = useState('');
  const { nodes, edges, width, height } = layout;
  const hovered = nodes.has(hoveredId) ? hoveredId : '';
  const visibleEdges = hovered ? new Set<string>() : activeEdges;
  const visibleNodes = hovered ? new Set([hovered]) : highlighted;
  if (hovered) {
    for (const [key, [from, to]] of edges) {
      if (from === hovered || to === hovered) {
        visibleEdges.add(key);
        visibleNodes.add(from);
        visibleNodes.add(to);
      }
    }
  }
  const hasFocus = Boolean(hovered || selected);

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
      <div className={styles.zoomControls} role="group" aria-label="그래프 보기 설정">
        <button type="button" aria-label="축소" disabled={scale <= .3} onClick={() => setZoom(Math.max(.3, scale / 1.25))}>−</button>
        <button type="button" aria-label="확대" disabled={scale >= 2} onClick={() => setZoom(Math.min(2, scale * 1.25))}>+</button>
        <button type="button" onClick={() => { setZoom(fit); viewport.current?.scrollTo(0, 0); }}>전체 보기</button>
        <button type="button" onClick={() => {
          setZoom(undefined);
          setHovered('');
          drag.current = null;
          viewport.current?.scrollTo({ left: 0, top: 0, behavior: 'instant' });
          onReset();
        }}>그래프 초기화</button>
      </div>
      <div ref={viewport} className={styles.graphScroll} tabIndex={0} aria-label="검색 결과 네트워크"
        onPointerDown={startDrag} onLostPointerCapture={() => { drag.current = null; }}
        onPointerMove={(event) => {
          if (drag.current) event.currentTarget.scrollTo(
            drag.current.left + drag.current.x - event.clientX,
            drag.current.top + drag.current.y - event.clientY);
        }}>
        <div className={styles.networkSize} style={{ width: width * scale, height: height * scale }}>
          <div className={styles.network} data-hovering={Boolean(hovered)} style={{ width, height, transform: `scale(${scale})` }}>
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
                const inset = Math.min((branchIds.has(to) ? 66 : 49) / Math.abs(dx), 17 / Math.abs(dy), .42);
                return <path key={key} data-highlight={visibleEdges.has(key)}
                  data-dim={hasFocus && !visibleEdges.has(key)}
                  d={`M${start.x},${start.y} L${end.x - dx * inset},${end.y - dy * inset}`} markerEnd="url(#arrow)" />;
              })}
            </svg>
            {[...nodes.values()].map(({ id, kind, name, x, y }) =>
              <button type="button" key={id} className={styles.node}
                data-node={kind} data-dim={hasFocus && !visibleNodes.has(id)} data-spotlight={hovered === id}
                style={{ left: x, top: y }} aria-pressed={selected === id} aria-expanded={branchIds.has(id) ? expanded?.has(id) : undefined} title={name}
                onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(id); }}
                onPointerLeave={() => setHovered('')}
                onClick={(event) => {
                  if (event.detail <= 1) onSelect(selected === id ? '' : id);
                }}
                onDoubleClick={() => {
                  if (branchIds.has(id)) {
                    onToggleBranch(id);
                    onSelect('');
                  }
                }}>{name}</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function BoothDays({ data }: { data: NonNullable<Result['boothDays']> }) {
  const { days, series, change, insight } = data;
  const peak = Math.max(1, ...series.flatMap(row => row.counts));
  return <div className={styles.boothDays}>
    <div><h4>일자별 부스 운영 관계 수 (건)</h4>
      <div className={styles.dayLegend}>{series.map(row => <span key={row.year} data-year={row.year}>{row.year}년</span>)}</div>
      <div className={styles.dayChart}>{days.map((day,i) => <div key={day}>
        <div className={styles.barPair}>{series.map(row => <div data-year={row.year} key={row.year}
          aria-label={`${row.year}년 ${day}일차 ${row.counts[i]}건`} style={{height: row.counts[i]/peak*100+'%'}}>
          <b>{row.counts[i]}</b></div>)}</div><strong>{day}일차</strong></div>)}</div>
      {change && <p>{change}</p>}
    </div>
    <div><h4>운영 기간별 참여 주체 수 (개)</h4>
      <table><thead><tr><th>운영 기간</th>{series.map(row => <th key={row.year}>{row.year}년</th>)}</tr></thead>
        <tbody>{days.map((_,i) => <tr key={i}><th scope="row">{i+1}일 운영</th>{series.map(row => <td key={row.year}>{row.periods[i]}</td>)}</tr>)}</tbody></table>
      <small>학생참여주체와 외부 조직을 포함합니다. 한 주체가 하루 운영하면 1건이며, 운영 기간은 조회한 일차를 기준으로 셉니다.</small>
    </div>
    {insight && insight !== change && <strong className={styles.dayInsight}>{insight}</strong>}
  </div>;
}

function IndustryComparison({ years, evidence }: { years: NonNullable<Result['genreShares']>; evidence: Evidence[] }) {
  const categories = [...years[0].shares].sort((a, b) => b.count - a.count);
  const peak = Math.max(1, ...years.flatMap(year => year.shares.map(row => row.count)));
  const sectors = years.map(year => new Set(evidence.filter(row => row.year === year.year).map(row => row.category)));
  const firstIds = new Set(evidence.filter(row => row.year === years[0].year).map(row => row.id));
  const common = new Set(evidence.filter(row => row.year === years[1]?.year && firstIds.has(row.id)).map(row => row.id));
  const absent = sectors[1] ? [...sectors[0]].filter(name => !sectors[1].has(name)) : [];
  return <div className={styles.industryComparison}>
    <div>
      <p>{years.map(year => `${year.year}년 외부 조직 ${year.total}개`).join(' · ')}</p>
      <table><caption>산업군별 부스 운영 조직 수와 비율</caption>
        <thead><tr><th scope="col">산업군</th><th scope="col">연도별 비교</th></tr></thead>
        <tbody>{categories.map(({ category }) => <tr key={category}><th scope="row">{category}</th><td>
          {years.map(year => {
            const share = year.shares.find(row => row.category === category)!;
            return <div className={styles.industryBar} key={year.year}>
              <span>{year.year}</span><span aria-hidden="true"><i data-year={year.year} style={{width: share.count / peak * 100 + '%'}} /></span>
              <span>{share.count}개 · {share.percent}%</span>
            </div>;
          })}
        </td></tr>)}</tbody>
      </table>
    </div>
    <aside><strong>참여 산업군</strong><p>{years.map((year, i) => `${year.year}년 ${sectors[i].size}종`).join(' → ')}</p>
      {absent.length > 0 && <p>{absent.join('·')} 분야는 {years[1].year}년에 참여 기록이 없어요.</p>}
      {years.length === 2 && <><strong>두 해 연속 참여한 외부 조직</strong><p>{common.size}개</p></>}
    </aside>
  </div>;
}

export function GraphResults({ result }: { result: Result }) {
  const [day, setDay] = useState('');
  const [selected, setSelected] = useState('');
  const [expanded, setExpanded] = useState<Set<string> | null>(null);
  const [explorer, setExplorer] = useState<ExplorerData>();

  const days = [...new Set(result.evidence.map((row) => row.day))];
  const rows = result.evidence.filter((row) => !day || row.day === day);
  const tree = expanded && layoutExplorer(
    expanded,
    explorer?.state === 'ready' ? explorer.records : [],
    explorer?.state === 'loading',
  );
  const layout = tree ? tree.layout : layoutNetwork(rows, resultKind(result.label));
  const branchIds = tree ? tree.branchIds : new Set<string>();
  const { edges } = layout;
  const related = expanded ? [] : rows.filter((row) => nodeIds(row).includes(selected));
  const highlighted = new Set(selected ? [selected, ...related.flatMap(nodeIds)] : []);
  const activeEdges = new Set(related.flatMap((row) => {
    const [festival, date, person] = nodeIds(row);
    return [`${festival}/${date}`, `${person}/${date}`];
  }));
  for (const [key, [from, to]] of edges) {
    if (from === selected || to === selected) {
      activeEdges.add(key);
      highlighted.add(from);
      highlighted.add(to);
    }
  }

  function toggleBranch(id: string) {
    setExpanded((previous) => {
      if (!previous) return previous;
      const next = new Set(previous);
      if (next.delete(id)) {
        for (const branch of next) {
          if (branch.startsWith(`${id}/`)) next.delete(branch);
        }
      } else next.add(id);
      return next;
    });
  }

  async function resetGraph() {
    setDay('');
    setSelected('');
    setExpanded(new Set());
    if (explorer?.state === 'ready' || explorer?.state === 'loading') return;

    setExplorer({ state: 'loading' });
    try {
      const response = await fetch('/api/chat');
      if (!response.ok) throw new Error('Explorer request failed');
      const { records } = await response.json();
      setExplorer({ state: 'ready', records });
    } catch {
      setExplorer({ state: 'error' });
    }
  }

  function showResults(nextDay = '') {
    setExpanded(null);
    setDay(nextDay);
    setSelected('');
  }

  const genreShares = result.genreShares;
  const categoryLabel = result.label === '학생참여주체' ? '소속 유형' : '장르';
  const selectedNode = layout.nodes.get(selected);
  const detail = selectedNode?.record ?? related[0];
  const selectedDays = selectedNode?.record ? [selectedNode.record.day] : [...new Set(related.map((row) => row.day))];

  return (
    <>
      <section className={styles.resultSection} aria-labelledby="table-title">
        <h3 id="table-title">결과 표</h3>
        <div className={styles.tableWrap} tabIndex={0} aria-label={genreShares && result.label === '조직' ? '외부 조직 산업군 비교' : genreShares ? `${categoryLabel}별 출연 비율 표` : '참여 기록 표'}>
          {result.rates ? <div className={styles.returnRates} aria-label="두 해 모두 참여한 비율">
            {result.rates.map(row => <div key={row.label}><strong>{row.rate === null ? '산출 불가' : (100 * row.rate).toFixed(1) + '%'}</strong>
              <span>{row.label} · {row.total}개 중 {row.repeat}개</span></div>)}
          </div> : result.boothDays ? <BoothDays data={result.boothDays} /> : genreShares && result.label === '조직' ? (
            <IndustryComparison years={genreShares} evidence={result.evidence} />
          ) : result.boothBreakdown ? (
            <table>
              <caption>학생 소속·외부 조직 산업군별 고유 부스 운영 주체 수</caption>
              <thead><tr><th scope="col">운영 주체</th><th scope="col">소속 또는 산업군</th>
                {result.boothBreakdown.years.map(year => <th scope="col" key={year}>{year}년</th>)}</tr></thead>
              <tbody>{result.boothBreakdown.rows.map(row => (
                <tr key={row.group + row.category}><td>{row.group}</td><th scope="row">{row.category}</th>
                  {result.boothBreakdown!.years.map(year => <td key={year}>{row.counts[year] ?? 0}개</td>)}</tr>
              ))}</tbody>
            </table>
          ) : result.returningGroups ? (
            <table className={styles.returningTeams}>
              <thead><tr><th scope="col">학생팀 소속</th><th scope="col">두 해 연속 공연한 팀</th></tr></thead>
              <tbody>{result.returningGroups.map(({ category, names, singleYear }) => (
                <tr key={category} data-empty={names.length === 0}>
                  <th scope="row">{category}<br />{names.length}팀</th>
                  <td>{names.length ? names.join(' · ') : `${singleYear}팀 모두 한 해만 공연`}</td>
                </tr>
              ))}</tbody>
            </table>
          ) : genreShares ? (
            <table>
              <thead><tr><th scope="col">{categoryLabel}</th>{genreShares.map(({ year, total }) =>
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
          <h3 id="graph-title">{expanded ? '축제 전체 그래프' : '검색 결과 그래프'}</h3>
          {!expanded && <label className={styles.filter}>그래프 일자
            <select value={day} onChange={(event) => showResults(event.target.value)}>
              <option value="">전체 일자</option>
              {days.map((value) => <option key={value} value={value}>{dayLabel(value)}</option>)}
            </select>
          </label>}
        </div>
        {expanded && <div className={styles.toolbar}>
          <p className={styles.resultMeta}>축제 → 일자 → 공연·부스 → 참여 주체 유형 순서로 더블클릭해 펼쳐요.</p>
          <button type="button" className={styles.graphAction} onClick={() => showResults()}>검색 결과로 돌아가기</button>
        </div>}
        {expanded && explorer?.state === 'loading' && <p className={styles.resultMeta} role="status">AuraDB에서 축제 전체 기록을 불러오는 중이에요.</p>}
        {expanded && explorer?.state === 'error' && <p className={styles.resultMeta} role="alert">전체 기록을 불러오지 못했어요. 그래프 초기화를 눌러 다시 시도해 주세요.</p>}
        <p className={styles.resultMeta}>{expanded ? '축제 전체 탐색' : result.title} · 노드 {layout.nodes.size}개 · 관계 {edges.size}개</p>
        <div className={styles.graphFrame}>
          <div className={styles.graphMain}>
            <NetworkView key={day} layout={layout} activeEdges={activeEdges}
              highlighted={highlighted} selected={selected} onSelect={setSelected}
              branchIds={branchIds} expanded={expanded} onToggleBranch={toggleBranch} onReset={() => void resetGraph()} />
            <aside className={styles.inspector} aria-label="노드 상세" aria-live="polite">
              <h3>노드 상세</h3>
              {selectedNode ? (
                <>
                  <strong>{selectedNode.name}</strong>
                  <dl>
                    <dt>분류</dt>
                    <dd>{detail ? `${kinds[selectedNode.kind]} · ${detail.category}` : kinds[selectedNode.kind]}</dd>
                    {detail && <><dt>식별자</dt><dd>{detail.id}</dd></>}
                    {selectedDays.length > 0 && <>
                      <dt>연결된 일자</dt>
                      <dd>{selectedDays.map(dayLabel).join(', ')}</dd>
                    </>}
                    {detail?.participation && <><dt>참여 유형</dt><dd>{detail.participation}</dd></>}
                    {!expanded && <><dt>화면에 표시된 참여 기록</dt><dd>{related.length}건</dd></>}
                  </dl>
                  {branchIds.has(selected) && (
                    <button type="button" className={styles.graphAction} onClick={() => toggleBranch(selected)}>
                      {expanded?.has(selected) ? '접기' : '펼치기'}
                    </button>
                  )}
                </>
              ) : <p>노드를 선택하면 연결된 경로와 상세 정보를 볼 수 있어요.</p>}
            </aside>
          </div>
          <div className={styles.legend}>
            {(expanded ? ['festival', 'day', 'performance', 'booth', 'artist', 'student', 'organization'] as const : (result.boothBreakdown || result.boothDays || result.evidence.some(row => row.kind)) ? ['festival', 'day', 'student', 'organization'] as const : ['festival', 'day', resultKind(result.label)] as const)
              .map((kind) => <span key={kind} data-node={kind}>{kinds[kind]}</span>)}
            {!expanded && <span>HAS_DAY · {result.relationship}</span>}
          </div>
        </div>
      </section>
      <section className={styles.resultSection} aria-labelledby="interpretation-title">
        <h3 id="interpretation-title">인문학적 해석</h3>
        <div className={`${styles.card} ${styles.interpretation}`}>
          <p>{result.interpretation ?? '이 질문의 해석을 뒷받침할 참여 기록을 확인하지 못했어요.'}</p>
        </div>
      </section>
      <details className={styles.rawData}>
        <summary>조회 기록 JSON</summary>
        <pre className={styles.code} tabIndex={0} aria-label="참여 기록 JSON">{JSON.stringify(result.evidence, null, 2)}</pre>
      </details>
    </>
  );
}
