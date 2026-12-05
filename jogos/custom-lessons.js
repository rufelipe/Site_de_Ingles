(() => {
  const root = document.getElementById('assigned-lessons-list');
  if (!root) return;
  const types = [['translate','1. Translate'],['create_sentence','2. Create a Sentence'],['unscramble','3. Unscramble'],['match_words','4. Match the Words'],['grammar_quiz','5. Grammar Quiz'],['listening','6. Listening'],['word_search','7. Caça-palavras']];
  const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = v => String(v||'').trim().toLocaleLowerCase('pt-BR').replace(/[.!?]+$/,'').replace(/\s+/g,' ');
  const api = async (url,options={}) => { const r=await fetch(url,{credentials:'same-origin',...options,headers:{'Content-Type':'application/json',...(options.headers||{})}}); const d=await r.json(); if(!r.ok) throw new Error(d.error||'Falha na operação.'); return d; };
  let lessons=[];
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
  const updateStats = stats => {
    if (!stats) return;
    const xp = document.getElementById('xpCount'), answers = document.getElementById('answerCount');
    if (xp) xp.textContent = Number(stats.xp)||0;
    if (answers) answers.textContent = Number(stats.correct_answers)||0;
  };
  function gameMarkup(lesson,type,payload) {
    if(type==='listening') return `<div class="custom-game-card"><h3>6. Listening</h3><p>Ouça o texto e escreva o que conseguiu compreender.</p><button class="custom-play-audio" data-text="${esc(payload.text)}" type="button">▶ Ouvir texto</button><textarea class="custom-answer" placeholder="Escreva o que você ouviu"></textarea><button data-check-listening data-lesson="${lesson.id}" type="button">Conferir</button><span class="custom-feedback"></span></div>`;
    if(type==='word_search') { const board=makeWordBoard(payload.words||[]); wordSearchBoards.set(lesson.id,board); const grid=board.grid.map((row,r)=>row.map((letter,c)=>`<button type="button" class="custom-word-cell" data-cell="${r*15+c}">${letter}</button>`).join('')).join(''); const hints=board.words.map((word,i)=>`<span class="custom-word-hint" data-hint="${i}">Começa com ${word[0]} · ${word.length} letras</span>`).join(''); return `<div class="custom-game-card"><h3>7. Caça-palavras</h3><p>Encontre as palavras na grade. Clique nas letras na sequência e confira sua seleção.</p><div class="custom-word-grid">${grid}</div><div class="custom-word-hints">${hints}</div><p class="custom-selection" data-selection>Seleção: —</p><button data-check-board data-lesson="${lesson.id}" type="button">Conferir seleção</button> <button data-clear-board type="button" class="secondary">Limpar</button><small class="custom-feedback"></small></div>`; }
    const items=Array.isArray(payload)?payload:[];
    if(!items.length)return '';
    const body=items.map((item,i)=>{
      if(type==='translate'||type==='create_sentence')return `<div class="custom-task"><p><b>${i+1}.</b> ${esc(item.prompt)}</p><input class="custom-answer" placeholder="Sua resposta"><button data-check-text data-lesson="${lesson.id}" data-type="${type}" data-index="${i}" data-answer="${esc(item.answer)}" type="button">Conferir</button><small class="custom-feedback"></small></div>`;
      if(type==='unscramble'){const words=String(item.sentence).split(/\s+/),shuffled=words.slice().sort(()=>Math.random()-.5);return `<div class="custom-task"><p><b>${i+1}.</b> Organize as palavras:</p><div class="custom-chips">${shuffled.map(w=>'<span>'+esc(w)+'</span>').join(' ')}</div><input class="custom-answer" placeholder="Digite a frase na ordem correta"><button data-check-text data-lesson="${lesson.id}" data-type="${type}" data-index="${i}" data-answer="${esc(item.sentence)}" type="button">Conferir</button><small class="custom-feedback"></small></div>`;}
      if(type==='match_words')return `<div class="custom-task"><p>${i+1}. ${esc(item.word)}</p><select class="custom-answer"><option value="">Selecione a tradução</option>${items.map(v=>`<option value="${esc(v.meaning)}">${esc(v.meaning)}</option>`).join('')}</select><button data-check-text data-lesson="${lesson.id}" data-type="${type}" data-index="${i}" data-answer="${esc(item.meaning)}" type="button">Conferir</button><small class="custom-feedback"></small></div>`;
      if(type==='grammar_quiz')return `<div class="custom-task"><p><b>${i+1}.</b> ${esc(item.prompt)}</p><select class="custom-answer"><option value="">Escolha uma alternativa</option>${(item.choices||[]).map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select><button data-check-text data-lesson="${lesson.id}" data-type="${type}" data-index="${i}" data-answer="${esc(item.answer)}" type="button">Conferir</button><small class="custom-feedback"></small><small>${esc(item.explanation||'')}</small></div>`;
      return '';
    }).join('');
    return `<div class="custom-game-card"><h3>${types.find(t=>t[0]===type)[1]}</h3>${body}</div>`;
  }
  function render(){
    if(!lessons.length){root.innerHTML='<p class="custom-empty">Você ainda não recebeu aulas com jogos personalizados.</p>';return;}
    root.innerHTML=lessons.map(lesson=>{const games=lesson.games||{},available=types.filter(([type])=>games[type]);if(!lesson.games_released)return `<article class="custom-lesson learner-locked"><header><div><span class="eyebrow">AULA ${Number(lesson.lesson_number)||1}</span><h3>${esc(lesson.title)}</h3><p>${esc(lesson.description||'')}</p></div><span class="custom-level">${esc(lesson.level||'')}</span></header><p class="learner-locked-message">🔒 Os jogos desta aula ainda não foram liberados pelo professor.</p></article>`;return `<article class="custom-lesson"><header><div><span class="eyebrow">AULA ${Number(lesson.lesson_number)||1}</span><h3>${esc(lesson.title)}</h3><p>${esc(lesson.description||'')}</p></div><span class="custom-level">${esc(lesson.level||'')}</span></header><p class="custom-progress">Acertos registrados: ${(lesson.gameProgress||[]).filter(item=>item.correct).length}</p>${available.length?available.map(([type])=>gameMarkup(lesson,type,games[type])).join(''):'<p>O professor ainda não adicionou jogos a esta aula.</p>'}</article>`;}).join('');
    root.querySelectorAll('[data-check-text]').forEach(btn=>btn.addEventListener('click',async()=>{const task=btn.closest('.custom-task'),input=task.querySelector('.custom-answer'),feedback=task.querySelector('.custom-feedback'),value=input.value,answer=btn.dataset.answer,correct=norm(value)===norm(answer);feedback.textContent=correct?'Muito bem! Resposta correta.':'Ainda não. Resposta esperada: '+answer;feedback.className='custom-feedback '+(correct?'is-correct':'is-wrong');try{const saved=await api('../api/games/custom-attempt',{method:'POST',body:JSON.stringify({lessonId:btn.dataset.lesson,gameType:btn.dataset.type,itemIndex:Number(btn.dataset.index),answer:value,correct})});updateStats(saved.stats);}catch(e){console.warn(e);}}));
    root.querySelectorAll('[data-check-listening]').forEach(btn=>btn.addEventListener('click',async()=>{const card=btn.closest('.custom-game-card'),value=card.querySelector('textarea').value,expected=card.querySelector('.custom-play-audio').dataset.text,correct=norm(value)===norm(expected),feedback=card.querySelector('.custom-feedback');feedback.textContent=correct?'Muito bem!':'Continue praticando e tente novamente.';feedback.className='custom-feedback '+(correct?'is-correct':'is-wrong');try{const saved=await api('../api/games/custom-attempt',{method:'POST',body:JSON.stringify({lessonId:btn.dataset.lesson,gameType:'listening',itemIndex:0,answer:value,correct})});updateStats(saved.stats);}catch(e){console.warn(e);}}));
    root.querySelectorAll('.custom-play-audio').forEach(btn=>btn.addEventListener('click',()=>{if(!('speechSynthesis'in window))return alert('Seu navegador não oferece leitura de áudio.');speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(btn.dataset.text);u.lang='en-US';speechSynthesis.speak(u);}));
    root.querySelectorAll('.custom-word-grid').forEach(grid=>grid.querySelectorAll('[data-cell]').forEach(cell=>cell.addEventListener('click',()=>{const card=grid.closest('.custom-game-card'),lessonId=card.querySelector('[data-check-board]').dataset.lesson,board=wordSearchBoards.get(lessonId),index=Number(cell.dataset.cell);if(cell.classList.contains('selected')){board.selected=board.selected.filter(v=>v!==index);cell.classList.remove('selected');}else if(board.selected.length<12){board.selected.push(index);cell.classList.add('selected');}card.querySelector('[data-selection]').textContent='Seleção: '+board.selected.map(v=>board.grid[Math.floor(v/15)][v%15]).join('');})));
    root.querySelectorAll('[data-clear-board]').forEach(btn=>btn.addEventListener('click',()=>{const card=btn.closest('.custom-game-card'),board=wordSearchBoards.get(card.querySelector('[data-check-board]').dataset.lesson);board.selected=[];card.querySelectorAll('.custom-word-cell').forEach(c=>c.classList.remove('selected'));card.querySelector('[data-selection]').textContent='Seleção: —';}));
    root.querySelectorAll('[data-check-board]').forEach(btn=>btn.addEventListener('click',async()=>{const card=btn.closest('.custom-game-card'),board=wordSearchBoards.get(btn.dataset.lesson),value=board.selected.map(v=>board.grid[Math.floor(v/12)][v%12]).join(''),reverse=value.split('').reverse().join(''),index=board.words.findIndex((word,i)=>(word===value||word===reverse)&&!board.found.includes(i)),correct=index>=0,feedback=card.querySelector('.custom-feedback');feedback.textContent=correct?'Palavra encontrada: '+board.words[index]:'Essa sequência não corresponde a uma palavra. Tente novamente.';feedback.className='custom-feedback '+(correct?'is-correct':'is-wrong');if(correct){board.found.push(index);card.querySelector('[data-hint="'+index+'"]').classList.add('found');}try{const saved=await api('../api/games/custom-attempt',{method:'POST',body:JSON.stringify({lessonId:btn.dataset.lesson,gameType:'word_search',itemIndex:index>=0?index:0,answer:value,correct})});updateStats(saved.stats);}catch(e){console.warn(e);}board.selected=[];card.querySelectorAll('.custom-word-cell').forEach(c=>c.classList.remove('selected'));card.querySelector('[data-selection]').textContent='Seleção: —';}));
  }
  async function init(){try{const data=await api('../api/games/content');lessons=data.lessons||[];render();}catch(error){root.innerHTML='<p class="custom-empty">Não foi possível carregar suas aulas: '+esc(error.message)+'</p>';}}
  init();
})();