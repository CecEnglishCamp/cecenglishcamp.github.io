(() => {
  "use strict";
  const practice = [[1,1,1],[2,2,3],[4,4,5],[6,6,7]];
  const schoolDays = ["monday", "wednesday", "friday"];
  const labels = {monday:"월",tuesday:"화",wednesday:"수",thursday:"목",friday:"금",saturday:"토"};
  const activity = {reading:"이야기 읽기","listen-find":"듣고 찾기","look-speak":"그림 보고 따라 말하기",writing:"영어로 쓰기",review:"배운 내용 복습"};
  const storeKey = "cec:g3:peter-roadmap:v1";
  const cdn = "https://pub-a418b5aad0bd4c3fb41cf7159403fc12.r2.dev/camp-a/speaking/";
  const pad = n => String(n).padStart(2,"0");
  const read = key => {
    try { return JSON.parse(localStorage.getItem(key)) || {}; }
    catch { return {}; }
  };
  const node = (tag,text,cls) => {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (cls) element.className = cls;
    return element;
  };
  const link = (text,href) => {
    const element = node("a",text,"g3-action");
    element.href = href;
    return element;
  };
  const mission = (week,day) => "mission.html?grade=3&week="+pad(week)+"&day="+day;
  const mark = (text,checked,change) => {
    const wrapper = node("label",null,"g3-check");
    const input = node("input");
    input.type = "checkbox";
    input.checked = checked;
    input.addEventListener("change", () => change(input.checked));
    wrapper.append(input,node("span",text));
    return wrapper;
  };

  window.renderGrade3Roadmap = (manifest, week, main) => {
    main.replaceChildren();
    const state = read(storeKey);
    state.practice ||= {};
    state.review ||= {};
    const selected = manifest.weeks.find(entry => entry.week === week);
    if (!selected) return;
    const peter = selected.slug === "peter-rabbit";
    const all = manifest.weeks.flatMap(entry => schoolDays.map((day,index) => ({
      week:entry.week, day, index,
      lesson:(entry.days[day] || []).findIndex(item => item.type === "camp-a" && item.status === "ready"),
      picture:entry.slug === "peter-rabbit" ? practice[entry.week-1]?.[index] : undefined
    })));
    const done = item => !!read("cec:done:g3:w"+pad(item.week)+":"+item.day)[item.lesson];
    const pending = all.find(item => item.lesson >= 0 && (!done(item) || (item.picture && !state.practice[item.week+"-"+item.index])));
    const trained = new Set(all.filter(item=>item.picture && state.practice[item.week+"-"+item.index]).map(item=>item.picture));
    const reviewed = [0,1,2].every(round=>Object.keys(state.review[round] || {}).length >= 5);
    const reviewDue = pending && pending.week > 4 && !reviewed;
    const save = (input,update) => {
      update();
      try { localStorage.setItem(storeKey,JSON.stringify(state)); }
      catch {
        window.alert("이 브라우저에 진도를 저장할 수 없어요.");
        window.renderGrade3Roadmap(manifest,week,main);
        return;
      }
      const y = window.scrollY;
      window.renderGrade3Roadmap(manifest,week,main);
      window.scrollTo(0,y);
      document.getElementById(input)?.focus({preventScroll:true});
    };
    const hero = node("section",null,"g3-hero");
    hero.append(node("p","초등학교 3학년","g3-kicker"),node("h2",reviewDue ? "오늘 할 공부 · 그림 말하기" : "오늘 할 공부"));
    if (reviewDue) {
      hero.append(node("p","Peter Rabbit에서 배운 그림을 보고 혼자 영어로 말해 보세요."),link("복습 주간 열기","?grade=3&week=4#peter-review"));
    } else if (pending) {
      const title = manifest.weeks.find(entry=>entry.week===pending.week).book;
      hero.append(node("p",title+" · "+pending.week+"주차 · 수업 "+(pending.index+1)+" ("+labels[pending.day]+")"));
      if (pending.picture && done(pending)) {
        hero.append(link("그림 "+pending.picture+" 연습하기","?grade=3&week="+pending.week+"#practice-"+pending.index));
      } else {
        hero.append(link("오늘 수업 시작",mission(pending.week,pending.day)));
      }
    } else {
      hero.append(node("p","예정된 본수업을 모두 마쳤어요."));
    }
    main.append(hero,node("h2",week+"주차 · "+selected.book,"g3-week-name"));
    if (peter) {
      const goal = node("section",null,"g3-goal");
      const meter = node("progress");
      meter.max=7;
      meter.value=trained.size;
      meter.setAttribute("aria-label","따라 말하기 연습한 그림 수");
      goal.append(node("h3","Peter Rabbit을 마치면"),node("p","4주 동안 그림 7개로 연습하고, 5주차에는 배운 그림을 보며 영어로 혼자 말해요."),node("p","그림 연습 "+trained.size+" / 7"),meter);
      main.append(goal);
    }
    const list = node("div",null,"g3-days");
    for (const [day,items] of Object.entries(selected.days)) {
      const idx = schoolDays.indexOf(day);
      const filtered = items.filter(item => !(peter && item.type === "look-speak"));
      if (!filtered.length) continue;
      const card = node("section",null,"g3-day");
      card.append(node("h3",labels[day]+"요일"));
      for (const item of filtered) {
        const dayLabel = item.type === "camp-a" ? "영어 수업 "+(idx+1) : activity[item.type] || item.title;
        card.append(node("p",dayLabel+(item.status === "ready" ? "" : " · 준비 중")));
      }
      if (filtered.some(item=>item.status==="ready" && item.url)) card.append(link(idx<0 ? "활동 열기" : "수업 열기",mission(week,day)));
      if (peter && idx>=0) {
        const img = practice[week-1][idx];
        const key = week+"-"+idx;
        const id = "picture-"+key;
        const practiceBox = node("div",null,"g3-practice");
        practiceBox.id = "practice-"+idx;
        const check = mark("그림 "+img+" 따라 말하기 완료",!!state.practice[key],checked=>save(id,()=>{state.practice[key]=checked;}));
        check.querySelector("input").id=id;
        practiceBox.append(node("p","수업을 마치면"),link("그림 "+img+" 보고 따라 말하기","/camp-a/speaking/peter_rabbit_img"+img+".html"),check);
        card.append(practiceBox);
      }
      list.append(card);
    }
    main.append(list);
    if (!peter) return;
    const review=node("section",null,"g3-review");
    review.id="peter-review";
    review.append(node("h2","5주차 · 그림 보고 혼자 말하기"),node("p","월·수·금 세 번, 회차마다 배운 그림을 5개 이상 골라 영어로 말해요. 혼자 말한 그림은 어른과 함께 확인해 표시해요."));
    const ready=all.filter(item=>item.week<=4).every(done) && trained.size===7;
    if (!ready) review.append(node("p","4주 수업과 그림 7개 연습을 마치면 복습을 시작할 수 있어요.","g3-note"));
    for (const [i,day] of ["월요일","수요일","금요일"].entries()) {
      const details=node("details");
      details.open=ready && Number(location.hash.slice(-1))===i+1;
      details.addEventListener("toggle",()=>{
        if(details.open && ready) history.replaceState(null,"","#peter-review-"+(i+1));
      });
      const picked=state.review[i] || {};
      details.append(node("summary",day+" · "+(i+1)+"차 복습 · 혼자 말한 그림 "+Object.keys(picked).length+" / 7"));
      if (ready) {
        const gallery=node("div",null,"g3-gallery");
        for(let n=1;n<=7;n++){
          const figure=node("figure");
          const image=node("img");
          image.src=cdn+"peter_rabbit_img"+n+".png";
          image.alt="Peter Rabbit 그림 "+n;
          image.loading="lazy";
          const id="review-"+i+"-"+n;
          const check=mark("그림 "+n+" 혼자 말함",!!picked[n],checked=>save(id,()=>{
            state.review[i] ||= {};
            if(checked) state.review[i][n]=true;
            else delete state.review[i][n];
          }));
          check.querySelector("input").id=id;
          figure.append(image,check);
          gallery.append(figure);
        }
        details.append(gallery);
      } else {
        details.append(node("p","4주 수업과 그림 연습을 먼저 마쳐요."));
      }
      review.append(details);
    }
    main.append(review);
  };
})();
