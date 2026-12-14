(() => {
  const root = document.getElementById('assigned-lessons-list');
  const panel = document.getElementById('gameArea');
  if (!root || !panel) return;
  const types = [['translate','1. Translate'],['create_sentence','2. Create a Sentence'],['unscramble','3. Unscramble'],['grammar_quiz','5. Grammar Quiz'],['listening','6. Listening'],['crossword','7. Palavras cruzadas'],['word_search','Caça-palavras (legado)']];
  const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = v => String(v||'').trim().toLocaleLowerCase('pt-BR').replace(/[.!?]+$/,'').replace(/\s+/g,' ');
  // Efeitos cômicos sintetizados no navegador, sem arquivos externos.
  let feedbackAudioContext = null;
  function playResultSound(result) {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      feedbackAudioContext = feedbackAudioContext || new AudioContextClass();
      const ctx = feedbackAudioContext;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime + 0.025;
      const makeTone = (frequency, duration, type, start, endFrequency, volume = 0.16) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, start);
        if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        oscillator.connect(gain);
        gain.connect(ctx.destination);
        oscillator.start(start);
        oscillator.stop(start + duration + 0.025);
      };
      if (result === 'wrong') {
        makeTone(420, 0.24, 'sawtooth', now, 190, 0.12);
        makeTone(310, 0.31, 'triangle', now + 0.22, 115, 0.13);
      } else if (result === 'partial') {
        makeTone(260, 0.28, 'square', now, 620, 0.075);
        makeTone(540, 0.22, 'triangle', now + 0.22, 330, 0.13);
      } else if (result === 'success') {
        makeTone(520, 0.13, 'square', now, 680, 0.075);
        makeTone(680, 0.13, 'square', now + 0.12, 860, 0.075);
        makeTone(860, 0.34, 'triangle', now + 0.24, 1040, 0.14);
        makeTone(1040, 0.28, 'sine', now + 0.43, 1180, 0.11);
      }
    } catch (error) {
      console.warn('Não foi possível reproduzir o efeito sonoro.', error);
    }
  }
  function resultSoundFromGrades(grades, alreadyCorrect = 0) {
    if (!grades.length && !alreadyCorrect) return;
    const correct = alreadyCorrect + grades.filter(item => item.correct).length;
    const partial = grades.some(item => !item.correct && Number(item.score) >= 50);
    const total = alreadyCorrect + grades.length;
    if (total > 0 && correct === total) playResultSound('success');
    else if (correct > 0 || partial) playResultSound('partial');
    else playResultSound('wrong');
  }

  const api = async (url,options={}) => { const r=await fetch(url,{credentials:'same-origin',...options,headers:{'Content-Type':'application/json',...(options.headers||{})}}); const d=await r.json(); if(!r.ok) throw new Error(d.error||'Falha na operação.'); return d; };
  let lessons=[];
  let selectedActivity=null;
  const wordSearchBoards = new Map();
  function makeWordBoard(rawWords) {
    const words = rawWords.map(w=>String(w).toUpperCase().replace(/[^A-Z]/g,'')).filter(Boolean);
    const size = 15, grid = Array.from({length:size},()=>Array(size).fill(''));
    const dirs = [[0,1],[1,0],[1,1],[1,-1],[0,-1],[-1,0],[-1,1],[-1,-1]];
    words.slice().sort((a,b)=>b.length-a.length).forEach(word=>{
      let placed=false;
      for(let attempt=0;attempt<250&&!placed;attempt++){
        const [dr,dc]=dirs[Math.floor(Math.random()*dirs.length)];
        const row=Math.floor(Math.random()*size),col=Math.floor(Math.random()*size);
        const endRow=row+dr*(word.length-1),endCol=col+dc*(word.length-1);
        if(endRow<0||endRow>=size||endCol<0||endCol>=size)continue;
        let valid=true;
        for(let k=0;k<word.length;k++){const cell=grid[row+dr*k][col+dc*k];if(cell&&cell!==word[k]){valid=false;break;}}
        if(!valid)continue;
        for(let k=0;k<word.length;k++)grid[row+dr*k][col+dc*k]=word[k];
        placed=true;
      }
    });
    for(let r=0;r<size;r++)for(let c=0;c<size;c++)if(!grid[r][c])grid[r][c]='ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random()*26)];
    return {words,grid,selected:[],found:[]};
  }
  function expectedItems(gameType, payload) {
    if (gameType === 'listening') return payload?.data ? 1 : 0;
    if (gameType === 'crossword') return Array.isArray(payload?.entries) ? payload.entries.length : 0;
    return Array.isArray(payload) ? payload.length : 0;
  }
  function activityProgress() {
    let total = 0, completed = 0;
    lessons.forEach(lesson => {
      if (!lesson.games_released) return;
      Object.entries(lesson.games || {}).forEach(([gameType, payload]) => {
        const count = expectedItems(gameType, payload);
        if (!count) return;
        total += 1;
        const finished = new Set((lesson.gameProgress || [])
          .filter(item => item.game_type === gameType && item.correct)
          .map(item => Number(item.item_index)));
        if (Array.from({length: count}, (_, index) => index).every(index => finished.has(index))) completed += 1;
      });
    });
    return { total, completed, percent: total ? Math.round((completed / total) * 100) : 0 };
  }
  function renderActivityProgress() {
    const progress = activityProgress();
    const fill = document.getElementById('activityProgressFill');
    const percent = document.getElementById('activityProgressPercent');
    const count = document.getElementById('activityProgressCount');
    if (fill) fill.style.width = progress.percent + '%';
    if (percent) percent.textContent = progress.percent + '%';
    if (count) count.textContent = progress.completed + ' de ' + progress.total + ' atividades concluídas';
    const track = document.querySelector('.activity-progress-track');
    if (track) track.setAttribute('aria-valuenow', String(progress.percent));
  }
  function recordActivityItem(lessonId, gameType, itemIndex, correct, answer = '') {
    const lesson = lessons.find(item => String(item.id) === String(lessonId));
    if (!lesson) return;
    lesson.gameProgress = lesson.gameProgress || [];
    const existing = lesson.gameProgress.find(item =>
      item.game_type === gameType && Number(item.item_index) === Number(itemIndex) && item.correct
    );
    if (correct) {
      if (existing) {
        existing.answer = answer;
        existing.correct = true;
      } else {
        lesson.gameProgress.push({ game_type: gameType, item_index: Number(itemIndex), answer, correct: true });
      }
    }
    renderActivityProgress();
  }
  const updateStats = stats => {
    if (!stats) return;
    const xp = document.getElementById('xpCount'), answers = document.getElementById('answerCount');
    if (xp) xp.textContent = Number(stats.xp)||0;
    if (answers) answers.textContent = Number(stats.correct_answers)||0;
  };
  function buildCrossword(entries) {
    const size = 45, grid = Array.from({length:size},()=>Array(size).fill(''));
    const placed = [];
    const wordOf = entry => String(entry.word||'').toUpperCase().replace(/[^A-Z]/g,'');
    const fits = (word,row,col,dir) => {
      const dr=dir==='down'?1:0, dc=dir==='across'?1:0;
      if(row<0||col<0||row+dr*(word.length-1)>=size||col+dc*(word.length-1)>=size)return false;
      for(let i=0;i<word.length;i++){const cell=grid[row+dr*i][col+dc*i];if(cell&&cell!==word[i])return false;}
      return true;
    };
    entries.forEach((entry,index)=>{
      const word=wordOf(entry); if(!word)return;
      let candidate=null;
      if(index===0){candidate={row:10,col:Math.max(1,Math.floor((size-word.length)/2)),dir:'across'};}
      else {
        for(const existing of placed){
          if(candidate)break;
          const other=existing.word, dir=existing.dir==='across'?'down':'across';
          for(let a=0;a<other.length&&!candidate;a++)for(let b=0;b<word.length&&!candidate;b++){
            if(other[a]!==word[b])continue;
            const row=existing.row+(existing.dir==='down'?a:0)-(dir==='down'?b:0);
            const col=existing.col+(existing.dir==='across'?a:0)-(dir==='across'?b:0);
            if(fits(word,row,col,dir))candidate={row,col,dir};
          }
        }
      }
      if(!candidate){
        const row=1+index*2, col=Math.max(1,Math.floor((size-word.length)/2));
        candidate={row:Math.min(size-1,row),col,dir:'across'};
        if(!fits(word,candidate.row,candidate.col,candidate.dir))return;
      }
      const dr=candidate.dir==='down'?1:0, dc=candidate.dir==='across'?1:0;
      for(let i=0;i<word.length;i++)grid[candidate.row+dr*i][candidate.col+dc*i]=word[i];
      placed.push({...candidate,word,clue:entry.clue,sourceIndex:index});
    });
    const used=grid.map((row,r)=>row.map((value,col)=>value?{r,c:col}:null).filter(Boolean)).flat();
    if(!used.length)return {size,grid:[],entries:[]};
    const minR=Math.min(...used.map(x=>x.r)),maxR=Math.max(...used.map(x=>x.r));
    const minC=Math.min(...used.map(x=>x.c)),maxC=Math.max(...used.map(x=>x.c));
    const trimmed=grid.slice(minR,maxR+1).map(row=>row.slice(minC,maxC+1));
    const cells=placed.map(item=>{
      const dr=item.dir==='down'?1:0,dc=item.dir==='across'?1:0;
      return {...item,row:item.row-minR,col:item.col-minC,positions:Array.from({length:item.word.length},(_,i)=>[item.row-minR+dr*i,item.col-minC+dc*i])};
    });
    const numbers={}; let number=1;
    cells.sort((a,b)=>a.row-b.row||a.col-b.col).forEach(item=>{const key=item.row+'-'+item.col;if(!numbers[key])numbers[key]=number++;item.number=numbers[key];});
    return {rows:trimmed.length,cols:trimmed[0].length,grid:trimmed,entries:cells};
  }

  function gameMarkup(lesson,type,payload) {
    if(type==='listening') return `<div class="custom-game-card"><h3>6. Listening</h3><div class="custom-task"><audio class="custom-listening-audio" controls preload="metadata" src="data:${esc(payload.type||'audio/webm')};base64,${payload.data||''}"></audio><label class="custom-audio-speed">Velocidade <select data-audio-speed><option value="1">Normal</option><option value="0.85">0,85x</option><option value="0.7">0,7x</option><option value="0.5">0,5x</option></select></label><textarea class="custom-answer" placeholder="Escreva em inglês o que você ouviu"></textarea><div class="custom-feedback" aria-live="polite"></div></div><button type="button" class="custom-activity-submit" data-check-activity data-game-type="listening" data-lesson="${lesson.id}">Corrigir</button></div>`;
    if(type==='word_search') { const board=makeWordBoard(payload.words||[]); wordSearchBoards.set(lesson.id,board); const grid=board.grid.map((row,r)=>row.map((letter,c)=>`<button type="button" class="custom-word-cell" data-cell="${r*15+c}">${letter}</button>`).join('')).join(''); const hints=board.words.map((word,i)=>`<span class="custom-word-hint" data-hint="${i}">Starts with ${word[0]} · ${word.length} letters</span>`).join(''); return `<div class="custom-game-card"><h3>7. Caça-palavras</h3><p>Find the words in the grid. Click the letters in order, then check your selection.</p><div class="custom-word-grid">${grid}</div><div class="custom-word-hints">${hints}</div><p class="custom-selection" data-selection>Selection: —</p><button data-check-board data-lesson="${lesson.id}" type="button">Check selection</button> <button data-clear-board type="button" class="secondary">Clear</button><small class="custom-feedback"></small></div>`; }
    if(type==='crossword') {
      const board=buildCrossword(payload.entries||[]);
      if(!board.entries.length)return '';
      const starts={};
      board.entries.forEach(entry=>{starts[entry.row+'-'+entry.col]=entry.number;});
      const cells=board.grid.map((row,r)=>row.map((letter,col)=>{
        if(!letter)return '<span class="custom-crossword-empty"></span>';
        const key=r+'-'+col, number=starts[key];
        return `<label class="custom-crossword-square">${number?`<small>${number}</small>`:''}<input aria-label="Letra ${r+1}, ${col+1}" maxlength="1" autocomplete="off" autocapitalize="characters" data-crossword-cell="${key}"></label>`;
      }).join('')).join('');
      const clues=board.entries.slice().sort((a,b)=>a.number-b.number).map(entry=>`<p class="custom-crossword-hint" role="button" tabindex="0" data-crossword-start="${entry.row}-${entry.col}" data-crossword-direction="${entry.dir}"><b>${entry.number}.</b> ${esc(entry.clue)}</p>`).join('');
      return `<div class="custom-game-card custom-crossword-game"><div class="custom-crossword-board" style="--crossword-columns:${board.cols}">${cells}</div><div class="custom-crossword-list">${clues}</div><button type="button" class="custom-crossword-submit" data-check-crossword data-lesson="${lesson.id}" data-entries="${esc(JSON.stringify(board.entries.map(entry=>({number:entry.number,sourceIndex:entry.sourceIndex,positions:entry.positions,word:entry.word}))))}">Corrigir</button><div class="custom-feedback" data-crossword-feedback aria-live="polite"></div></div>`;
    }


    const items=Array.isArray(payload)?payload:[];
    if(!items.length)return '';
    const body=items.map((item,i)=>{
      if(type==='translate' && item.grading==='ai_translation')return `<div class="custom-task"><p><b>${i+1}.</b> ${esc(item.prompt)}</p><input class="custom-answer" placeholder="Digite a tradução em português" autocomplete="off"><div class="custom-feedback" aria-live="polite"></div></div>`;
      if(type==='create_sentence' && Array.isArray(item.words))return `<div class="custom-task"><p><b>${i+1}.</b> Crie uma frase em inglês usando todas estas palavras:</p><div class="custom-chips">${(item.words||[]).map(word=>'<span>'+esc(word)+'</span>').join(' ')}</div><input class="custom-answer" placeholder="Escreva sua frase em inglês" autocomplete="off"><div class="custom-feedback" aria-live="polite"></div></div>`;
      if(type==='create_sentence')return `<div class="custom-task"><p><b>${i+1}.</b> ${esc(item.prompt||'Create a sentence')}</p><input class="custom-answer" placeholder="Your answer"><button data-check-text data-lesson="${lesson.id}" data-type="create_sentence" data-index="${i}" data-answer="${esc(item.answer||'')}" type="button">Check</button><small class="custom-feedback"></small></div>`;
      if(type==='unscramble'){const words=String(item.sentence).split(/\s+/),shuffled=words.slice().sort(()=>Math.random()-.5);if(shuffled.join(' ')===words.join(' '))shuffled.reverse();const saved=(lesson.gameProgress||[]).filter(p=>p.game_type==='unscramble'&&Number(p.item_index)===i&&p.correct).slice(-1)[0];return `<div class="custom-task custom-task-unscramble"><b class="custom-task-number">${i+1}.</b><div class="custom-chips">${shuffled.map(w=>'<button type="button" class="word-chip" data-unscramble-word>'+esc(w)+'</button>').join(' ')}</div><input class="custom-answer" placeholder="Sua frase em inglês" autocomplete="off" value="${esc(saved?.answer||'')}" ${saved?'disabled':''}><div class="custom-feedback" aria-live="polite">${saved?'<strong>Resposta correta salva!</strong>':''}</div></div>`;}
      if(type==='match_words')return `<div class="custom-task"><p>${i+1}. ${esc(item.word)}</p><select class="custom-answer"><option value="">Choose the translation</option>${items.map(v=>`<option value="${esc(v.meaning)}">${esc(v.meaning)}</option>`).join('')}</select><button data-check-text data-lesson="${lesson.id}" data-type="${type}" data-index="${i}" data-answer="${esc(item.meaning)}" type="button">Check</button><small class="custom-feedback"></small></div>`;
      if(type==='grammar_quiz' && Array.isArray(item.choices))return `<div class="custom-task"><p><b>${i+1}.</b> ${esc(item.prompt)}</p><select class="custom-answer"><option value="">Choose an answer</option>${item.choices.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select><button data-check-text data-lesson="${lesson.id}" data-type="grammar_quiz" data-index="${i}" data-answer="${esc(item.answer)}" type="button">Check</button><small class="custom-feedback"></small></div>`;
      if(type==='grammar_quiz')return `<div class="custom-task"><p><b>${i+1}.</b> ${esc(item.prompt)}</p><input class="custom-answer" placeholder="Complete a frase em inglês" autocomplete="off"><div class="custom-feedback" aria-live="polite"></div></div>`;
      return '';
    }).join('');
    return `<div class="custom-game-card"><h3>${types.find(t=>t[0]===type)[1]}</h3>${body}<button type="button" class="custom-activity-submit" data-check-activity data-game-type="${type}" data-lesson="${lesson.id}">Corrigir</button></div>`;
  }
  root.addEventListener('click', (event) => {
    const choice = event.target.closest('[data-select-activity]');
    if (!choice) return;
    const [lessonIndex, type] = choice.dataset.selectActivity.split('|');
    selectedActivity = { lessonIndex: Number(lessonIndex), type };
    render();
  });
  function render(){
    if(!lessons.length){
      root.innerHTML='<p class="custom-empty-note">Nenhum desafio foi liberado pelo professor ainda.</p>';
      panel.innerHTML='<div class="custom-play-empty"><h3>Seus desafios aparecerão aqui</h3><p>Quando o professor liberar jogos, você poderá começar por esta área.</p></div>';
      return;
    }
    // Mostra somente as lições cujos jogos foram liberados pelo professor.
    // Lições sem liberação e liberações antigas ficam totalmente ocultas no menu.
    const availableByLesson = lessons
      .filter(lesson => lesson.games_released)
      .map((lesson) => ({
        lesson,
        games: lesson.games || {},
        available: types.filter(([type]) => lesson.games?.[type])
      }))
      .filter(item => item.available.length > 0);
    if (!availableByLesson.length) {
      selectedActivity = null;
      root.innerHTML = '<p class="custom-empty-note">Nenhum jogo foi liberado pelo professor ainda.</p>';
      panel.innerHTML = '<div class="custom-play-empty"><h3>Seus desafios aparecerão aqui</h3><p>Quando o professor liberar jogos, você poderá começar por esta área.</p></div>';
      renderActivityProgress();
      return;
    }
    const firstAvailable = availableByLesson.findIndex(item => item.available.length);
    if (!selectedActivity && firstAvailable >= 0) selectedActivity = { lessonIndex: firstAvailable, type: availableByLesson[firstAvailable].available[0][0] };
    if (selectedActivity && !availableByLesson[selectedActivity.lessonIndex]?.available.some(([type]) => type === selectedActivity.type)) selectedActivity = firstAvailable >= 0 ? { lessonIndex: firstAvailable, type: availableByLesson[firstAvailable].available[0][0] } : null;
    const icons = {translate:['Aa','icon-purple'],create_sentence:['☰','icon-green'],unscramble:['↔','icon-orange'],grammar_quiz:['?','icon-orange'],listening:['♫','icon-green'],crossword:['▦','icon-purple'],word_search:['⌕','icon-purple']};
    const menu = availableByLesson.map(({lesson,available}, lessonIndex) => {
      const heading = `<div class="custom-menu-lesson-heading"><span>AULA ${Number(lesson.lesson_number)||1}</span><strong>${esc(lesson.title)}</strong></div>`;
      const buttons = available.map(([type,label]) => {
        const [icon,iconClass] = icons[type] || ['✦','icon-purple'];
        const active = selectedActivity?.lessonIndex===lessonIndex&&selectedActivity?.type===type;
        return `<button class="game-card custom-game-choice ${active?'active':''}" type="button" data-select-activity="${lessonIndex}|${type}"><span class="game-icon ${iconClass}">${icon}</span><span class="game-info"><strong>${esc(label.replace(/^\d+\. /,''))}</strong><small> ${esc(lesson.title)}</small></span><span class="game-arrow" aria-hidden="true">↗</span></button>`;
      }).join('');
      return `<div class="custom-menu-lesson">${heading}${buttons || '<p class="custom-empty-note">Nenhuma atividade disponível.</p>'}</div>`;
    }).join('');
    root.innerHTML = menu;
    renderActivityProgress();
    const selected = selectedActivity ? availableByLesson[selectedActivity.lessonIndex] : null;
    const activityInstructions = {translate:'Traduza as frases para português.',create_sentence:'Crie uma frase usando as palavras apresentadas.',unscramble:'Organize as palavras para formar uma frase.',grammar_quiz:'Complete as frases com a palavra correta.',listening:'Ouça o áudio e escreva o que você entendeu.',crossword:'Preencha a grade com as palavras usando as dicas abaixo.'};
    const instruction = activityInstructions[selectedActivity?.type] || 'Complete a atividade.';
    panel.innerHTML = selected ? `<div class="custom-play-content"><span class="custom-play-eyebrow">${esc(instruction)}</span>${gameMarkup(selected.lesson,selectedActivity.type,selected.games[selectedActivity.type])}</div>` : '<div class="custom-play-empty"><h3>Escolha um desafio</h3><p>Selecione um jogo na lista para começar.</p></div>';

    panel.querySelectorAll('[data-check-text]').forEach(btn=>btn.addEventListener('click',async()=>{const task=btn.closest('.custom-task'),input=task.querySelector('.custom-answer'),feedback=task.querySelector('.custom-feedback'),value=input.value,answer=btn.dataset.answer,correct=norm(value)===norm(answer);feedback.textContent=correct?'Well done! Correct answer.':'Not quite. Expected answer: '+answer;feedback.className='custom-feedback '+(correct?'is-correct':'is-wrong');playResultSound(correct?'success':'wrong');try{const saved=await api('../api/games/custom-attempt',{method:'POST',body:JSON.stringify({lessonId:btn.dataset.lesson,gameType:btn.dataset.type,itemIndex:Number(btn.dataset.index),answer:value,correct})});updateStats(saved.stats);recordActivityItem(btn.dataset.lesson,btn.dataset.type,Number(btn.dataset.index),correct);}catch(e){console.warn(e);}}));
    panel.querySelectorAll('[data-unscramble-word]').forEach(word=>word.addEventListener('click',()=>{const input=word.closest('.custom-task').querySelector('.custom-answer');input.value=(input.value.trim()+' '+word.textContent).trim();word.disabled=true;input.focus();}));
    panel.querySelectorAll('[data-audio-speed]').forEach(select=>select.addEventListener('change',()=>{const audio=select.closest('.custom-game-card').querySelector('audio');if(audio)audio.playbackRate=Number(select.value)||1;}));
    panel.querySelectorAll('[data-check-activity]').forEach(btn=>btn.addEventListener('click',async()=>{
      const card=btn.closest('.custom-game-card'),type=btn.dataset.gameType,lessonId=btn.dataset.lesson;
      const tasks=[...card.querySelectorAll('.custom-task')];
      if(!tasks.length)return;
      btn.disabled=true;btn.textContent='Corrigindo...';
      let completed=0,failed=false,gradedResults=[],alreadyCorrect=0;
      for(let index=0;index<tasks.length;index++){
        const task=tasks[index],input=task.querySelector('.custom-answer'),feedback=task.querySelector('.custom-feedback');
        if(input?.disabled) { completed++; alreadyCorrect++; continue; }
        const value=input?.value?.trim()||'';
        if(!value){
          if(feedback){feedback.textContent='Responda esta questão antes de corrigir.';feedback.className='custom-feedback is-wrong';}
          continue;
        }
        if(feedback){feedback.textContent='Avaliando sua resposta...';feedback.className='custom-feedback';}
        try{
          const result=type==='translate'
            ? await api('../api/games/translate-check',{method:'POST',body:JSON.stringify({lessonId,itemIndex:index,answer:value})})
            : await api('../api/games/ai-check',{method:'POST',body:JSON.stringify({lessonId,gameType:type,itemIndex:index,answer:value})});
          const grade=result.grade||{};
          gradedResults.push({correct:Boolean(grade.correct),score:Number(grade.score)||0});
          const correctAnswer=type==='translate'?grade.correctedTranslation:grade.correctedAnswer;
          const details='<strong>'+esc(grade.status||'Resultado')+' · '+Number(grade.score||0)+'/100</strong><p>'+esc(grade.feedback||'')+'</p>'+(correctAnswer?'<p><b>Resposta sugerida:</b> '+esc(correctAnswer)+'</p>':'')+(grade.explanation?'<p><b>Explicação:</b> '+esc(grade.explanation)+'</p>':'')+(grade.spellingNotes?'<p><b>Grafia:</b> '+esc(grade.spellingNotes)+'</p>':'')+(grade.punctuationNotes?'<p><b>Pontuação:</b> '+esc(grade.punctuationNotes)+'</p>':'');
          if(feedback){feedback.innerHTML=details;feedback.className='custom-feedback '+(grade.correct?'is-correct':Number(grade.score)>=50?'is-partial':'is-wrong');}
          if(input && grade.correct) input.disabled=true;
          if(input && !grade.correct) input.value='';
          updateStats(result.stats);
          if(grade.correct) recordActivityItem(lessonId,type,index,true,value);
          completed++;
        }catch(error){
          failed=true;
          if(feedback){feedback.textContent=error.message||'Não foi possível corrigir agora. Tente novamente.';feedback.className='custom-feedback is-wrong';}
        }
      }
      resultSoundFromGrades(gradedResults, alreadyCorrect);
      const hasPending=[...card.querySelectorAll('.custom-task .custom-answer')].some(input=>!input.disabled);
      if(failed||hasPending){btn.disabled=false;btn.textContent=completed?'Corrigir novamente':'Corrigir';}
      else if(completed){btn.textContent='Atividade concluída';}
    }));
    panel.querySelectorAll('[data-crossword-start]').forEach(hint=>{
      const focusStart=()=>{const input=panel.querySelector('[data-crossword-cell="'+hint.dataset.crosswordStart+'"]');if(input){input.dataset.activeDirection=hint.dataset.crosswordDirection;input.focus();}};
      hint.addEventListener('click',focusStart);
      hint.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();focusStart();}});
    });
    panel.querySelectorAll('.custom-crossword-game').forEach(card=>{
      const entries=JSON.parse(card.querySelector('[data-check-crossword]').dataset.entries||'[]');
      let activeEntry=null;
      const chooseEntry=(cell)=>{
        const key=cell.dataset.crosswordCell;
        const candidates=entries.filter(entry=>entry.positions.some(([r,c])=>r+'-'+c===key));
        if(!candidates.length)return;
        if(candidates.length===1)activeEntry=candidates[0];
        else {
          const preferred=cell.dataset.activeDirection||'across';
          activeEntry=candidates.find(entry=>(entry.positions[1]?.[0]===entry.positions[0]?.[0]?'across':'down')===preferred)||candidates[0];
        }
        card.querySelectorAll('[data-crossword-cell]').forEach(input=>input.classList.remove('is-active-word'));
        activeEntry.positions.forEach(([r,c])=>card.querySelector('[data-crossword-cell="'+r+'-'+c+'"]')?.classList.add('is-active-word'));
        cell.dataset.activeDirection=activeEntry.positions[1]?.[0]===activeEntry.positions[0]?.[0]?'across':'down';
      };
      const focusEntry=(entry)=>{
        if(!entry)return;
        activeEntry=entry;
        const first=entry.positions.map(([r,c])=>card.querySelector('[data-crossword-cell="'+r+'-'+c+'"]')).find(input=>input&&!input.value);
        const target=first||card.querySelector('[data-crossword-cell="'+entry.positions[0].join('-')+'"]');
        if(target){chooseEntry(target);target.focus();}
      };
      card.querySelectorAll('[data-crossword-start]').forEach(hint=>{
        const focusStart=()=>{const [r,c]=hint.dataset.crosswordStart.split('-').map(Number);const entry=entries.find(item=>item.row===r&&item.col===c&&((item.positions[1]?.[0]===r?'across':'down')===hint.dataset.crosswordDirection));focusEntry(entry);};
        hint.addEventListener('click',focusStart);
        hint.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();focusStart();}});
      });
      card.querySelectorAll('[data-crossword-cell]').forEach(input=>{
        input.addEventListener('click',()=>chooseEntry(input));
        input.addEventListener('focus',()=>{if(!activeEntry)chooseEntry(input);});
        input.addEventListener('keydown',event=>{
          if(event.key==='Enter'){
            event.preventDefault();
            const current=entries.indexOf(activeEntry),next=entries[(current+1)%entries.length];
            focusEntry(next);return;
          }
          if(event.key==='Backspace'){
            event.preventDefault();
            if(!activeEntry){chooseEntry(input);}
            const index=activeEntry?.positions.findIndex(([r,c])=>r+'-'+c===input.dataset.crosswordCell)??-1;
            if(index>=0){input.value='';const prev=activeEntry.positions[index-1];if(prev)card.querySelector('[data-crossword-cell="'+prev.join('-')+'"]')?.focus();}
            return;
          }
          if(event.key.length===1&&/[a-zA-Z]/.test(event.key)){
            event.preventDefault();
            if(!activeEntry)chooseEntry(input);
            const index=activeEntry?.positions.findIndex(([r,c])=>r+'-'+c===input.dataset.crosswordCell)??-1;
            if(index<0)return;
            input.value=event.key.toUpperCase();
            const next=activeEntry.positions[index+1];
            if(next)card.querySelector('[data-crossword-cell="'+next.join('-')+'"]')?.focus();
          }
        });
      });
    });
    panel.querySelectorAll('[data-check-crossword]').forEach(btn=>btn.addEventListener('click',async()=>{
      const card=btn.closest('.custom-crossword-game'),feedback=card.querySelector('[data-crossword-feedback]');
      const entries=JSON.parse(btn.dataset.entries||'[]');
      const answers=entries.map(entry=>({entry,value:entry.positions.map(([r,c])=>card.querySelector('[data-crossword-cell="'+r+'-'+c+'"]')?.value||'').join('')}));
      if(answers.some(item=>!item.value.trim())){feedback.textContent='Preencha todas as palavras antes de corrigir.';feedback.className='custom-feedback is-wrong';return;}
      btn.disabled=true;btn.textContent='Corrigindo...';feedback.textContent='Conferindo as palavras...';feedback.className='custom-feedback';
      try{
        const results=await Promise.all(answers.map(({entry,value})=>api('../api/games/ai-check',{method:'POST',body:JSON.stringify({lessonId:btn.dataset.lesson,gameType:'crossword',itemIndex:Number(entry.sourceIndex),answer:value})})));
        results.forEach((result,index)=>recordActivityItem(btn.dataset.lesson,'crossword',Number(answers[index].entry.sourceIndex),Boolean(result.grade?.correct)));
        const lines=results.map((result,index)=>{const grade=result.grade||{};return '<p><b>'+answers[index].entry.number+'. '+esc(grade.status||'Resultado')+' · '+Number(grade.score||0)+'/100</b> '+esc(grade.feedback||'')+'</p>';});
        const allCorrect=results.every(result=>result.grade?.correct);
        resultSoundFromGrades(results.map(result=>({correct:Boolean(result.grade?.correct),score:Number(result.grade?.score)||0})));
        feedback.innerHTML=lines.join('');feedback.className='custom-feedback '+(allCorrect?'is-correct':'is-partial');
        if(allCorrect)card.querySelectorAll('[data-crossword-cell]').forEach(input=>input.disabled=true);
        btn.textContent='Corrigido';updateStats(results[results.length-1]?.stats);
      }catch(error){feedback.textContent=error.message||'Não foi possível corrigir agora. Tente novamente.';feedback.className='custom-feedback is-wrong';btn.disabled=false;btn.textContent='Tentar novamente';}
    }));
    panel.querySelectorAll('[data-check-translation]').forEach(btn=>btn.addEventListener('click',async()=>{
      const task=btn.closest('.custom-task'),input=task.querySelector('.custom-answer'),feedback=task.querySelector('.custom-feedback'),value=input.value.trim();
      if(!value){feedback.textContent='Escreva sua tradução antes de enviar.';feedback.className='custom-feedback is-wrong';return;}
      btn.disabled=true;btn.textContent='Analisando...';feedback.textContent='A IA está avaliando o significado e a escrita da sua tradução.';feedback.className='custom-feedback';
      try{
        const result=await api('../api/games/translate-check',{method:'POST',body:JSON.stringify({lessonId:btn.dataset.lesson,itemIndex:Number(btn.dataset.index),answer:value})});
        const grade=result.grade||{};
        const notes=[];
        if(grade.spellingNotes)notes.push('<p><b>Grafia:</b> '+esc(grade.spellingNotes)+'</p>');
        if(grade.punctuationNotes)notes.push('<p><b>Pontuação:</b> '+esc(grade.punctuationNotes)+'</p>');
        feedback.innerHTML='<strong>'+esc(grade.status||'Resultado')+' · '+Number(grade.score||0)+'/100</strong><p>'+esc(grade.feedback||'')+'</p><p><b>Uma forma correta:</b> '+esc(grade.correctedTranslation||'')+'</p><p><b>Explicação:</b> '+esc(grade.explanation||'')+'</p>'+notes.join('');
        feedback.className='custom-feedback '+(grade.correct?'is-correct':(Number(grade.score)>=50?'is-partial':'is-wrong'));
        input.disabled=true;btn.textContent='Resposta corrigida';updateStats(result.stats);recordActivityItem(btn.dataset.lesson,'translate',Number(btn.dataset.index),Boolean(grade.correct));
      }catch(error){feedback.textContent=error.message||'Não foi possível corrigir agora. Tente novamente.';feedback.className='custom-feedback is-wrong';btn.disabled=false;btn.textContent='Tentar novamente';}
    }));
    panel.querySelectorAll('.custom-word-grid').forEach(grid=>grid.querySelectorAll('[data-cell]').forEach(cell=>cell.addEventListener('click',()=>{const card=grid.closest('.custom-game-card'),lessonId=card.querySelector('[data-check-board]').dataset.lesson,board=wordSearchBoards.get(lessonId),index=Number(cell.dataset.cell);if(cell.classList.contains('selected')){board.selected=board.selected.filter(v=>v!==index);cell.classList.remove('selected');}else if(board.selected.length<12){board.selected.push(index);cell.classList.add('selected');}card.querySelector('[data-selection]').textContent='Seleção: '+board.selected.map(v=>board.grid[Math.floor(v/15)][v%15]).join('');})));
    panel.querySelectorAll('[data-clear-board]').forEach(btn=>btn.addEventListener('click',()=>{const card=btn.closest('.custom-game-card'),board=wordSearchBoards.get(card.querySelector('[data-check-board]').dataset.lesson);board.selected=[];card.querySelectorAll('.custom-word-cell').forEach(c=>c.classList.remove('selected'));card.querySelector('[data-selection]').textContent='Selection: —';}));
    panel.querySelectorAll('[data-check-board]').forEach(btn=>btn.addEventListener('click',async()=>{const card=btn.closest('.custom-game-card'),board=wordSearchBoards.get(btn.dataset.lesson),value=board.selected.map(v=>board.grid[Math.floor(v/15)][v%15]).join(''),reverse=value.split('').reverse().join(''),index=board.words.findIndex((word,i)=>(word===value||word===reverse)&&!board.found.includes(i)),correct=index>=0,feedback=card.querySelector('.custom-feedback');feedback.textContent=correct?'Word found: '+board.words[index]:'That sequence is not a word. Try again.';feedback.className='custom-feedback '+(correct?'is-correct':'is-wrong');playResultSound(correct?'success':'wrong');if(correct){board.found.push(index);card.querySelector('[data-hint="'+index+'"]').classList.add('found');}try{const saved=await api('../api/games/custom-attempt',{method:'POST',body:JSON.stringify({lessonId:btn.dataset.lesson,gameType:'word_search',itemIndex:index>=0?index:0,answer:value,correct})});updateStats(saved.stats);}catch(e){console.warn(e);}board.selected=[];card.querySelectorAll('.custom-word-cell').forEach(c=>c.classList.remove('selected'));card.querySelector('[data-selection]').textContent='Selection: —';}));
  }
  const loadingScreen = document.getElementById('activity-loading-screen');
  const loadingVideo = document.getElementById('loading-animation-video');
  function showLoading(){
    if (loadingScreen) {
      loadingScreen.classList.remove('is-hidden');
      loadingScreen.setAttribute('aria-hidden','false');
    }
    if (loadingVideo) {
      loadingVideo.pause();
      loadingVideo.removeAttribute('src');
      loadingVideo.hidden = true;
      loadingVideo.load();
    }
    const image = document.getElementById('loading-animation-image');
    if (image) { image.removeAttribute('src'); image.hidden = true; }
  }
  function finishLoading(){
    if (loadingVideo) {
      loadingVideo.pause();
      loadingVideo.removeAttribute('src');
      loadingVideo.load();
      loadingVideo.hidden = true;
    }
    if(loadingScreen){ loadingScreen.classList.add('is-hidden'); loadingScreen.setAttribute('aria-hidden','true'); }
  }
  async function loadLoadingAnimation(){
    const animationData = await api('../api/loading-animations/active');
    const animation = animationData.animation;
    if (!animation?.data) return;
    const animationImage = document.getElementById('loading-animation-image');
    const animationVideo = document.getElementById('loading-animation-video');
    if (String(animation.type || '').startsWith('video/') && animationVideo) {
      animationVideo.hidden = false;
      animationVideo.src = animation.data;
      animationVideo.load();
      await new Promise(resolve => {
        if (animationVideo.readyState >= 2) return resolve();
        const done = () => { cleanup(); resolve(); };
        const cleanup = () => {
          animationVideo.removeEventListener('loadeddata', done);
          animationVideo.removeEventListener('canplay', done);
          animationVideo.removeEventListener('error', done);
          clearTimeout(timeout);
        };
        const timeout = setTimeout(done, 5000);
        animationVideo.addEventListener('loadeddata', done, { once: true });
        animationVideo.addEventListener('canplay', done, { once: true });
        animationVideo.addEventListener('error', done, { once: true });
      });
      try { await animationVideo.play(); } catch (error) { console.warn('O navegador não iniciou o vídeo automaticamente.', error); }
    } else if (animationImage) {
      animationImage.src = animation.data;
      animationImage.hidden = false;
    }
  }
  async function init(){
    showLoading();
    const animationPromise = loadLoadingAnimation().catch(error => {
      console.warn('Não foi possível carregar a animação de espera.', error);
    });
    try{
      const data = await api('../api/games/content');
      await animationPromise;
      lessons=data.lessons||[];
      render();
      finishLoading();
    }catch(error){
      await animationPromise;
      root.innerHTML='<p class="custom-empty">Não foi possível carregar suas atividades: '+esc(error.message)+'</p>';
      finishLoading();
    }
  }
  init();
})();