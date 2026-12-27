(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const permissions = [['students', 'Alunos'], ['lessons', 'Lições'], ['reports', 'Relatórios']];
  let currentUser = null;
  let users = [];
  let lessons = [];
  let libraryLessons = [];
  let loadingAnimations = [];
  let currentListeningAudio = null;
  let listeningRecorder = null;
  let lessonHistory = [];
  let feedback = [];
  let notificationHistory = [];
  let notificationAudience = 'general';
  let tab = 'overview';
  let selectedStudent = '';
  let selectedGamesStudent = '';
  let studentSection = 'create';
  let selectedManagementStudent = '';
  let selectedGamesLesson = '';
  let activeGameSection = 'translate';
  let selectedProgress = [];
  let editingLessonId = '';
  let portal;
  const isAdmin = () => currentUser?.role === 'admin';
  const can = (permission) => isAdmin() || currentUser?.permissions?.includes(permission);

  function lockSubmit(form) {
    if (!form || form.dataset.submitting === 'true') return false;
    form.dataset.submitting = 'true';
    const button = form.querySelector('[type="submit"]');
    if (button) {
      button.dataset.originalLabel = button.textContent;
      button.disabled = true;
      button.textContent = 'Enviando...';
    }
    return true;
  }

  function unlockSubmit(form) {
    if (!form) return;
    delete form.dataset.submitting;
    const button = form.querySelector('[type="submit"]');
    if (button) {
      button.disabled = false;
      if (button.dataset.originalLabel !== undefined) {
        button.textContent = button.dataset.originalLabel;
        delete button.dataset.originalLabel;
      }
    }
  }

  async function loadData() {
    const requests = [
      schoolApi('/api/users'), schoolApi('/api/lessons'),
      schoolApi('/api/lesson-library')
    ];
    if (isAdmin()) requests.push(schoolApi('/api/feedback'));
    requests.push(schoolApi('/api/notifications').catch(() => ({ notifications: [] })));
    const results = await Promise.all(requests);
    const [userData, lessonData, libraryData] = results;
    users = userData.users || [];
    lessons = lessonData.lessons || [];
    lessonHistory = lessonData.history || [];
    libraryLessons = libraryData.lessons || [];
    if (isAdmin()) feedback = results[4]?.feedback || [];
    notificationHistory = results[isAdmin() ? 4 : 3]?.notifications || [];
  }

  function showTeacherPortal(user) {
    currentUser = user;
    portal = $('#teacher-portal') || document.createElement('main');
    portal.id = 'teacher-portal';
    portal.className = 'teacher-portal';
    if (!portal.isConnected) document.body.appendChild(portal);
    $('.login-page').hidden = true;
    $('#student-dashboard').hidden = true;
    portal.hidden = false;
    document.body.dataset.view = 'teacher';
    document.body.dataset.role = 'professor';
    document.title = 'Gestão escolar | English School';
    portal.innerHTML = '<p class="teacher-empty">Carregando dados do servidor…</p>';
    loadData().then(render).catch((error) => {
      portal.innerHTML = `<div class="teacher-empty">Não foi possível carregar os dados: ${esc(error.message)} <button class="teacher-button" data-action="retry">Tentar novamente</button></div>`;
      $('[data-action="retry"]', portal)?.addEventListener('click', showTeacherPortal.bind(null, user));
    });
  }
  window.showSchoolTeacherPortal = showTeacherPortal;

  function render() {
    const students = users.filter((user) => user.role === 'student');
    const teachers = users.filter((user) => user.role === 'teacher');
    const tabs = [['overview', 'Visão geral', true], ['students', 'Alunos', can('students') || can('lessons') || can('reports')], ['lessons', 'Lições', can('lessons')], ['games', 'Jogos', can('lessons')], ['animation', 'Animação', true], ['notifications', 'Notificações', true], ['reports', 'Resultados', can('reports')], ['feedback', `Feedbacks${feedback.length ? ` (${feedback.length})` : ''}`, isAdmin()], ['team', 'Professores', isAdmin()], ['profile', 'Meu perfil', true]].filter((item) => item[2]);
    if (!tabs.some((item) => item[0] === tab)) tab = 'overview';
    portal.innerHTML = `<div class="teacher-shell"><header class="teacher-header"><div class="teacher-brand"><span class="teacher-brand-mark">E</span><span>English School <small>· Gestão escolar</small></span></div><div class="teacher-header-actions"><span class="teacher-user-chip">${esc(currentUser.name)}</span><button class="teacher-button secondary" data-action="logout">Sair</button></div></header>
      <nav class="teacher-tabs" aria-label="Seções do painel">${tabs.map(([key, label]) => `<button class="teacher-tab ${tab === key ? 'active' : ''}" data-tab="${key}">${label}</button>`).join('')}</nav><section class="teacher-view" id="teacher-view">${view(students, teachers)}</section><p class="teacher-storage-note">Os dados são salvos no banco de dados do servidor.</p></div>`;
    portal.querySelectorAll('[data-tab]').forEach((button) => button.addEventListener('click', () => { tab = button.dataset.tab; render(); }));
    $('[data-action="logout"]', portal)?.addEventListener('click', logout);
    $('[data-action="refresh"]', portal)?.addEventListener('click', () => showTeacherPortal(currentUser));
    $('[data-action="create-student"]', portal)?.addEventListener('submit', createStudent);
    portal.querySelectorAll('[data-student-section]').forEach((button) => button.addEventListener('click', () => { studentSection = button.dataset.studentSection; render(); }));
    $('[data-action="management-student"]', portal)?.addEventListener('change', (event) => { selectedManagementStudent = event.target.value; render(); });
    $('[data-action="assign-single-lesson"]', portal)?.addEventListener('submit', assignSingleLesson);
    portal.querySelectorAll('[data-action="remove-assigned-lesson"]').forEach((button) => button.addEventListener('click', () => deleteLesson(button.dataset.id, button.dataset.title)));
    portal.querySelectorAll('[data-action="remove-games-release"]').forEach((button) => button.addEventListener('click', () => toggleGamesRelease(button.dataset.id, false)));
    $('[data-action="create-teacher"]', portal)?.addEventListener('submit', createTeacher);
    portal.querySelectorAll('[data-action="library-upload"]').forEach((form) => form.addEventListener('submit', saveLibraryLessons));
    $('[data-action="image-files"]', portal)?.addEventListener('change', renderImageLessonFields);
    portal.querySelectorAll('[data-action="assign-library-lesson"]').forEach((form) => form.addEventListener('submit', assignLibraryLesson));
    portal.querySelectorAll('[data-action="toggle-lesson-release"]').forEach((input) => input.addEventListener('change', () => toggleLessonRelease(input.dataset.id, input.checked)));
    portal.querySelectorAll('[data-action="delete-library-lesson"]').forEach((button) => button.addEventListener('click', () => deleteLibraryLesson(button.dataset.id, button.dataset.title)));
    portal.querySelectorAll('[data-action="replace-library-image"]').forEach((button) => button.addEventListener('click', () => portal.querySelector('[data-action="library-replacement-image"][data-id="' + button.dataset.id + '"]')?.click()));
    portal.querySelectorAll('[data-action="library-replacement-image"]').forEach((input) => input.addEventListener('change', () => replaceLibraryImage(input.dataset.id, input.files?.[0])));
    portal.querySelectorAll('[data-action="delete-user"]').forEach((button) => button.addEventListener('click', () => deleteUser(button.dataset.id)));
    portal.querySelectorAll('[data-action="edit-password"]').forEach((button) => button.addEventListener('click', () => editPassword(button.dataset.id)));
    portal.querySelectorAll('[data-toggle-password]').forEach((button) => button.addEventListener('click', () => {
      const input = button.parentElement.querySelector('input[type="password"], input[type="text"]');
      if (!input) return;
      const visible = input.type === 'password';
      input.type = visible ? 'text' : 'password';
      button.textContent = visible ? 'Ocultar senha' : 'Ver senha';
      button.setAttribute('aria-pressed', String(visible));
    }));
    portal.querySelectorAll('[data-action="toggle-lesson"]').forEach((input) => input.addEventListener('change', () => toggleLesson(input.dataset.id, input.checked)));
    portal.querySelectorAll('[data-action="toggle-lesson-release"]').forEach((input) => input.addEventListener('change', () => toggleLessonRelease(input.dataset.id, input.checked)));
    portal.querySelectorAll('[data-action="delete-lesson"]').forEach((button) => button.addEventListener('click', () => deleteLesson(button.dataset.id, button.dataset.title)));
    $('[data-action="games-lesson"]', portal)?.addEventListener('change', (event) => { selectedGamesLesson = event.target.value; activeGameSection = 'translate'; render(); });
    portal.querySelectorAll('[data-game-section]').forEach((button) => button.addEventListener('click', () => {
      activeGameSection = button.dataset.gameSection;
      portal.querySelectorAll('[data-game-section]').forEach((item) => {
        const active = item.dataset.gameSection === activeGameSection;
        item.classList.toggle('active', active);
        item.setAttribute('aria-current', active ? 'page' : 'false');
      });
      portal.querySelectorAll('[data-game-panel]').forEach((panel) => { panel.hidden = panel.dataset.gamePanel !== activeGameSection; });
    }));
    $('[data-action="record-audio"]', portal)?.addEventListener('click', startListeningRecording);
    $('[data-action="stop-audio"]', portal)?.addEventListener('click', () => listeningRecorder?.stop());
    $('[data-action="save-games"]', portal)?.addEventListener('submit', saveLessonGames);
    $('[data-action="games-student"]', portal)?.addEventListener('change', (event) => { selectedGamesStudent = event.target.value; selectedGamesLesson = ''; render(); });
    portal.querySelectorAll('[data-action="release-games"]').forEach((input) => input.addEventListener('change', () => toggleGamesRelease(input.dataset.id, input.checked)));
    portal.querySelectorAll('[data-action="lesson-history"]').forEach((button) => button.addEventListener('click', () => {
      const details = button.closest('.teacher-lesson')?.querySelector('.teacher-lesson-history');
      if (details) details.hidden = !details.hidden;
    }));
    $('[data-action="open-student"]', portal)?.addEventListener('change', async (event) => { selectedStudent = event.target.value; selectedProgress = selectedStudent ? ((await schoolApi(`/api/progress?userId=${encodeURIComponent(selectedStudent)}`)).progress || []) : []; render(); });
    portal.querySelectorAll('[data-action="permissions"]').forEach((form) => form.addEventListener('submit', savePermissions));
    $('[data-action="save-profile"]', portal)?.addEventListener('submit', saveProfile);
    $('[data-action="upload-loading-animation"]', portal)?.addEventListener('change', saveLoadingAnimation);
    portal.querySelectorAll('[data-notification-audience]').forEach((button) => button.addEventListener('click', () => {
      notificationAudience = button.dataset.notificationAudience;
      render();
    }));
    $('[data-action="send-notification"]', portal)?.addEventListener('submit', sendNotification);
    portal.querySelectorAll('[data-action="edit-notification"]').forEach((button) => button.addEventListener('click', editNotification));
    portal.querySelectorAll('[data-action="delete-notification"]').forEach((button) => button.addEventListener('click', deleteNotification));
    if (tab === 'games' && selectedGamesLesson) loadGamesEditor(selectedGamesLesson);

  }

  function view(students, teachers) {
    const completed = lessons.filter((lesson) => lesson.completed).length;
    if (tab === 'overview') return `<div class="teacher-page-intro"><div><p class="teacher-kicker">PAINEL DE GESTÃO</p><h1 class="teacher-heading">Olá, ${esc(currentUser.name)}</h1><p class="teacher-muted">Acompanhe alunos, lições e resultados.</p></div></div><div class="teacher-grid teacher-stats-grid"><article class="teacher-card teacher-stat-card"><p class="teacher-muted">Alunos cadastrados</p><strong class="teacher-stat">${students.length}</strong></article><article class="teacher-card teacher-stat-card"><p class="teacher-muted">Lições cadastradas</p><strong class="teacher-stat">${lessons.length}</strong></article><article class="teacher-card teacher-stat-card"><p class="teacher-muted">Lições concluídas</p><strong class="teacher-stat">${completed}</strong></article></div><article class="teacher-card"><h2>Dados atualizados</h2><p class="teacher-muted">As alterações feitas aqui são compartilhadas pelo servidor.</p><button class="teacher-button" data-action="refresh">Atualizar dados</button></article>`;

    if (tab === 'students') {
      if (!can('students') && can('lessons')) studentSection = 'manage';
      if (!selectedManagementStudent && students.length) selectedManagementStudent = students[0].id;
      const assignedForStudent = lessons.filter((lesson) => String(lesson.student_id) === String(selectedManagementStudent));
      const availableLibraryLessons = libraryLessons.filter((item) => !assignedForStudent.some((assigned) => assigned.library_lesson_id === item.id));
      const studentName = students.find((student) => String(student.id) === String(selectedManagementStudent))?.name || 'aluno';
      return `<div class="teacher-page-intro"><div><p class="teacher-kicker">CADASTROS E DISTRIBUIÇÃO</p><h1 class="teacher-heading">Alunos</h1><p class="teacher-muted">Crie perfis de alunos ou gerencie as lições e os jogos disponibilizados para cada um.</p></div></div>
      <div class="teacher-student-layout">
        <nav class="teacher-student-menu" aria-label="Gerenciamento de alunos">
          ${can('students') ? `<button type="button" class="teacher-student-menu-button ${studentSection === 'create' ? 'active' : ''}" data-student-section="create">Criar usuário de aluno</button>` : ''}
          ${can('lessons') ? `<button type="button" class="teacher-student-menu-button ${studentSection === 'manage' ? 'active' : ''}" data-student-section="manage">Gerenciar aulas</button>` : ''}
        </nav>
        <div class="teacher-student-panel">
          ${studentSection === 'create' && can('students') ? `<article class="teacher-card"><h2>Criar usuário de aluno</h2><form class="teacher-form" data-action="create-student"><label class="teacher-field">Nome completo<input name="name" required maxlength="100"></label><label class="teacher-field">Data de nascimento<input name="birth_date" type="date" required></label><label class="teacher-field">CPF<input name="cpf" inputmode="numeric" maxlength="14"></label><label class="teacher-field">Usuário<input name="username" required minlength="3" maxlength="40"></label><label class="teacher-field">Senha inicial<input name="password" type="password" required minlength="6" maxlength="6" autocomplete="new-password"><button type="button" class="teacher-button secondary" data-toggle-password>Ver senha</button><small>A senha do aluno deve ter exatamente 6 caracteres.</small></label><label class="teacher-field">Nível<select name="level"><option>Iniciante</option><option>Básico</option><option>Intermediário</option><option>Avançado</option></select></label><button class="teacher-button" type="submit">Criar aluno</button></form></article>
          <article class="teacher-card"><h2>Alunos cadastrados (${students.length})</h2>${students.length ? `<div class="teacher-table-wrap"><table class="teacher-table"><thead><tr><th>Aluno</th><th>Usuário</th><th>Nascimento</th><th>Nível</th><th>Ações</th></tr></thead><tbody>${students.map((student) => `<tr><td>${esc(student.name)}</td><td>${esc(student.username)}</td><td>${esc(student.birth_date ? student.birth_date.split('-').reverse().join('/') : '—')}</td><td>${esc(student.level || '—')}</td><td><button class="teacher-button secondary" data-action="edit-password" data-id="${esc(student.id)}">Alterar senha</button> <button class="teacher-button danger" data-action="delete-user" data-id="${esc(student.id)}">Excluir</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="teacher-empty">Nenhum aluno cadastrado.</p>'}</article>` : ''}
          ${studentSection === 'manage' && can('lessons') ? `<article class="teacher-card"><h2>Gerenciar aulas e jogos</h2><p class="teacher-muted">Selecione um aluno para adicionar ou retirar lições e controlar separadamente o acesso aos jogos.</p><label class="teacher-field teacher-student-select">Aluno<select data-action="management-student"><option value="">Selecione um aluno</option>${students.map((student) => `<option value="${esc(student.id)}" ${String(student.id) === String(selectedManagementStudent) ? 'selected' : ''}>${esc(student.name)} · ${esc(student.username)}</option>`).join('')}</select></label>
          ${selectedManagementStudent ? `<form class="teacher-form teacher-assign-single" data-action="assign-single-lesson"><label class="teacher-field teacher-field-full">Adicionar lição ao aluno<select name="libraryLessonId" required><option value="">Selecione uma lição da biblioteca</option>${availableLibraryLessons.map((item) => `<option value="${esc(item.id)}">Lição ${Number(item.lesson_number)} - ${esc(item.title)}</option>`).join('')}</select><small>${availableLibraryLessons.length ? 'A lição será adicionada somente para este aluno.' : 'Todas as lições da biblioteca já foram atribuídas a este aluno.'}</small></label><button class="teacher-button" type="submit" ${availableLibraryLessons.length ? '' : 'disabled'}>Adicionar lição</button></form>
          <div class="teacher-assigned-heading"><h3>Lições deste aluno</h3><span>${assignedForStudent.length} atribuída(s)</span></div>
          ${assignedForStudent.length ? assignedForStudent.map((lesson) => `<div class="teacher-managed-lesson"><div class="teacher-managed-lesson-title"><strong>Lição ${Number(lesson.lesson_number) || 1} - ${esc(lesson.title)}</strong><small>${esc(lesson.student_name || studentName)}</small></div><div class="teacher-managed-lesson-controls"><label class="teacher-release-check"><input type="checkbox" data-action="toggle-lesson-release" data-id="${esc(lesson.id)}" ${lesson.lesson_released ? 'checked' : ''}> Liberar lição</label><label class="teacher-release-check"><input type="checkbox" data-action="release-games" data-id="${esc(lesson.id)}" ${lesson.games_released ? 'checked' : ''}> Liberar jogos</label><button type="button" class="teacher-button danger" data-action="remove-assigned-lesson" data-id="${esc(lesson.id)}" data-title="${esc(lesson.title)}">Retirar lição</button></div>${lesson.games_released ? `<button type="button" class="teacher-text-danger" data-action="remove-games-release" data-id="${esc(lesson.id)}">Retirar acesso aos jogos</button>` : ''}</div>`).join('') : '<p class="teacher-empty">Este aluno ainda não recebeu nenhuma lição.</p>'}
          <p class="teacher-managed-note">Retirar o acesso aos jogos não apaga as atividades da biblioteca. Retirar uma lição remove somente a atribuição deste aluno.</p>` : '<p class="teacher-empty">Cadastre um aluno para começar a gerenciar as lições.</p>'}</article>` : ''}
        </div>
      </div>`;
    }
    if (tab === 'lessons') return `<div class="teacher-page-intro"><div><p class="teacher-kicker">BIBLIOTECA DE CONTEÚDO</p><h1 class="teacher-heading">Lições</h1><p class="teacher-muted">Cadastre imagens na biblioteca. A atribuição aos alunos acontece na aba Alunos.</p></div></div>${can('lessons') ? `<article class="teacher-card"><h2>Adicionar lições em lote</h2><p class="teacher-muted">Selecione uma ou várias imagens PNG/JPG. Para cada arquivo, informe manualmente o número e o nome da lição.</p><form class="teacher-form" data-action="library-upload"><label class="teacher-field teacher-field-full">Imagens PNG ou JPG<input data-action="image-files" name="imageFiles" type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" multiple required><small>Somente PNG ou JPG. Máximo de 18 MB por imagem e 30 lições por envio.</small></label><div class="teacher-image-rows teacher-field-full" id="lesson-image-rows"></div><div class="teacher-save-bottom"><button class="teacher-button" type="submit">Salvar lições</button></div></form></article>` : ''}<article class="teacher-card"><h2>Biblioteca de lições (${libraryLessons.length})</h2><div class="teacher-library-scroll" role="list" aria-label="Lições cadastradas">${libraryLessons.length ? libraryLessons.map((lesson) => '<div class="teacher-library-row" role="listitem"><strong>Lição ' + Number(lesson.lesson_number) + ' - ' + esc(lesson.title) + '</strong>' + (can('lessons') ? '<div class="teacher-library-actions"><input class="teacher-library-file-input" type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" data-action="library-replacement-image" data-id="' + esc(lesson.id) + '" aria-label="Selecionar nova imagem"><button type="button" class="teacher-icon-button" data-action="replace-library-image" data-id="' + esc(lesson.id) + '" title="Editar imagem" aria-label="Editar imagem">✎</button><button type="button" class="teacher-icon-button delete" data-action="delete-library-lesson" data-id="' + esc(lesson.id) + '" data-title="' + esc(lesson.title) + '" title="Excluir lição" aria-label="Excluir lição">♲</button></div>' : '') + '</div>').join('') : '<p class="teacher-empty">Nenhuma lição cadastrada.</p>'}</div></article>`;;
    if (tab === 'games') {
      const selectedLesson = libraryLessons.find((lesson) => lesson.id === selectedGamesLesson);
      return `<div class="teacher-page-intro"><div><p class="teacher-kicker">ATIVIDADES POR LIÇÃO</p><h1 class="teacher-heading">Jogos</h1><p class="teacher-muted">Selecione uma lição da biblioteca e cadastre manualmente as atividades dela. Salvar aqui não libera os jogos para os alunos.</p></div></div>
      <article class="teacher-card"><label class="teacher-field">Selecionar lição<select data-action="games-lesson"><option value="">Selecione uma lição</option>${libraryLessons.map((lesson) => `<option value="${esc(lesson.id)}" ${selectedGamesLesson === lesson.id ? 'selected' : ''}>Lição ${Number(lesson.lesson_number)} · ${esc(lesson.title)}</option>`).join('')}</select></label></article>
      ${selectedLesson ? `<article class="teacher-card"><h2>Atividades da Lição ${Number(selectedLesson.lesson_number)} · ${esc(selectedLesson.title)}</h2><p class="teacher-muted">O professor preenche cada atividade. Match the Words permanece bloqueada por enquanto.</p><form class="teacher-form" data-action="save-games"><div class="teacher-game-editor"><nav class="teacher-game-nav" aria-label="Tipos de jogos"><button type="button" data-game-section="translate" class="${activeGameSection === 'translate' ? 'active' : ''}">Translate · 3</button><button type="button" data-game-section="create-sentence" class="${activeGameSection === 'create-sentence' ? 'active' : ''}">Create a Sentence · 3</button><button type="button" data-game-section="unscramble" class="${activeGameSection === 'unscramble' ? 'active' : ''}">Unscramble · 3</button><button type="button" data-game-section="match" disabled aria-disabled="true" title="Atividade temporariamente bloqueada">Match the Words · 5 (bloqueado)</button><button type="button" data-game-section="grammar" class="${activeGameSection === 'grammar' ? 'active' : ''}">Grammar Quiz · 5</button><button type="button" data-game-section="listening" class="${activeGameSection === 'listening' ? 'active' : ''}">Listening · 1 áudio</button><button type="button" data-game-section="crossword" class="${activeGameSection === 'crossword' ? 'active' : ''}">Palavras cruzadas · 1</button></nav><div class="teacher-game-fields">
      <label data-game-panel="translate" class="teacher-field teacher-game-panel">Translate — exatamente 3 frases em inglês<textarea name="gameTranslate" rows="4" placeholder="I like coffee.&#10;Do you like coffee?&#10;She likes coffee."></textarea><small>Digite somente uma frase em inglês por linha. Não precisa informar a tradução: a IA corrigirá a resposta do aluno em português, explicando o significado, a grafia e a pontuação básica.</small></label>
      <label data-game-panel="create-sentence" class="teacher-field teacher-game-panel" hidden>Create a Sentence — exatamente 3 atividades<textarea name="gameCreateSentence" rows="4" placeholder="Happy - like - soccer&#10;She - play - tennis&#10;I - study - English"></textarea><small>Uma atividade por linha. Separe com hífen (-) todas as palavras que o aluno deverá usar para criar uma frase. Ao apertar Enter, você cria a próxima atividade.</small></label>
      <label data-game-panel="unscramble" class="teacher-field teacher-game-panel" hidden>Unscramble — exatamente 3 frases<textarea name="gameUnscramble" rows="4" placeholder="I like learning English.&#10;She goes to school.&#10;They are my friends."></textarea><small>Digite uma frase correta por linha. O sistema embaralha as palavras para o aluno, e a IA corrige a ordem que ele montar.</small></label>
      <label data-game-panel="match" class="teacher-field teacher-game-panel" hidden>Match the Words — bloqueado<textarea name="gameMatch" rows="3" disabled placeholder="Esta atividade será implementada futuramente com associação entre palavras e imagens."></textarea></label>
      <label data-game-panel="grammar" class="teacher-field teacher-game-panel" hidden>Grammar Quiz — exatamente 5 frases<textarea name="gameGrammar" rows="6" placeholder="She ___ a student.&#10;They ___ happy.&#10;I ___ from Brazil.&#10;He ___ to school every day.&#10;We ___ English."></textarea><small>Digite uma frase por linha e use "_" no local em que o aluno deverá completar. A IA avaliará a resposta e explicará a regra.</small></label>
      <div data-game-panel="listening" class="teacher-field teacher-game-panel" hidden><strong>Listening — grave uma frase em inglês</strong><div class="teacher-audio-recorder"><button type="button" class="teacher-button" data-action="record-audio">● Gravar frase</button><button type="button" class="teacher-button secondary" data-action="stop-audio" disabled>Parar gravação</button></div><small>Fale a frase em inglês com clareza. O áudio será apresentado ao aluno com controles para ouvir novamente e diminuir a velocidade.</small><span id="current-listening-name" class="teacher-muted"></span><audio id="listening-preview" controls hidden></audio></div>
      <label data-game-panel="crossword" class="teacher-field teacher-game-panel" hidden>Palavras cruzadas — de 3 a 20 palavras<textarea name="gameCrossword" rows="8" placeholder="APPLE - A round fruit that can be red or green&#10;HOUSE - A place where people live&#10;WATER - Something we drink every day"></textarea><small>Uma palavra por linha, no formato: PALAVRA - DICA. Cadastre de 3 a 20 palavras e escreva a dica manualmente em inglês.</small></label>
      </div></div><div class="teacher-save-bottom"><button class="teacher-button teacher-game-save-button" type="submit"><span aria-hidden="true">✓</span> Salvar</button></div></form></article>` : '<p class="teacher-empty">Cadastre uma lição na aba Lições para começar a preparar os jogos.</p>'}`;
    }
    if (tab === 'notifications') return `<div class="teacher-page-intro"><div><p class="teacher-kicker">COMUNICAÇÃO COM OS ALUNOS</p><h1 class="teacher-heading">Notificações</h1><p class="teacher-muted">Envie avisos gerais ou mensagens individuais. A Palavra do Dia será gerada automaticamente todos os dias.</p></div></div>
      <article class="teacher-card teacher-notification-compose"><form class="teacher-form" data-action="send-notification">
        <input type="hidden" name="type" value="notice">
        <label class="teacher-field">Título<input name="title" maxlength="120" required placeholder="Ex.: Nova atividade disponível"></label>
        <label class="teacher-field teacher-field-full">Mensagem<textarea name="body" rows="4" maxlength="500" required placeholder="Escreva a mensagem que aparecerá na notificação..."></textarea></label>
        <div class="teacher-notification-audience teacher-field-full"><strong>Quem receberá?</strong><div class="teacher-notification-audience-buttons">
          <button type="button" class="teacher-button ${notificationAudience === 'general' ? '' : 'secondary'}" data-notification-audience="general">Geral</button>
          <button type="button" class="teacher-button ${notificationAudience === 'individual' ? '' : 'secondary'}" data-notification-audience="individual">Individual</button>
        </div><input type="hidden" name="audience" value="${notificationAudience}">
        <div class="teacher-notification-students" ${notificationAudience === 'individual' ? '' : 'hidden'}><p class="teacher-muted">Selecione os alunos que receberão esta publicação:</p><div class="teacher-notification-student-list">${students.filter((student) => student.active).map((student) => `<label><input type="checkbox" name="studentIds" value="${esc(student.id)}"><span>${esc(student.name)} · ${esc(student.username)}</span></label>`).join('') || '<p class="teacher-empty">Nenhum aluno ativo cadastrado.</p>'}</div></div></div>
        <label class="teacher-field">Ao clicar, abrir<select name="targetUrl"><option value="/">Página inicial</option><option value="/#assigned-lessons-section">Minhas lições</option><option value="/jogos/index.html">Jogos</option></select></label>
        <div class="teacher-save-bottom teacher-field-full"><button class="teacher-button" type="submit">Enviar notificação</button></div>
      </form></article>
      <article class="teacher-card"><h2>Histórico de publicações</h2>${notificationHistory.length ? `<div class="teacher-notification-history">${notificationHistory.map((item) => `<div class="teacher-notification-history-row"><div class="teacher-notification-history-content"><strong>${esc(item.title)}</strong><p>${esc(item.body)}</p><small>${esc(item.student_name || '')} · ${Number(item.recipient_count || 1)} aluno(s) · ${esc(item.created_at || '')}</small></div><div class="teacher-notification-history-actions"><button type="button" class="teacher-notification-action" data-action="edit-notification" data-id="${esc(item.id)}">✎ Editar</button><button type="button" class="teacher-notification-action delete" data-action="delete-notification" data-id="${esc(item.id)}">Excluir</button></div></div>`).join('')}</div>` : '<p class="teacher-empty">Nenhuma notificação enviada ainda.</p>'}</article>`;
    if (tab === 'animation') return `<div class="teacher-page-intro"><div><p class="teacher-kicker">PERSONALIZAÇÃO DA EXPERIÊNCIA</p><h1 class="teacher-heading">Animação e identidade visual</h1><p class="teacher-muted">Escolha a animação de carregamento e o logo que aparecerá na tela inicial dos alunos.</p></div></div>
      <article class="teacher-card"><h2>Escolher animação de carregamento</h2><label class="teacher-field">Arquivo GIF ou vídeo<input data-action="upload-loading-animation" type="file" accept="image/gif,.gif,video/mp4,.mp4,video/webm,.webm"><small>GIF de até 5 MB ou vídeo MP4/WebM de até 15 MB e 20 segundos. Ao selecionar, ele já será aplicado, sem biblioteca e sem salvar no banco de dados.</small></label><p class="teacher-muted">A animação fica ativa na memória do servidor até uma reinicialização ou novo deploy do Render.</p></article>
      `;
    if (tab === 'reports') {
      const studentLessons = lessons.filter((lesson) => lesson.student_id === selectedStudent);
      const completed = studentLessons.filter((lesson) => lesson.completed).length;
      const total = studentLessons.length;
      const completion = total ? Math.round((completed / total) * 100) : 0;
      const progressValues = selectedProgress.filter((item) => Number.isFinite(Number(item.value))).map((item) => Number(item.value));
      const avg = progressValues.length ? Math.round(progressValues.reduce((sum, value) => sum + value, 0) / progressValues.length) : 0;
      const skillNames = ['reading', 'listening', 'speaking', 'writing', 'grammar', 'vocabulary'];
      const skillLabels = { reading: 'Leitura', listening: 'Compreensão auditiva', speaking: 'Conversação', writing: 'Escrita', grammar: 'Gramática', vocabulary: 'Vocabulário' };
      const skillBars = skillNames.map((skill) => {
        const values = selectedProgress.filter((item) => item.event.toLowerCase().includes(skill)).map((item) => Number(item.value)).filter(Number.isFinite);
        const score = values.length ? Math.max(0, Math.min(100, Math.round(values.reduce((sum, value) => sum + value, 0) / values.length))) : 0;
        return `<div class="teacher-progress-row"><div><span>${skillLabels[skill]}</span><strong>${score}%</strong></div><div class="teacher-progress-track"><span style="width:${score}%"></span></div></div>`;
      }).join('');

      const dated = selectedProgress.filter((item) => Number.isFinite(Number(item.value))).slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const monthly = {};
      dated.forEach((item) => {
        const date = new Date(item.created_at);
        if (Number.isNaN(date.getTime())) return;
        const key = date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
        if (!monthly[key]) monthly[key] = [];
        monthly[key].push(Number(item.value));
      });
      const trend = Object.entries(monthly).slice(-6).map(([label, values]) => {
        const value = Math.round(values.reduce((sum, n) => sum + n, 0) / values.length);
        return `<div class="teacher-chart-col"><div class="teacher-chart-value">${value}%</div><div class="teacher-chart-bar" style="height:${Math.max(8, value)}%"></div><small>${esc(label)}</small></div>`;
      }).join('') || '<p class="teacher-empty">Ainda não há histórico suficiente para a evolução.</p>';

      const level = students.find((student) => student.id === selectedStudent)?.level || '—';
      const difficultSkills = skillNames.map((skill) => {
        const values = selectedProgress.filter((item) => item.event.toLowerCase().includes(skill)).map((item) => Number(item.value)).filter(Number.isFinite);
        return { skill, score: values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null };
      }).filter((item) => item.score !== null).sort((a, b) => a.score - b.score);
      const weak = difficultSkills[0];
      const strong = difficultSkills[difficultSkills.length - 1];
      const recommendation = weak && weak.score < 70
        ? `Reforçar ${skillLabels[weak.skill]} antes de avançar. ${skillLabels[weak.skill]} está em ${weak.score}%.`
        : strong ? `Desempenho equilibrado. ${skillLabels[strong.skill]} é o principal ponto forte, com ${strong.score}%.` : 'Registre atividades de progresso para gerar recomendações.';

      return `<div class="teacher-page-intro"><div><p class="teacher-kicker">ACOMPANHAMENTO PEDAGÓGICO</p><h1 class="teacher-heading">Resultados dos alunos</h1><p class="teacher-muted">Visão consolidada de evolução, habilidades e conclusão das atividades.</p></div></div>
      <article class="teacher-card"><label class="teacher-field">Aluno<select data-action="open-student"><option value="">Selecione um aluno</option>${students.map((s) => `<option value="${esc(s.id)}" ${selectedStudent === s.id ? 'selected' : ''}>${esc(s.name)} · ${esc(s.level || '—')}</option>`).join('')}</select></label></article>
      ${selectedStudent ? `
      <div class="teacher-grid teacher-stats-grid">
        <article class="teacher-card teacher-stat-card"><p class="teacher-muted">Nível</p><strong class="teacher-stat teacher-stat-small">${esc(level)}</strong></article>
        <article class="teacher-card teacher-stat-card"><p class="teacher-muted">Lições</p><strong class="teacher-stat">${total}</strong></article>
        <article class="teacher-card teacher-stat-card"><p class="teacher-muted">Concluídas</p><strong class="teacher-stat">${completed}</strong></article>
        <article class="teacher-card teacher-stat-card"><p class="teacher-muted">Conclusão</p><strong class="teacher-stat">${completion}%</strong></article>
        <article class="teacher-card teacher-stat-card"><p class="teacher-muted">Média</p><strong class="teacher-stat">${avg}%</strong></article>
      </div>
      <article class="teacher-card"><h2>Evolução do desempenho</h2><div class="teacher-chart" aria-label="Evolução mensal">${trend}</div></article>
      <article class="teacher-card"><h2>Domínio por habilidade</h2>${skillBars}</article>
      <article class="teacher-card"><h2>Recomendação pedagógica</h2><p class="teacher-recommendation">${esc(recommendation)}</p></article>
      <article class="teacher-card"><h2>Histórico de lições</h2>${studentLessons.map((lesson) => `<div class="teacher-lesson">${esc(lesson.title)} — ${lesson.completed ? 'Concluída' : 'Pendente'}</div>`).join('') || '<p class="teacher-empty">Nenhuma lição atribuída.</p>'}</article>` : '<article class="teacher-card"><p>Escolha um aluno para consultar o progresso.</p></article>'}`;
    }
    if (tab === 'feedback') return `<div class="teacher-page-intro"><div><h1 class="teacher-heading">Feedbacks</h1></div><button class="teacher-button secondary" data-action="refresh">Atualizar</button></div>${feedback.map((item) => `<article class="teacher-card"><strong>${esc(item.name || item.username)}</strong><p>${esc(item.message)}</p><small>${esc(item.created_at)}</small></article>`).join('') || '<p class="teacher-empty">Ainda não há feedbacks.</p>'}`;
    if (tab === 'team') return `<div class="teacher-page-intro"><div><h1 class="teacher-heading">Professores</h1></div></div>${isAdmin() ? `<article class="teacher-card"><h2>Criar perfil de professor</h2><form class="teacher-form" data-action="create-teacher"><label class="teacher-field">Nome<input name="name" required></label><label class="teacher-field">Usuário<input name="username" required minlength="3"></label><label class="teacher-field">Senha<input name="password" type="password" required minlength="8" maxlength="80" autocomplete="new-password"><button type="button" class="teacher-button secondary" data-toggle-password>Ver senha</button></label>${permissions.map(([key, label]) => `<label><input type="checkbox" name="permissions" value="${key}"> ${label}</label>`).join('')}<button class="teacher-button" type="submit">Criar professor</button></form></article>` : ''}${teachers.map((teacher) => `<article class="teacher-card"><strong>${esc(teacher.name)} · ${esc(teacher.username)}</strong><form class="teacher-form" data-action="permissions" data-id="${esc(teacher.id)}">${permissions.map(([key, label]) => `<label><input type="checkbox" name="permissions" value="${key}" ${(teacher.permissions || []).includes(key) ? 'checked' : ''}> ${label}</label>`).join('')}<button class="teacher-button" type="submit">Salvar permissões</button><button class="teacher-button secondary" type="button" data-action="edit-password" data-id="${esc(teacher.id)}">Alterar senha</button><button class="teacher-button danger" type="button" data-action="delete-user" data-id="${esc(teacher.id)}">Excluir</button></form></article>`).join('')}`;
    return `<div class="teacher-page-intro"><div><h1 class="teacher-heading">Meu perfil</h1><p class="teacher-muted">Atualize seu nome de usuário ou sua senha.</p></div></div><article class="teacher-card"><form class="teacher-form" data-action="save-profile"><label class="teacher-field">Usuário<input name="username" value="${esc(currentUser.username)}" required></label><label class="teacher-field">Senha atual<input name="currentPassword" type="password" required autocomplete="current-password"><button type="button" class="teacher-button secondary" data-toggle-password>Ver senha</button></label><label class="teacher-field">Nova senha (opcional)<input name="newPassword" type="password" minlength="8" maxlength="80" autocomplete="new-password"><button type="button" class="teacher-button secondary" data-toggle-password>Ver senha</button></label><button class="teacher-button" type="submit">Salvar alterações</button></form></article>`;
  }

  async function refresh() { await loadData(); render(); }
  async function createStudent(event) {
    event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget));
    data.role = 'student'; data.cpf = String(data.cpf || '').replace(/\D/g, '');
    try { await schoolApi('/api/users', { method: 'POST', body: data }); await refresh(); alert('Perfil de aluno criado.'); }
    catch (error) { alert(error.message); }
  }
  async function createTeacher(event) {
    event.preventDefault(); const form = event.currentTarget; const values = new FormData(form);
    const data = { name: values.get('name'), username: values.get('username'), password: values.get('password'), role: 'teacher', permissions: values.getAll('permissions') };
    try { await schoolApi('/api/users', { method: 'POST', body: data }); await refresh(); alert('Perfil de professor criado.'); }
    catch (error) { alert(error.message); }
  }
  async function assignLesson(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const studentIds = [...form.elements.studentIds.selectedOptions].map((option) => option.value);
    try {
      if (!studentIds.length) throw new Error('Selecione pelo menos um aluno.');
      const lessonData = { title: data.get('title'), description: data.get('description'), level: data.get('level'), releaseDay: Number(data.get('releaseDay')), lessonNumber: Number(data.get('lessonNumber')) };
      const created = await schoolApi('/api/lessons', { method: 'POST', body: { ...lessonData, studentIds } });
      const lessonIds = created.lessonIds || [];
      const files = [...form.elements.attachments.files];
      for (const lessonId of lessonIds) for (const file of files) {
        await schoolApi(`/api/lessons/${encodeURIComponent(lessonId)}/files?name=${encodeURIComponent(file.name)}`, { method: 'POST', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file });
      }
      form.reset();
      await refresh();
      alert('Lição salva e atribuída com sucesso aos alunos selecionados! Agora você pode criar os jogos na aba Jogos.');
    } catch (error) { alert(error.message); }
  }

  function readFileData(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
      reader.onerror = () => reject(new Error('Não foi possível ler o arquivo ' + file.name));
      reader.readAsDataURL(file);
    });
  }

  function renderImageLessonFields(event) {
    const files = [...(event?.target?.files || [])];
    const root = $('#lesson-image-rows', portal);
    if (!root) return;
    root.innerHTML = files.map((file, index) => `<div class="teacher-pdf-row" data-image-row="${index}"><strong>${esc(file.name)}</strong><label class="teacher-field">Número da lição<input type="number" name="lessonNumber_${index}" min="1" max="999" required></label><label class="teacher-field">Nome da lição<input type="text" name="lessonTitle_${index}" maxlength="160" required placeholder="Ex.: Verbo To Be"></label></div>`).join('');
  }

  async function saveLibraryLessons(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!lockSubmit(form)) return;
    try {
      const files = [...form.elements.imageFiles.files];
      if (!files.length) throw new Error('Selecione pelo menos uma imagem PNG ou JPG.');
      if (files.length > 30) throw new Error('É possível cadastrar no máximo 30 lições por envio.');
      if (files.reduce((sum, file) => sum + file.size, 0) > 38 * 1024 * 1024) throw new Error('O tamanho total das imagens deste envio deve ser de até 38 MB.');
      const entries = [];
      for (let index = 0; index < files.length; index++) {
        const file = files[index];
        const number = Number(form.elements['lessonNumber_' + index]?.value);
        const title = String(form.elements['lessonTitle_' + index]?.value || '').trim();
        if (!/\.(png|jpe?g)$/i.test(file.name) || !['image/png','image/jpeg'].includes(file.type)) throw new Error('Envie somente imagens PNG ou JPG.');
        if (!number || number < 1 || number > 999 || !title) throw new Error('Informe o número e o nome de cada lição.');
        if (file.size > 18 * 1024 * 1024) throw new Error(file.name + ' ultrapassa o limite de 18 MB.');
        entries.push({ lessonNumber: number, title, image: { name: file.name, type: file.type, data: await readFileData(file) } });
      }
      const duplicates = [];
      entries.forEach((entry, index) => {
        if (entries.some((other, otherIndex) => otherIndex !== index && other.lessonNumber === entry.lessonNumber)) duplicates.push('Número repetido: ' + entry.lessonNumber);
        if (entries.some((other, otherIndex) => otherIndex !== index && other.title.toLocaleLowerCase('pt-BR') === entry.title.toLocaleLowerCase('pt-BR'))) duplicates.push('Nome repetido: ' + entry.title);
        if (libraryLessons.some((old) => Number(old.lesson_number) === entry.lessonNumber)) duplicates.push('O número ' + entry.lessonNumber + ' já existe na biblioteca.');
        if (libraryLessons.some((old) => String(old.title).toLocaleLowerCase('pt-BR') === entry.title.toLocaleLowerCase('pt-BR'))) duplicates.push('O nome "' + entry.title + '" já existe na biblioteca.');
      });
      if (duplicates.length && !confirm('Atenção: foram encontrados números ou nomes repetidos.\n\n' + [...new Set(duplicates)].join('\n') + '\n\nDeseja salvar mesmo assim?')) return;
      await schoolApi('/api/lesson-library', { method: 'POST', body: { lessons: entries } });
      form.reset();
      $('#lesson-image-rows', portal).innerHTML = '';
      await refresh();
      alert(entries.length + ' lição(ões) adicionada(s) à biblioteca.');
    } catch (error) { alert(error.message); }
    finally { unlockSubmit(form); }
  }

  async function replaceLibraryImage(id, file) {
    if (!file) return;
    try {
      if (!/\.(png|jpe?g)$/i.test(file.name) || !['image/png','image/jpeg'].includes(file.type)) throw new Error('Selecione uma imagem PNG ou JPG.');
      if (file.size > 18 * 1024 * 1024) throw new Error('A imagem deve ter no máximo 18 MB.');
      if (!confirm('Substituir a imagem? Número, nome, jogos e atribuições serão mantidos.')) return;
      await schoolApi('/api/lesson-library/' + encodeURIComponent(id), { method: 'PUT', body: { image: { name: file.name, type: file.type, data: await readFileData(file) } } });
      await refresh();
      alert('Imagem substituída com sucesso.');
    } catch (error) { alert(error.message); }
  }

  async function deleteLibraryLesson(id, title) {
    if (!confirm('Excluir "' + title + '" da biblioteca? Lições já atribuídas não poderão ser excluídas para preservar o histórico.')) return;
    try { await schoolApi('/api/lesson-library/' + encodeURIComponent(id), { method: 'DELETE' }); await refresh(); }
    catch (error) { alert(error.message); }
  }

  async function assignSingleLesson(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!lockSubmit(form)) return;
    try {
      if (!selectedManagementStudent) throw new Error('Selecione um aluno.');
      if (!form.elements.libraryLessonId.value) throw new Error('Selecione uma lição da biblioteca.');
      const result = await schoolApi('/api/lesson-assignments', {
        method: 'POST',
        body: { libraryLessonId: form.elements.libraryLessonId.value, studentIds: [selectedManagementStudent] }
      });
      form.reset();
      await refresh();
      alert(result.lessonIds?.length ? 'Lição adicionada ao aluno. Agora você pode liberar a lição e os jogos separadamente.' : 'Esta lição já estava atribuída a este aluno.');
    } catch (error) { alert(error.message); }
    finally { unlockSubmit(form); }
  }

  async function assignLibraryLesson(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!lockSubmit(form)) return;
    try {
      const studentIds = [...form.elements.studentIds.selectedOptions].map((option) => option.value);
      if (!studentIds.length) throw new Error('Selecione pelo menos um aluno.');
      await schoolApi('/api/lesson-assignments', { method: 'POST', body: { libraryLessonId: form.elements.libraryLessonId.value, studentIds } });
      form.reset();
      await refresh();
      alert('Atribuição concluída. Agora libere a lição e os jogos individualmente para cada aluno.');
    } catch (error) { alert(error.message); }
    finally { unlockSubmit(form); }
  }

  async function toggleLessonRelease(id, lessonReleased) {
    try { await schoolApi('/api/lessons/' + encodeURIComponent(id), { method: 'PATCH', body: { lessonReleased } }); await refresh(); }
    catch (error) { alert(error.message); }
  }

  async function loadGamesEditor(id) {
    if (!id) return;
    try {
      const result = await schoolApi('/api/lesson-library/' + encodeURIComponent(id) + '/games');
      const form = $('[data-action="save-games"]', portal);
      if (!form) return;
      const games = result.games || {};
      form.elements.gameTranslate.value = (games.translate || []).map((item) => item.prompt + ' | ' + item.answer).join('\n');
      form.elements.gameCreateSentence.value = (games.create_sentence || []).map((item) => (item.words || []).join(' - ')).join('\n');
      form.elements.gameUnscramble.value = (games.unscramble || []).map((item) => item.sentence).join('\n');
      form.elements.gameGrammar.value = (games.grammar_quiz || []).map((item) => item.prompt).join('\n');
      form.elements.gameCrossword.value = (games.crossword?.entries || []).map((item) => item.word + ' - ' + (item.clue || '')).join(String.fromCharCode(10));
      currentListeningAudio = games.listening?.data ? games.listening : null;
      const name = $('#current-listening-name', portal);
      if (name) name.textContent = currentListeningAudio ? 'Áudio salvo: ' + currentListeningAudio.name : 'Nenhum áudio cadastrado.';
      const preview = $('#listening-preview', portal);
      if (preview) {
        if (currentListeningAudio?.data) { preview.src = 'data:' + (currentListeningAudio.type || 'audio/webm') + ';base64,' + currentListeningAudio.data; preview.hidden = false; }
        else { preview.removeAttribute('src'); preview.hidden = true; }
      }
    } catch (error) { alert(error.message); }
  }


  async function startListeningRecording() {
    const recordButton = $('[data-action="record-audio"]', portal);
    const stopButton = $('[data-action="stop-audio"]', portal);
    const status = $('#current-listening-name', portal);
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      alert('Seu navegador não permite gravação de áudio. Use uma versão atualizada do Chrome ou Edge.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferred = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
      const mimeType = preferred.find((type) => MediaRecorder.isTypeSupported(type));
      listeningRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks = [];
      listeningRecorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      listeningRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        try {
          const blob = new Blob(chunks, { type: listeningRecorder.mimeType || 'audio/webm' });
          if (blob.size > 12 * 1024 * 1024) throw new Error('A gravação ultrapassou 12 MB. Grave uma frase mais curta.');
          currentListeningAudio = { name: 'frase-listening.webm', type: blob.type, data: await readFileData(blob) };
          const preview = $('#listening-preview', portal);
          if (preview) { preview.src = URL.createObjectURL(blob); preview.hidden = false; }
          if (status) status.textContent = 'Gravação pronta: ' + Math.ceil(blob.size / 1024) + ' KB. Salve a atividade para disponibilizar aos alunos.';
        } catch (error) { alert(error.message); }
        recordButton.disabled = false;
        stopButton.disabled = true;
        recordButton.textContent = '● Gravar novamente';
      };
      listeningRecorder.start();
      recordButton.disabled = true;
      stopButton.disabled = false;
      if (status) status.textContent = 'Gravando... fale a frase em inglês.';
    } catch (error) {
      alert('Não foi possível acessar o microfone. Verifique a permissão do navegador.');
    }
  }

  async function saveLessonGames(event) {
    event.preventDefault();
    const form = event.currentTarget, data = new FormData(form);
    const lines = (name) => String(data.get(name) || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const pairs = (name, minimum, label) => lines(name).map((line) => {
      const parts = line.split('|').map((part) => part.trim());
      if (parts.length < minimum || parts.slice(0, minimum).some((part) => !part)) throw new Error('Revise o formato: ' + label + '.');
      return parts;
    });
    try {
      const translate = lines('gameTranslate').map((prompt) => ({ prompt, grading: 'ai_translation' }));
      const createSentence = lines('gameCreateSentence').map((line) => ({ words: line.split('-').map((word) => word.trim()).filter(Boolean) }));
      const unscramble = lines('gameUnscramble').map((sentence) => ({ sentence }));
      const grammarQuiz = lines('gameGrammar').map((prompt) => ({ prompt }));
      const crosswordEntries = lines('gameCrossword').map((line, index) => { const separator = line.indexOf('-'); if (separator < 1 || separator === line.length - 1) throw new Error('Palavras cruzadas: na linha ' + (index + 1) + ', informe a palavra, um hífen e a dica.'); const word = line.slice(0, separator).trim().toUpperCase().replace(/[^A-Z]/g, ''); const clue = line.slice(separator + 1).trim(); if (word.length < 2 || word.length > 15 || !clue) throw new Error('Palavras cruzadas: confira a palavra e a dica da linha ' + (index + 1) + '.'); return { word, clue }; });
      if (translate.length !== 3 || translate.some((item) => !item.prompt)) throw new Error('Translate precisa ter exatamente 3 frases em inglês, uma por linha.');
      if (createSentence.length !== 3 || createSentence.some((item) => item.words.length < 2)) throw new Error('Create a Sentence precisa ter exatamente 3 linhas, cada uma com pelo menos duas palavras separadas por hífen.');
      if (unscramble.length !== 3 || unscramble.some((item) => !item.sentence)) throw new Error('Unscramble precisa ter exatamente 3 frases.');
      if (grammarQuiz.length !== 5 || grammarQuiz.some((item) => !item.prompt.includes('_'))) throw new Error('Grammar Quiz precisa ter exatamente 5 frases, cada uma com "_" no espaço que o aluno completará.');
      if (crosswordEntries.length < 3 || crosswordEntries.length > 20) throw new Error('Palavras cruzadas precisa ter de 3 a 20 linhas, cada uma com uma palavra e sua dica.');
      let listening = currentListeningAudio;
      if (!listening?.data) throw new Error('Grave a frase da atividade Listening antes de salvar.');
      if (!selectedGamesLesson) throw new Error('Selecione uma lição.');
      const games = { translate, create_sentence: createSentence, unscramble, match_words: { disabled: true }, grammar_quiz: grammarQuiz, listening, crossword: { entries: crosswordEntries } };
      await schoolApi('/api/lesson-library/' + encodeURIComponent(selectedGamesLesson) + '/games', { method: 'PUT', body: { games } });
      await refresh();
      alert('Jogos salvos na biblioteca desta lição. A liberação para os alunos é feita separadamente na aba Alunos.');
    } catch (error) { alert(error.message); }
  }

  async function deleteUser(id) {
    if (!confirm('Excluir este perfil e seus dados?')) return;
    try { await schoolApi(`/api/users/${encodeURIComponent(id)}`, { method: 'DELETE' }); await refresh(); }
    catch (error) { alert(error.message); }
  }
  async function editPassword(id) {
    const target = users.find((item) => item.id === id);
    const isStudent = target?.role === 'student';
    const dialog = document.createElement('form');
    dialog.className = 'teacher-card teacher-password-dialog';
    dialog.innerHTML = `<h2>Alterar senha de ${esc(target?.name || 'usuário')}</h2><label class="teacher-field">Nova senha<input name="password" type="password" required minlength="${isStudent ? 6 : 8}" maxlength="${isStudent ? 6 : 80}" autocomplete="new-password"><button type="button" class="teacher-button secondary" data-toggle-password>Ver senha</button><small>${isStudent ? 'A senha do aluno deve ter exatamente 6 caracteres.' : 'A senha deve ter ao menos 8 caracteres.'}</small></label><button class="teacher-button" type="submit">Salvar senha</button><button class="teacher-button secondary" type="button" data-cancel-password>Cancelar</button>`;
    portal.querySelector('.teacher-password-dialog')?.remove();
    portal.querySelector('#teacher-view')?.prepend(dialog);
    dialog.querySelector('[data-toggle-password]').addEventListener('click', (event) => {
      const input = dialog.querySelector('input[name="password"]');
      input.type = input.type === 'password' ? 'text' : 'password';
      event.currentTarget.textContent = input.type === 'password' ? 'Ver senha' : 'Ocultar senha';
    });
    dialog.querySelector('[data-cancel-password]').addEventListener('click', () => dialog.remove());
    dialog.addEventListener('submit', async (event) => {
      event.preventDefault();
      const password = dialog.elements.password.value;
      if (isStudent ? password.length !== 6 : password.length < 8) {
        alert(isStudent ? 'A senha do aluno deve ter exatamente 6 caracteres.' : 'A senha deve ter ao menos 8 caracteres.');
        return;
      }
      try { await schoolApi(`/api/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: { password } }); dialog.remove(); alert('Senha atualizada.'); }
      catch (error) { alert(error.message); }
    });
  }
  async function toggleGamesRelease(id, gamesReleased) {
    try { await schoolApi(`/api/lessons/${encodeURIComponent(id)}`, { method: 'PATCH', body: { gamesReleased } }); await refresh(); }
    catch (error) { alert(error.message); }
  }
  async function toggleLesson(id, completed) {
    try { await schoolApi(`/api/lessons/${encodeURIComponent(id)}`, { method: 'PATCH', body: { completed } }); await refresh(); }
    catch (error) { alert(error.message); }
  }
  async function deleteLesson(id, title) {
    if (!confirm(`Apagar a lição "${title}"? Esta ação também remove os arquivos e anotações vinculados a ela.`)) return;
    try { await schoolApi(`/api/lessons/${encodeURIComponent(id)}`, { method: 'DELETE' }); await refresh(); alert('Lição apagada com sucesso.'); }
    catch (error) { alert(error.message); }
  }
  async function savePermissions(event) {
    event.preventDefault(); const form = event.currentTarget; const values = new FormData(form);
    try { await schoolApi(`/api/users/${encodeURIComponent(form.dataset.id)}`, { method: 'PATCH', body: { permissions: values.getAll('permissions') } }); await refresh(); }
    catch (error) { alert(error.message); }
  }
  async function saveProfile(event) {
    event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await schoolApi('/api/account', { method: 'PATCH', body: { username: values.username, currentPassword: values.currentPassword, password: values.newPassword || '' } });
      currentUser.username = values.username; alert('Perfil atualizado.');
    } catch (error) { alert(error.message); }
  }
  async function sendNotification(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!lockSubmit(form)) return;
    try {
      const values = new FormData(form);
      const audience = notificationAudience;
      const studentIds = values.getAll('studentIds');
      if (audience === 'individual' && !studentIds.length) throw new Error('Selecione pelo menos um aluno.');
      const result = await schoolApi('/api/notifications', { method: 'POST', body: {
        type: values.get('type'), title: values.get('title'), body: values.get('body'),
        audience, studentIds, targetUrl: values.get('targetUrl')
      }});
      alert('Notificação enviada para ' + result.sent + ' aluno(s).');
      notificationAudience = 'general';
      await refresh();
      tab = 'notifications';
      render();
    } catch (error) { alert(error.message); }
    finally { unlockSubmit(form); }
  }

  async function editNotification(event) {
    const item = notificationHistory.find((entry) => entry.id === event.currentTarget.dataset.id);
    if (!item) return;
    const title = prompt('Editar título do aviso:', item.title);
    if (title === null) return;
    const body = prompt('Editar mensagem do aviso:', item.body);
    if (body === null) return;
    try {
      await schoolApi('/api/notifications/' + encodeURIComponent(item.id), { method: 'PATCH', body: { title, body } });
      alert('Aviso atualizado para todos os alunos que o receberam.');
      await refresh(); tab = 'notifications'; render();
    } catch (error) { alert(error.message); }
  }

  async function deleteNotification(event) {
    const item = notificationHistory.find((entry) => entry.id === event.currentTarget.dataset.id);
    if (!item || !confirm('Apagar este aviso para todos os alunos que o receberam?')) return;
    try {
      await schoolApi('/api/notifications/' + encodeURIComponent(item.id), { method: 'DELETE' });
      alert('Aviso apagado.');
      await refresh(); tab = 'notifications'; render();
    } catch (error) { alert(error.message); }
  }

  async function saveLoadingAnimation(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const extension = file.name.split('.').pop().toLowerCase();
    const mime = file.type || ({ gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm' }[extension] || '');
    const isGif = mime === 'image/gif' && extension === 'gif';
    const isVideo = ['video/mp4', 'video/webm'].includes(mime) && ['mp4', 'webm'].includes(extension);
    if (!isGif && !isVideo) { alert('Formato não aceito. Envie GIF, MP4 ou WebM.'); event.target.value = ''; return; }
    const maxBytes = isGif ? 5 * 1024 * 1024 : 15 * 1024 * 1024;
    if (file.size > maxBytes) { alert(isGif ? 'O GIF deve ter até 5 MB.' : 'O vídeo deve ter até 15 MB.'); event.target.value = ''; return; }
    try {
      if (isVideo) {
        const duration = await new Promise((resolve, reject) => {
          const url = URL.createObjectURL(file);
          const probe = document.createElement('video');
          probe.preload = 'metadata';
          probe.onloadedmetadata = () => { const seconds = probe.duration; URL.revokeObjectURL(url); resolve(seconds); };
          probe.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível validar o vídeo.')); };
          probe.src = url;
        });
        if (!Number.isFinite(duration) || duration <= 0 || duration > 20) throw new Error('O vídeo precisa ter no máximo 20 segundos.');
      }
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
        reader.readAsDataURL(file);
      });
      await schoolApi('/api/loading-animations', { method: 'POST', body: { name: file.name, type: mime, data } });
      alert('Animação aplicada! Ela aparecerá durante o carregamento dos jogos.');
    } catch (error) { alert(error.message); }
    finally { event.target.value = ''; }
  }


  async function logout() {
    try { await schoolApi('/api/auth/logout', { method: 'POST', body: {} }); } catch { /* Clear the visible session even if the network is unavailable. */ }
    portal.hidden = true; $('.login-page').hidden = false; document.body.dataset.view = 'login'; document.body.dataset.role = 'aluno';
    $('#login-form').reset(); $('#form-message').textContent = ''; tab = 'overview';
  }
})();
