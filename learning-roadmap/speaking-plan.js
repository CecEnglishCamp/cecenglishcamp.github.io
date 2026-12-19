(() => {
  "use strict";
  const days = ["monday", "wednesday", "friday"];
  const korean = ["월요일", "수요일", "금요일"];
  const peter = [1,1,1,2,2,3,4,4,5,6,6,7];
  const minimum = 5;
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {}; }
    catch { return {}; }
  }
  function make(tag, content, cls) {
    const el = document.createElement(tag);
    if (content) el.textContent = content;
    if (cls) el.className = cls;
    return el;
  }
  function link(text, url) {
    const a = make("a",text,"rm-enter");
    a.href = url;
    return a;
  }
  function toggle(label, value, id, onChange) {
    const row = make("label",null,"sp-check");
    const input = make("input");
    input.type = "checkbox";
    input.checked = !!value;
    input.id = id;
    input.addEventListener("change", () => onChange(input.checked,id));
    row.append(input, make("span",label));
    return row;
  }
  function getBlocks(manifest, pictures) {
    const blocks = [];
    for (const entry of manifest.weeks) {
      let book = blocks.at(-1);
      if (!book || book.slug !== entry.slug) {
        book = {slug:entry.slug,name:entry.book,weeks:[],pictures:pictures[entry.slug] || []};
        blocks.push(book);
      }
      book.weeks.push(entry);
    }
    for (const book of blocks) {
      book.slots = book.weeks.flatMap(entry => days.flatMap((day,i) => {
        const index = (entry.days[day] || []).findIndex(item => item.type === "camp-a" && item.status === "ready" && item.url);
        return index < 0 ? [] : [{week:entry.week,day,i,index}];
      }));
      book.slots.forEach((slot,i) => {
        const total = book.pictures.length;
        slot.picture = book.slug === "peter-rabbit" && total === 7 && book.slots.length === 12
          ? peter[i] : total ? Math.ceil((i + 1) * total / book.slots.length) : 0;
      });
    }
    return blocks;
  }
  const pad = n => String(n).padStart(2,"0");
  const lessonDone = (grade,slot) => !!read("cec:done:g"+grade+":w"+pad(slot.week)+":"+slot.day)[slot.index];
  const weekLink = (grade,week,anchor) => "?grade="+grade+"&week="+week+(anchor ? "#"+anchor : "");
  const mission = (grade,slot) => "mission.html?grade="+grade+"&week="+pad(slot.week)+"&day="+slot.day;

  function render(manifest, cur, pictures, root) {
    root.querySelectorAll("[data-speaking-extra]").forEach(item => item.remove());
    const add = el => { el.dataset.speakingExtra = "true"; return el; };
    const blocks = getBlocks(manifest,pictures);
    const selected = blocks.find(block => block.weeks.some(week => week.week === cur.week));
    if (!selected) return;
    const key = "cec:speaking-roadmap:g"+cur.grade;
    const state = read(key);
    const bookState = book => state[book.slug+"-"+book.weeks[0].week] ||= {};
    const practiceKey = slot => slot.week+"-"+slot.day;
    const practiced = (book,slot) => !!bookState(book).practice?.[practiceKey(slot)];
    const count = record => Object.keys(record || {}).length;
    const trained = book => new Set(book.slots.filter(slot=>slot.picture && practiced(book,slot)).map(slot=>slot.picture)).size;
    const ready = book => book.pictures.length >= minimum && book.slots.every(slot=>lessonDone(cur.grade,slot) && (!slot.picture || practiced(book,slot)));
    const plan = () => {
      for (const book of blocks) {
        const slot = book.slots.find(s => !lessonDone(cur.grade,s) || (s.picture && !practiced(book,s)));
        if (slot) return {book,slot};
        if (ready(book) && [0,1,2].some(i=>count(bookState(book).review?.[i]) < minimum)) return {book};
      }
      return null;
    };
    const save = (id,change) => {
      change();
      try { localStorage.setItem(key,JSON.stringify(state)); }
      catch { window.alert("진도를 저장할 수 없어요."); }
      render(manifest,cur,pictures,root);
      document.getElementById(id)?.focus({preventScroll:true});
    };

    const today = make("section",null,"rm-day sp-today");
    today.append(make("h2","오늘 할 공부","rm-day-label"));
    const next = plan();
    if (next?.slot) {
      const slot = next.slot;
      today.append(make("p",next.book.name+" · "+slot.week+"주차 · "+korean[slot.i]));
      today.append(lessonDone(cur.grade,slot)
        ? link("그림 "+slot.picture+" 연습하기",weekLink(cur.grade,slot.week,"practice-"+slot.day))
        : link("영어 수업 "+(slot.i+1)+" 시작",mission(cur.grade,slot)));
    } else if (next) {
      today.append(make("p",next.book.name+" · 그림 보고 혼자 말하기"),
        link("종합 말하기 열기",weekLink(cur.grade,next.book.weeks.at(-1).week,"speaking-review")));
    } else today.append(make("p","예정된 학습을 마쳤어요."));
    const weekDays = root.querySelector(".rm-days");
    weekDays.before(add(today));

    const goal = make("section",null,"rm-day sp-goal");
    goal.append(make("h2",selected.name+" 말하기 목표","rm-day-label"),
      make("p","이야기 속 배운 장면을 그림만 보고 영어로 설명해요."));
    if (selected.pictures.length) {
      const meter = make("progress");
      meter.max = selected.pictures.length;
      meter.value = trained(selected);
      meter.setAttribute("aria-label","연습한 그림 수");
      goal.append(make("p","그림 연습 "+meter.value+" / "+meter.max),meter);
    } else goal.append(make("p","이 책의 그림 말하기 자료는 준비 중이에요."));
    goal.append(link("책을 마친 다음 주 · 월·수·금 종합 말하기","#speaking-review"));
    weekDays.before(add(goal));

    for (const slot of selected.slots.filter(slot=>slot.week===cur.week && slot.picture)) {
      const box = make("div",null,"sp-practice");
      box.id = "practice-"+slot.day;
      const identifier = "practice-check-"+slot.day;
      const p = selected.pictures[slot.picture-1];
      box.append(make("p","수업을 마치면"),
        link("그림 "+slot.picture+" 보고 따라 말하기",p.url),
        toggle("그림 "+slot.picture+" 연습 완료",practiced(selected,slot),identifier,(checked,id)=>save(id,()=>{
          const record = bookState(selected).practice ||= {};
          if (checked) record[practiceKey(slot)]=true;
          else delete record[practiceKey(slot)];
        })));
      weekDays.querySelector('[data-day="'+slot.day+'"]').append(add(box));
    }

    const review = make("section",null,"rm-day sp-review");
    review.id = "speaking-review";
    const length = selected.weeks.length;
    review.append(make("h2",(length+1)+"주차 · 그림 보고 혼자 말하기","rm-day-label"),
      make("p",selected.name+" · 교재 "+selected.weeks.at(-1).week+"주차 수업을 마친 다음 주"),
      make("p","월·수·금에 배운 그림을 5개 이상 골라 혼자 영어로 말해요. 말한 결과는 교사나 보호자와 확인해 표시해요."));
    if (!selected.pictures.length) review.append(make("p","말하기 자료 준비 중"));
    else if (!ready(selected)) review.append(make("p","이 책의 수업과 그림 연습을 모두 마치면 그림을 열 수 있어요."));
    for (const [i,day] of korean.entries()) {
      const record = bookState(selected).review?.[i] || {};
      const details = make("details");
      details.open = root.dataset.openReview === String(i) || (location.hash === "#speaking-review" && i===0 && root.dataset.openReview == null);
      details.addEventListener("toggle",()=>{if(details.open && details.isConnected) root.dataset.openReview=String(i);});
      details.append(make("summary",day+" · "+(i+1)+"차 · 혼자 말한 그림 "+count(record)));
      if (ready(selected)) {
        const gallery = make("div",null,"sp-gallery");
        selected.pictures.forEach((picture,n)=>{
          const figure = make("figure");
          const image = make("img");
          image.src = picture.image;
          image.alt = selected.name+" 그림 "+(n+1);
          image.loading = "lazy";
          const id = "review-"+i+"-"+n;
          figure.append(image,toggle("그림 "+(n+1)+" 혼자 말함",record[n],id,(checked,id)=>save(id,()=>{
            root.dataset.openReview=String(i);
            const rounds = bookState(selected).review ||= {};
            const row = rounds[i] ||= {};
            if (checked) row[n]=true;
            else delete row[n];
          })));
          gallery.append(figure);
        });
        details.append(gallery);
      } else details.append(make("p","준비되면 이 회차의 그림을 열 수 있어요."));
      review.append(details);
    }
    root.append(add(review));
  }

  window.CECRoadmapSpeaking = {render};
})();
