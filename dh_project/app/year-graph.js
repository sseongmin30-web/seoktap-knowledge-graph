export function mountYearGraph(app, data) {
  // Only static controls are inserted here. Record labels are rendered with textContent.
  app.innerHTML = `<div class="comparison-content">
      <div class="comparison-controls">
        <div class="comparison-presets" role="group" aria-label="주제별 탐색">
          <button type="button" class="cursor-interaction" data-preset="performance">2년 연속 공연</button>
          <button type="button" class="cursor-interaction" data-preset="booth">2년 연속 부스</button>
          <button type="button" class="cursor-interaction" data-preset="artists">연예인 라인업</button>
          <button type="button" class="cursor-interaction" data-preset="students">학생 공연</button>
          <button type="button" class="cursor-interaction" data-preset="externalBooths">외부 조직 부스</button>
          <button type="button" class="cursor-interaction" data-preset="studentBooths">학생 부스</button>
        </div>
        <div class="comparison-presets" role="group" aria-label="그래프 보기 설정">
          <button type="button" class="cursor-interaction" data-preset="all">그래프 전체 펼치기</button>
          <button type="button" class="cursor-interaction" data-reset>그래프 초기화</button>
        </div>
      </div>
      <div class="comparison-controls" aria-label="그래프 배율"><div><button type="button" data-zoom="out" aria-label="축소">−</button> <button type="button" data-zoom="fit">화면 맞춤</button> <button type="button" data-zoom="in" aria-label="확대">+</button> <output data-scale></output></div></div>
      <div class="comparison-scroll"><div class="comparison-stage"><div class="comparison-lanes" aria-hidden="true">
        <span>2025 KUdyssey</span><span>두 해 공통 참여</span><span>2026 Kulimax</span>
      </div>
      <div class="comparison-graph" role="group" aria-label="두 해 축제의 노드 및 연결">
        <div aria-hidden="true" class="comparison-branches"></div>
        <svg aria-hidden="true" class="comparison-edges"></svg>
        <div class="comparison-nodes"></div>
      </div>
      </div>
      </div>
      <p class="comparison-detail" aria-live="polite"></p>
      <div class="comparison-legend" aria-label="노드 색상">
        <span data-kind="festival">축제</span><span data-kind="day">일자</span><span data-kind="performance">공연</span><span data-kind="booth">부스</span><span data-kind="artist">연예인</span><span data-kind="student">학생 참여 주체</span><span data-kind="organization">외부 조직</span>
      </div>
    </div>`;
  const graph = app.querySelector('.comparison-graph');
  const layer = graph.querySelector('.comparison-nodes');
  const svg = graph.querySelector('svg');
  const branchLayer = graph.querySelector('.comparison-branches');
  const detail = app.querySelector('.comparison-detail');
  const records = data.map(row => [row.id, row.name, row.kind, row.category, Number(row.year),
    Number(row.day.match(/day([1-3])$/)?.[1]), row.relationship === 'PERFORMED_IN' ? 'P' : 'B']);
  const controls = [...app.querySelectorAll('[data-preset]')];
  const years = [2025, 2026];
  const names = {2025:'KUdyssey', 2026:'Kulimax'};
  const kinds = {artist:'연예인',student:'학생 참여 주체',organization:'외부 조직'};
  const modeLabels = {performance:'2년 연속 공연',booth:'2년 연속 부스',artists:'연예인 라인업',students:'학생 공연',externalBooths:'외부 조직 부스',studentBooths:'학생 부스',all:'전체 그래프'};
  const activities = {
    P: {name:'공연', color:'performance', groups:[['student','학생 공연팀'], ['artist','연예인']]},
    B: {name:'부스', color:'booth', groups:[['student','학생단체'], ['organization','외부 조직']]},
  };
  const buttons = new Map();
  let mode = '';
  let openYears = new Set();
  const branches = new Map();
  const folded = new Set();
  let selected = '';
  let hovered = '';
  let shown = new Map();
  let edges = [];
  let participantCount = 0;
  const membership = new Map();
  for (const row of records) {
    const [, , kind, , year, day, activity] = row;
    const key = `${year}:${day}:${activity}:${kind}`;
    if (!membership.has(key)) membership.set(key, []);
    membership.get(key).push(row);
  }

  function groups(rows) {
    const grouped = new Map();
    for (const [id, name, kind, category, year, day, activity] of rows) {
      if (!grouped.has(id)) grouped.set(id, {id, name, kind, category, years: new Set(), appearances: []});
      const node = grouped.get(id);
      node.years.add(year);
      node.appearances.push({year, day, activity});
    }
    return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  }

  function present() {
    const active = shown.get(selected);
    const focus = shown.get(hovered) ?? (active?.appearances || !app.hasAttribute('data-hierarchy') ? active : undefined);
    const hot = new Set();
    const paths = new Set();
    if (focus) {
      hot.add(focus.id);
      for (const [a, b, path] of edges) {
        if (a !== focus.id && b !== focus.id) continue;
        hot.add(a);
        hot.add(b);
        paths.add(path);
      }
      const ancestors = [focus.id];
      const visited = new Set(ancestors);
      while (ancestors.length) {
        const child = ancestors.pop();
        for (const [parent, target, path] of edges) {
          if (child !== target) continue;
          hot.add(parent);
          paths.add(path);
          if (!visited.has(parent)) {
            visited.add(parent);
            ancestors.push(parent);
          }
        }
      }
    }
    for (const [id, button] of buttons) {
      button.toggleAttribute('data-dim', Boolean(focus) && !hot.has(id));
      button.toggleAttribute('data-highlight', focus?.id === id);
      if (shown.get(id)?.appearances) button.setAttribute('aria-pressed', String(selected === id));
    }
    for (const [, , path] of edges) {
      path.toggleAttribute('data-highlight', paths.has(path));
      path.toggleAttribute('data-dim', Boolean(focus) && !paths.has(path));
    }
  }

  function updateDetail(count) {
    const node = shown.get(selected);
    if (node?.appearances) {
      const appearances = [...new Set(node.appearances.map(({year, day, activity}) =>
        `${year}년 ${day}일차 ${activity === 'P' ? '공연' : '부스'}`))];
      detail.textContent = `${node.name} · ${kinds[node.kind]}${node.category && node.category !== '미기재' ? ` (${node.category})` : ''} · ${appearances.join(' / ')}`;
    } else if (node?.activity) {
      const type = activities[node.activity].name;
      detail.textContent = `${names[node.year]} → ${node.scopeDay}일차 → ${type}${node.group ? ` → ${node.name}` : ''}`;
    } else if (mode) {
      detail.textContent = `${modeLabels[mode]} · ${count}개 주체 · 노드를 선택하면 연결된 일자를 볼 수 있어요.`;
    } else {
      detail.textContent = count
        ? `참여 주체 ${count}개 · 노드를 선택하면 연결된 일자를 볼 수 있어요.`
        : branches.size
          ? '공연 또는 부스를 누른 뒤 참여 주체 유형을 선택하세요.'
          : '축제와 일자 노드를 눌러 펼칠 수 있어요.';
    }
  }

  const scroll = app.querySelector('.comparison-scroll');
  const stage = app.querySelector('.comparison-stage');
  let magnification = 1;
  let fit = 1;
  function applyZoom(value) {
    const scale = Math.max(.07, Math.min(3, fit * Math.min(16, Math.max(.25, value))));
    magnification = scale / fit;
    stage.style.zoom = String(scale);
    app.querySelector('[data-scale]').value = Math.round(scale * 100) + '%';
  }
  function pinch(factor, x, y) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    const before = stage.getBoundingClientRect();
    const previous = magnification;
    applyZoom(previous * factor);
    const ratio = magnification / previous;
    const after = stage.getBoundingClientRect();
    scroll.scrollLeft += after.left + (x - before.left) * ratio - x;
    scroll.scrollTop += after.top + (y - before.top) * ratio - y;
  }
  let lastGestureScale = null;
  scroll.addEventListener('wheel', event => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    if (lastGestureScale !== null) return;
    const units = [1, 16, scroll.clientHeight][event.deltaMode] ?? 1;
    pinch(Math.exp(-event.deltaY * units * .01), event.clientX, event.clientY);
  }, { passive:false });
  scroll.addEventListener('gesturestart', event => {
    event.preventDefault();
    lastGestureScale = event.scale || 1;
  }, { passive:false });
  scroll.addEventListener('gesturechange', event => {
    event.preventDefault();
    if (lastGestureScale !== null && event.scale > 0) {
      pinch(event.scale / lastGestureScale, event.clientX, event.clientY);
      lastGestureScale = event.scale;
    }
  }, { passive:false });
  scroll.addEventListener('gestureend', event => {
    event.preventDefault();
    lastGestureScale = null;
  }, { passive:false });
  function render() {
    const showAll = mode === 'all';
    const shortcut = Boolean(mode && !showAll);
    const compact = !openYears.size;
    const hierarchy = !compact && !shortcut;
    app.toggleAttribute('data-hierarchy', hierarchy);
    const available = scroll.clientWidth;
    const calendarWidths = years.map(year => [1,2,3].map(day => {
      const branch = branches.get(year);
      const date = year + ':' + day;
      if (!hierarchy || !(showAll ? !folded.has('day:'+date) : branch?.day === day)) return 90;
      const hasGroups = Object.keys(activities).some(key => showAll ?
        !folded.has('activity:'+date+':'+key) : Object.hasOwn(branch.opened,key));
      if (!hasGroups) return 160;
      let longest = 0;
      let visible = 0;
      for (const [activity, definition] of Object.entries(activities)) {
        for (const [kind] of definition.groups) {
          const open = showAll ? !folded.has('activity:'+date+':'+activity) &&
            !folded.has('group:'+date+':'+activity+':'+kind) : branch.opened[activity]?.includes(kind);
          if (!open) continue;
          for (const row of membership.get(date+':'+activity+':'+kind) ?? []) {
            longest = Math.max(longest, Array.from(row[1]).length);
            visible++;
          }
        }
      }
      return 320 + Math.min(128, longest*4 + visible*2);
    }));
    const middle = hierarchy ? 166 : Math.max(160,available/3);
    const lane = hierarchy ? Math.max((available-middle)/2,...calendarWidths.map(cols=>cols.reduce((a,b)=>a+b,0))) : middle;
    const width = 2*lane+middle;
    const narrow = false;
    const dayY = [0,92,92,92];
    const sideBySide = true;
    const groupColumns = 2;
    const halfBranch = window.matchMedia('(pointer: coarse)').matches ? 21 : 15;
    const gap = 3;
    const probe = document.createElement('button');
    probe.className = 'comparison-node';
    probe.dataset.person = '';
    probe.type = 'button';
    probe.style.visibility = 'hidden';
    graph.append(probe);
    function memberHeight(name, width) {
      probe.textContent = name;
      probe.style.width = width + 'px';
      return probe.offsetHeight;
    }
    const byYear = new Map([[2025,0],[2026,2]]);
    app.toggleAttribute('data-full',showAll);
    stage.style.width = width+'px';
    app.querySelector('.comparison-lanes').style.gridTemplateColumns = lane+'px '+middle+'px '+lane+'px';
    const relevant = showAll ? records.filter(([, , kind, , year, day, activity]) => {
      const date = `${year}:${day}`;
      return !folded.has(`day:${date}`) && !folded.has(`activity:${date}:${activity}`) &&
        !folded.has(`group:${date}:${activity}:${kind}`);
    }) : shortcut ? records.filter(([, , kind, , , , activity]) => (
      mode === 'performance' ? activity === 'P' :
      mode === 'booth' ? activity === 'B' :
      ((mode === 'artists' || mode === 'students') ? activity === 'P' : activity === 'B') &&
      kind === ({artists:'artist', students:'student', externalBooths:'organization', studentBooths:'student'})[mode]
    )) : records.filter(([, , kind, , year, day, activity]) => {
      const branch = branches.get(year);
      return branch?.day === day && branch.opened[activity]?.includes(kind);
    });
    let participants = groups(relevant);
    if (mode === 'performance' || mode === 'booth') participants = participants.filter(node => node.years.size === 2);
    participantCount = participants.length;
    const shared = new Map(participants.filter(p=>p.years.size===2).map(p=>[p.id,p]));
    const bins = [[], [], []];
    if (shortcut) {
      const categoryOrder = Object.keys(kinds);
      const ordered = participants.slice().sort((a, b) => categoryOrder.indexOf(a.kind) - categoryOrder.indexOf(b.kind));
      for (const participant of ordered) {
        const laneIndex = participant.years.size === 2 ? 1 : byYear.get([...participant.years][0]);
        bins[laneIndex].push(participant);
      }
    }

    shown = new Map();
    const pairs = [];
    const panels = [];
    let height = compact ? 160 : narrow ? 220 : 120;
    for (const year of years) {
      const left = year === 2025 ? 0 : lane + middle;
      const x = left + lane / 2;
      const root = `festival:${year}`;
      const rootY = compact ? 80 : 37;
      shown.set(root, {id: root, name: names[year], kind:'festival', year, x, y:rootY, width: Math.min(126, lane - 9),
        expanded: showAll ? undefined : openYears.has(year)});
      if (!openYears.has(year)) continue;
      for (const day of [1, 2, 3]) {
        const id = `day:${year}:${day}`;
        const branch = branches.get(year);
        const active = showAll ? !folded.has(id) : branch?.day === day;
        const baseY = hierarchy ? rootY + 55 : dayY[3];
        const widths = calendarWidths[years.indexOf(year)];
        const ratio = lane / widths.reduce((a,b)=>a+b,0);
        const dayWidth = hierarchy ? widths[day-1]*ratio : lane/3;
        const dayX = hierarchy ? left + widths.slice(0,day-1).reduce((a,b)=>a+b,0)*ratio + dayWidth/2 : x + (day-2)*dayWidth;
        const panelWidth = dayWidth/2-8;
        shown.set(id, {id, name:`${day}일차`, kind:'day', day, year, expanded: shortcut ? undefined : active,
          x:dayX, y:hierarchy ? baseY : dayY[day], width:narrow ? 66 : Math.min(66, dayWidth - 7)});
        pairs.push([root, id]);
        height = Math.max(height, (hierarchy ? baseY : dayY[day]) + 27);
        if (shortcut || !active) continue;

        let panelY = baseY + halfBranch + gap + 2;
        Object.entries(activities).forEach(([activity, {name, color, groups: types}], activityIndex) => {
          const activityId = `activity:${year}:${day}:${activity}`;
          const activityOpen = showAll ? !folded.has(activityId) : Object.hasOwn(branch.opened, activity);
          const panelX = dayX + (activityIndex - .5) * dayWidth / 2;
          const panel = {kind:color, x:panelX - panelWidth / 2, y:panelY, width:panelWidth, height:2*halfBranch+6};
          panels.push(panel);
          shown.set(activityId, {id:activityId, name, kind:color, year, activity, scopeDay:day,
            expanded:activityOpen, x:panelX, y:panelY + halfBranch + 3, width:Math.min(115, panelWidth - 12)});
          pairs.push([id, activityId]);

          if (activityOpen) {
            const step = (panelWidth - 10) / groupColumns;
            let groupY = panelY + 3*halfBranch + 6;
            types.forEach(([type, title], index) => {
              const groupId = `group:${year}:${day}:${activity}:${type}`;
              const expanded = showAll ? !folded.has(groupId) : branch.opened[activity].includes(type);
              const groupX = panelX + step * (index % groupColumns + .5 - groupColumns / 2);
              shown.set(groupId, {id:groupId, name:title, kind:type, year, group:type, activity, scopeDay:day,
                expanded, x:groupX, y:groupY, width:step - 6});
              pairs.push([activityId, groupId]);

              const rows = expanded ? membership.get(`${year}:${day}:${activity}:${type}`) ?? [] : [];
              const visible = groups(rows);
              for (const member of visible) if (shared.has(member.id)) pairs.push([groupId,member.id]);
              const members = visible.filter(member=>!shared.has(member.id));
              let bottom = groupY + halfBranch;
              for (const member of members) {
                const id = `${groupId}/${member.id}`;
                const width = step - 12;
                const h = memberHeight(member.name, width);
                shown.set(id, {...member, id, member:true, x:groupX, y:bottom + gap + h/2, width});
                pairs.push([groupId, id]);
                bottom += gap + h;
              }
              panel.height = Math.max(panel.height, bottom - panelY + 4);
              if (groupColumns === 1) groupY = bottom + halfBranch + gap;
            });
          }

          const bottom = panelY + panel.height;
          height = Math.max(height, bottom + 15);
          if (!sideBySide) panelY = bottom + 10;
        });
      }
    }

    if (hierarchy) {
      let top=110;
      for (const member of shared.values()) {
        const h = memberHeight(member.name, middle-18);
        shown.set(member.id,{...member,x:lane+middle/2,y:top+h/2,width:middle-18});
        top+=h+gap;
      }
      if(shared.size) height=Math.max(height,top);
    }
    const startY = dayY[3] + halfBranch + gap;
    for (let col = 0; col < bins.length; col++) {
      const columns = lane >= 225 ? 2 : 1;
      const step = lane / columns;
      const nextTop = Array(columns).fill(startY);
      bins[col].forEach((node, i) => {
        const x = lane * col + step * (i % columns + .5);
        const h = memberHeight(node.name, Math.min(133, step-8));
        const y = nextTop[i % columns] + h/2;
        nextTop[i % columns] += h+gap;
        shown.set(node.id, {...node, x, y, width: Math.min(133, step - 8)});
        const parents = new Set(node.appearances.map(({year, day}) => `day:${year}:${day}`));
        for (const parent of parents) pairs.push([parent, node.id]);
        height = Math.max(height, y + h/2 + 4);
      });
    }
    probe.remove();
    fit = Math.min(1.15, (available-1)/width);
    applyZoom(magnification);
    graph.style.height = `${height}px`;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    branchLayer.replaceChildren(...panels.map(({kind, x, y, width, height}) => {
      const box = document.createElement('div');
      box.className = 'comparison-branch';
      box.dataset.kind = kind;
      Object.assign(box.style, {left:`${x}px`,top:`${y}px`,width:`${width}px`,height:`${height}px`});
      return box;
    }));
    for (const [id, button] of buttons) {
      if (shown.has(id)) continue;
      button.remove();
      buttons.delete(id);
    }
    for (const node of shown.values()) {
      let button = buttons.get(node.id);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'comparison-node cursor-interaction';
        button.dataset.kind = node.kind;
        button.toggleAttribute('data-person',Boolean(node.appearances));
        button.toggleAttribute('data-branch', Boolean(node.activity));
        button.toggleAttribute('data-member', Boolean(node.member));
        if (node.scopeDay) button.setAttribute('aria-description', `${node.year}년 ${node.scopeDay}일차 ${activities[node.activity].name}`);
        if (node.member) {
          const {year, day, activity} = node.appearances[0];
          button.setAttribute('aria-description', `${year}년 ${day}일차 ${activities[activity].name}`);
        }
        button.textContent = node.name;
        button.setAttribute('aria-label', node.day ? `${node.year}년 ${node.name}` : node.name);
        if (node.appearances) button.dataset.tooltip = node.name;
        button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { hovered = node.id; present(); } });
        button.addEventListener('pointerleave', () => { if (hovered === node.id) { hovered = ''; present(); } });
        button.addEventListener('click', event => {
          if (event.detail > 1) return;
          activate(node.id);
        });
        layer.append(button);
        buttons.set(node.id, button);
      }
      if (node.expanded === undefined) button.removeAttribute('aria-expanded');
      else button.setAttribute('aria-expanded', String(node.expanded));
      Object.assign(button.style, {left:`${node.x}px`,top:`${node.y}px`,width:`${node.width}px`});
    }
    svg.replaceChildren();
    edges = pairs.filter(([start, end]) => shown.has(start) && shown.has(end)).map(([start, end]) => {
      const a = shown.get(start);
      const b = shown.get(end);
      const line = document.createElementNS('http://www.w3.org/2000/svg','path');
      const middle = (a.y + b.y) / 2;
      line.setAttribute('d', `M ${a.x} ${a.y} C ${a.x} ${middle}, ${b.x} ${middle}, ${b.x} ${b.y}`);
      line.toggleAttribute('data-structure', !b.appearances);
      svg.append(line);
      return [start, end, line];
    });
    for (const button of controls) button.setAttribute('aria-pressed', String(mode === button.dataset.preset));
    present();
    updateDetail(participantCount);
  }

  function activate(id) {
    const node = shown.get(id);
    selected = selected === id ? '' : id;
    if (mode === 'all') {
      if (node.expanded !== undefined) {
        if (!folded.delete(id)) folded.add(id);
        render();
      } else {
        present();
        updateDetail(participantCount);
      }

      return;
    }
    if (node.kind === 'festival') {
      if (mode) {
        mode = '';
        openYears = new Set([node.year]);
      } else if (!openYears.delete(node.year)) {
        openYears.add(node.year);
      }
      branches.delete(node.year);
    } else if (node.kind === 'day' && !mode) {
      const branch = branches.get(node.year);
      if (branch?.day === node.day) branches.delete(node.year);
      else branches.set(node.year, {day:node.day, opened:{}});
    } else if (node.group) {
      const branch = branches.get(node.year);
      const groups = branch.opened[node.activity];
      branch.opened[node.activity] = groups.includes(node.group)
        ? groups.filter(kind => kind !== node.group)
        : [...groups, node.group];
    } else if (node.activity) {
      const branch = branches.get(node.year);
      if (Object.hasOwn(branch.opened, node.activity)) delete branch.opened[node.activity];
      else branch.opened[node.activity] = [];
    }
    render();

  }

  for (const button of controls) {
    button.addEventListener('click', () => {
      mode = button.dataset.preset;
      openYears = new Set(years);
      branches.clear();
      folded.clear();
      selected = hovered = '';
      render();

    });
  }
  app.querySelector('[data-reset]').addEventListener('click', () => {
    magnification = 1;
    mode = selected = hovered = '';
    openYears.clear();
    branches.clear();
    folded.clear();
    render();

  });

  for (const button of app.querySelectorAll('[data-zoom]')) button.onclick=()=>{
    magnification = button.dataset.zoom==='fit' ? 1 : Math.min(16,Math.max(.25,magnification*(button.dataset.zoom==='in'?1.4:1/1.4)));
    render();
  };
  let previousWidth = 0;
  const observer = new ResizeObserver(() => {
    if (scroll.clientWidth === previousWidth) return;
    previousWidth = scroll.clientWidth;
    render();
  });
  observer.observe(scroll);
  render();
  return () => { observer.disconnect(); app.replaceChildren(); };
}
