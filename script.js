const roleButtons = document.querySelectorAll('.role-button');
const roleDescription = document.getElementById('role-description');
const loginForm = document.getElementById('login-form');
const loginInput = document.getElementById('login');
const passwordInput = document.getElementById('password');
const toggleLoginPassword = document.getElementById('toggle-login-password');
toggleLoginPassword?.addEventListener('click', () => {
  const visible = passwordInput.type === 'password';
  passwordInput.type = visible ? 'text' : 'password';
  toggleLoginPassword.innerHTML = visible
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0112 5c6.4 0 10 7 10 7a15.7 15.7 0 01-3.2 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1.2 0 2.3-.2 3.3-.6"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  toggleLoginPassword.setAttribute('aria-label', visible ? 'Ocultar senha' : 'Mostrar senha');
  toggleLoginPassword.setAttribute('aria-pressed', String(visible));
});
const formMessage = document.getElementById('form-message');
const helpNote = document.getElementById('help-note');
const loginPage = document.querySelector('.login-page');
const studentDashboard = document.getElementById('student-dashboard');
const logoutButtons = document.querySelectorAll('.logout-button');
const profileDialog = document.getElementById('profile-dialog');
const avatarDialog = document.getElementById('avatar-dialog');
const avatarStage = document.getElementById('avatar-stage');
const avatarSkinInput = document.getElementById('avatar-skin');
const avatarHairInput = document.getElementById('avatar-hair');
const avatarClothesSelect = document.getElementById('avatar-clothes');
const avatarClothingColorInput = document.getElementById('avatar-clothing-color');
const languageSelect = document.getElementById('language-select');
const studentThemeButtons = document.querySelectorAll('[data-student-theme]');
let selectedStudentTheme = 'light';
const notificationToggle = document.getElementById('toggle-student-notifications');
const notificationSettingsStatus = document.getElementById('notification-settings-status');
const photoUpload = document.getElementById('photo-upload');
const avatarUpload = document.getElementById('avatar-upload');
const avatarElements = [document.getElementById('sidebar-avatar'), document.getElementById('welcome-avatar')].filter(Boolean);
const feedbackDialog = document.getElementById('feedback-dialog');
const feedbackForm = document.getElementById('feedback-form');
const feedbackMessage = document.getElementById('feedback-message');
const feedbackStatus = document.getElementById('feedback-status');

// A marca Wiseman é fixa no código. Não carregar nem substituir via API/banco de dados.


let selectedRole = 'aluno';
let currentStudentUsername = '';
let studentNoticeItems = [];
let studentNoticeIndex = 0;
let studentNoticeTimer = null;
let studentNotificationPollTimer = null;
let knownStudentNotificationIds = new Set();
let currentStudentName = 'Rudson';
let currentLanguage = 'pt';
let savedAvatar = '';
let pendingAvatar = '';
let savedBackgroundPhoto = '';
let pendingBackgroundPhoto = '';
const settingsKey = 'english-school-student-settings';

function updateStudentGameProgressWidget() {
  const xpEl = document.getElementById('sidebar-xp-value');
  const levelEl = document.getElementById('sidebar-xp-level');
  const rankEl = document.getElementById('sidebar-xp-rank');
  const fillEl = document.getElementById('sidebar-xp-fill');
  const card = document.getElementById('sidebar-xp-card');
  if (!xpEl || !levelEl || !rankEl || !fillEl || !card) return;
  const render = (stats = {}) => {
    const xp = Number(stats.xp) || 0;
    const answers = Number(stats.correct_answers) || 0;
    const level = Math.floor(answers / 100) + 1;
    const stage = (answers % 100) + 1;
    const ranks = ['Iniciante', 'Explorador', 'Comunicador', 'Fluente'];
    xpEl.textContent = xp;
    levelEl.textContent = level;
    rankEl.textContent = ranks[(level - 1) % ranks.length];
    fillEl.style.width = ((stage - 1) / 100 * 100) + '%';
    const track = card.querySelector('.sidebar-xp-track');
    if (track) track.setAttribute('aria-valuenow', String(stage - 1));
  };
  render();
  if (!currentStudentUsername) return;
  const requestedUsername = currentStudentUsername;
  fetch('/api/games/content', { credentials: 'same-origin' })
    .then((response) => response.ok ? response.json() : null)
    .then((data) => { if (data?.stats && currentStudentUsername === requestedUsername) render(data.stats); })
    .catch(() => {});
}

window.addEventListener('storage', updateStudentGameProgressWidget);
window.addEventListener('pageshow', updateStudentGameProgressWidget);
document.body.dataset.role = selectedRole;

const translations = {
  pt: {
    menu: 'MENU', overview: 'Visão geral', myLearning: 'Meu aprendizado', myProgress: 'Meu progresso', student: 'Aluno',
    journey: 'SUA JORNADA EM INGLÊS', helloRudson: 'Olá, Rudson', studentPage: 'Página do aluno',
    welcomeMessage: 'Que bom ter você por aqui. Vamos aprender algo novo hoje?', weeklyGoal: 'META DA SEMANA',
    goalTitle: 'Cada aula é um passo à frente.', goalDescription: 'Crie o hábito de estudar um pouco todos os dias e acompanhe sua evolução.',
    startLearning: 'Começar a aprender', yourPace: 'Seu ritmo', lessonsOfFive: '/ 5 aulas', weeklyGoalStart: 'Sua meta semanal começa aqui',
    continueAtPace: 'CONTINUE NO SEU RITMO', yourLearning: 'Seu aprendizado', oneTrack: '1 trilha disponível',
    beginner: 'INICIANTE', firstSteps: 'PRIMEIROS PASSOS', courseTitle: 'Inglês para o dia a dia',
    courseDescription: 'Aprenda expressões úteis para se apresentar e conversar em situações cotidianas.', trackProgress: 'Progresso da trilha',
    nextLesson: 'PRÓXIMA AULA · 15 MIN', lessonTitle: 'Apresentações e cumprimentos',
    lessonDescription: 'Aprenda a dizer olá, apresentar-se e iniciar uma conversa.', viewTrack: 'Ver trilha',
    footerMessage: 'Feito para acompanhar você em cada passo do aprendizado.', personalize: 'PERSONALIZE',
    profileSettings: 'Configurações de perfil', profilePhoto: 'Foto de perfil', backgroundPhoto: 'Imagem de fundo', layoutColor: 'Cor do layout',
    accentHint: 'Escolha a cor de destaque do painel.', backgroundStyle: 'Fundo do painel', backgroundDefault: 'Clássico',
    backgroundGalaxy: 'Galáxia animada', backgroundDoodles: 'Rabiscos ilustrados', backgroundManga: 'Mangá em alto contraste', backgroundPhotoOption: 'Imagem enviada',
    backgroundNote: 'Envie uma imagem para usá-la como fundo animado do painel. Clique no avatar para escolher a foto do perfil.', suggestImprovements: 'Sugerir melhorias',
    resetSettings: 'Restaurar padrão', saveSettings: 'Salvar preferências', closeSettings: 'Fechar configurações',
    logout: 'Sair', dashboardLabel: 'Painel do aluno', sidebarLabel: 'Navegação do aluno',
    feedbackEyebrow: 'SUA OPINIÃO', feedbackTitle: 'Como está sendo sua experiência?', feedbackLabel: 'Conte o que está achando da página',
    feedbackPlaceholder: 'Sua opinião ajuda a melhorar a página.', sendFeedback: 'Enviar feedback', feedbackSent: 'Obrigado! Seu feedback foi enviado.', feedbackError: 'Não foi possível enviar agora. Tente novamente.',
    skipToContent: 'Pular para o conteúdo', goalAria: 'Meta inicial: zero de cinco aulas concluídas',
    weeklyProgress: 'Progresso da meta semanal', courseProgressAria: 'Progresso da trilha de inglês para o dia a dia',
    nextLessonAria: 'Ir para a próxima aula', avatarStudio: 'ESTÚDIO DO AVATAR', customizeAvatar: 'Personalize seu personagem',
    avatarHint: 'Escolha seu visual e toque em uma emoção ou movimento.', skinTone: 'Tom de pele', hairColor: 'Cabelo', outfit: 'Roupa',
    outfitTee: 'Camiseta', outfitHoodie: 'Moletom', outfitJacket: 'Jaqueta', clothingColor: 'Cor da roupa',
    avatarWave: 'Acenar', avatarDance: 'Dançar', avatarCelebrate: 'Comemorar', avatarAngry: 'Bravo', avatarSad: 'Chorando',
    avatarSleepy: 'Com sono', avatarScared: 'Com medo', chooseAvatarPhoto: 'Escolher foto em vez do personagem',
    useCharacter: 'Usar personagem', saveAvatar: 'Salvar avatar'
  },
  en: {
    menu: 'MENU', overview: 'Overview', myLearning: 'My learning', myProgress: 'My progress', student: 'Student',
    journey: 'YOUR ENGLISH JOURNEY', helloRudson: 'Hello, Rudson', studentPage: 'Student home',
    welcomeMessage: 'Great to have you here. Ready to learn something new today?', weeklyGoal: 'WEEKLY GOAL',
    goalTitle: 'Every lesson is a step forward.', goalDescription: 'Build a daily study habit and keep track of your progress.',
    startLearning: 'Start learning', yourPace: 'Your pace', lessonsOfFive: '/ 5 lessons', weeklyGoalStart: 'Your weekly goal starts here',
    continueAtPace: 'LEARN AT YOUR OWN PACE', yourLearning: 'Your learning', oneTrack: '1 learning path available',
    beginner: 'BEGINNER', firstSteps: 'FIRST STEPS', courseTitle: 'Everyday English',
    courseDescription: 'Learn useful expressions to introduce yourself and chat in everyday situations.', trackProgress: 'Learning path progress',
    nextLesson: 'NEXT LESSON · 15 MIN', lessonTitle: 'Introductions and greetings',
    lessonDescription: 'Learn how to say hello, introduce yourself, and start a conversation.', viewTrack: 'View path',
    footerMessage: 'Here to support you at every step of your learning journey.', personalize: 'PERSONALIZE',
    profileSettings: 'Profile settings', profilePhoto: 'Profile photo', backgroundPhoto: 'Background image', layoutColor: 'Layout color',
    accentHint: 'Choose the dashboard accent color.', backgroundStyle: 'Dashboard background', backgroundDefault: 'Classic',
    backgroundGalaxy: 'Animated galaxy', backgroundDoodles: 'Illustrated doodles', backgroundManga: 'High-contrast manga', backgroundPhotoOption: 'Uploaded image',
    backgroundNote: 'Upload an image to use as the animated dashboard background. Click the avatar to choose a profile photo.', suggestImprovements: 'Suggest improvements',
    resetSettings: 'Restore defaults', saveSettings: 'Save preferences', closeSettings: 'Close settings',
    logout: 'Log out', dashboardLabel: 'Student dashboard', sidebarLabel: 'Student navigation',
    feedbackEyebrow: 'YOUR FEEDBACK', feedbackTitle: 'How is your experience so far?', feedbackLabel: 'Tell us what you think of the page',
    feedbackPlaceholder: 'Your feedback helps us improve the page.', sendFeedback: 'Send feedback', feedbackSent: 'Thank you! Your feedback has been sent.', feedbackError: 'Could not send your feedback. Please try again.',
    skipToContent: 'Skip to content', goalAria: 'Starting goal: zero of five lessons completed',
    weeklyProgress: 'Weekly goal progress', courseProgressAria: 'Everyday English learning path progress',
    nextLessonAria: 'Go to the next lesson', avatarStudio: 'AVATAR STUDIO', customizeAvatar: 'Customize your character',
    avatarHint: 'Choose a look, then tap an emotion or movement.', skinTone: 'Skin tone', hairColor: 'Hair', outfit: 'Outfit',
    outfitTee: 'T-shirt', outfitHoodie: 'Hoodie', outfitJacket: 'Jacket', clothingColor: 'Clothing color',
    avatarWave: 'Wave', avatarDance: 'Dance', avatarCelebrate: 'Celebrate', avatarAngry: 'Angry', avatarSad: 'Crying',
    avatarSleepy: 'Sleepy', avatarScared: 'Scared', chooseAvatarPhoto: 'Use a photo instead',
    useCharacter: 'Use character', saveAvatar: 'Save avatar'
  }
};

function applyLanguage(language) {
  currentLanguage = language;
  document.documentElement.lang = language === 'en' ? 'en' : 'pt-BR';
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    const translated = translations[language][element.dataset.i18n];
    if (translated) element.textContent = translated;
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
    const translated = translations[language][element.dataset.i18nPlaceholder];
    if (translated) element.placeholder = translated;
  });
  languageSelect.value = language;
  document.getElementById('dashboard-content').setAttribute('aria-label', translations[language].dashboardLabel);
  document.querySelector('.dashboard-sidebar').setAttribute('aria-label', translations[language].sidebarLabel);
  // O antigo cartão de meta semanal foi substituído pelo painel de avisos.
  // Mantém compatibilidade caso o cartão volte a existir em outra versão do layout.
  document.querySelector('.goal-card')?.setAttribute('aria-label', translations[language].goalAria);
  document.querySelector('.goal-card .progress-track')?.setAttribute('aria-label', translations[language].weeklyProgress);
  document.querySelector('.course-progress-track').setAttribute('aria-label', translations[language].courseProgressAria);
  document.querySelector('.course-action').setAttribute('aria-label', translations[language].nextLessonAria);
  document.getElementById('dashboard-breadcrumb').textContent = translations[language].overview;
  document.querySelector('.logout-button').setAttribute('aria-label', translations[language].logout);
  document.querySelector('.logout-button').title = translations[language].logout;
  document.querySelector('[data-i18n="helloRudson"]').textContent = `${language === 'en' ? 'Hello' : 'Olá'}, ${currentStudentName}`;
  const profileName = document.querySelector('.profile-details strong');
  if (profileName) profileName.textContent = currentStudentName.trim().split(/\s+/)[0] || currentStudentName;
  document.querySelector('.profile-settings-button').setAttribute('aria-label', language === 'en' ? 'Open profile settings' : 'Abrir configurações de perfil');
  avatarElements.forEach((avatar) => avatar.setAttribute('aria-label', language === 'en' ? 'Customize avatar' : 'Personalizar avatar'));
  const flag = document.getElementById('language-flag');
  flag.innerHTML = language === 'en'
    ? '<svg viewBox="0 0 24 18" role="img" aria-label="United States"><rect width="24" height="18" fill="#fff"/><path stroke="#b22234" stroke-width="2" d="M0 1h24M0 5h24M0 9h24M0 13h24M0 17h24"/><path fill="#3c3b6e" d="M0 0h11v10H0z"/><g fill="#fff"><circle cx="2" cy="2" r=".55"/><circle cx="5" cy="2" r=".55"/><circle cx="8" cy="2" r=".55"/><circle cx="3.5" cy="4" r=".55"/><circle cx="6.5" cy="4" r=".55"/><circle cx="2" cy="6" r=".55"/><circle cx="5" cy="6" r=".55"/><circle cx="8" cy="6" r=".55"/><circle cx="3.5" cy="8" r=".55"/><circle cx="6.5" cy="8" r=".55"/></g></svg>'
    : '<svg viewBox="0 0 24 18" role="img" aria-label="Brasil"><rect width="24" height="18" rx="2" fill="#009739"/><path fill="#ffdf00" d="M12 2 22 9 12 16 2 9z"/><circle cx="12" cy="9" r="4.2" fill="#002776"/><path d="M8.2 8.4c2.8-.8 5.5-.6 7.8.3" fill="none" stroke="#fff" stroke-width=".65"/></svg>';
  document.querySelectorAll('.dialog-close').forEach((button) => button.setAttribute('aria-label', translations[language].closeSettings));
  document.title = studentDashboard.hidden ? 'Login | English School' : `${translations[language].overview} | English School`;
}

const defaultAvatarStyle = { skin: '#d99b72', hair: '#392638', clothes: '#8e58cc', outfit: 'hoodie' };
let savedAvatarStyle = { ...defaultAvatarStyle };
let previewAvatarState = 'idle';

function avatarSvg(look, state = 'idle') {
  const outfit = look.outfit || 'tee';
  const hood = outfit === 'hoodie' ? `<path d="M49 103q1-24 31-25 30 1 31 25l-9 13H58z" fill="${look.clothes}" stroke="#38283f" stroke-width="3"/>` : '';
  const jacket = outfit === 'jacket' ? `<path d="M54 101l26 9 26-9 13 52H43z" fill="${look.clothes}" stroke="#38283f" stroke-width="3"/><path d="M80 110v42" stroke="#f7d976" stroke-width="3"/>` : `<path d="M56 101q24 13 48 0l10 52H46z" fill="${look.clothes}" stroke="#38283f" stroke-width="3"/>`;
  return `<svg class="funko-avatar state-${state}" viewBox="0 0 160 200" role="img" aria-label="Avatar ilustrado personalizado">
    <ellipse cx="80" cy="190" rx="43" ry="7" fill="#211a2b" opacity=".14"/>
    <g class="avatar-body">
      <path d="M62 145v30h19v-31M83 144v31h18v-31" fill="#393148" stroke="#211a2b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M56 171q-5 0-8 8v5h35v-8q-2-5-8-5zM83 176v8h36v-5q-3-8-9-8h-19z" fill="#f5f1ff" stroke="#30253c" stroke-width="3" stroke-linejoin="round"/>
      <path class="arm-left" d="M54 104q-16 6-18 31l-3 15q-1 8 7 9 7 1 9-7l7-25" fill="${look.skin}" stroke="#38283f" stroke-width="4" stroke-linecap="round"/>
      <path class="arm-right" d="M106 104q16 6 18 31l3 15q1 8-7 9-7 1-9-7l-7-25" fill="${look.skin}" stroke="#38283f" stroke-width="4" stroke-linecap="round"/>
      ${hood}${jacket}
      <path d="M70 94h20v17H70z" fill="${look.skin}" stroke="#38283f" stroke-width="3"/>
      <path d="M35 58q0-43 45-43t45 43v17q-2 35-45 39Q37 108 35 75z" fill="${look.skin}" stroke="#38283f" stroke-width="4"/>
      <path d="M36 61q-4-42 34-47 35-8 52 19 5 9 4 25-14-3-24-15-20 16-65 18z" fill="${look.hair}" stroke="#38283f" stroke-width="4" stroke-linejoin="round"/>
      <g class="face-eyes"><ellipse cx="64" cy="69" rx="4" ry="6" fill="#30253c"/><ellipse cx="96" cy="69" rx="4" ry="6" fill="#30253c"/></g>
      <g class="face-neutral"><path d="M68 87q12 9 24 0" fill="none" stroke="#713d4c" stroke-width="3" stroke-linecap="round"/></g>
      <g class="face-angry"><path d="m57 62 14 5m32-5-14 5" stroke="#392638" stroke-width="4" stroke-linecap="round"/><path d="M69 89q11-8 22 0" fill="none" stroke="#713d4c" stroke-width="3"/></g>
      <g class="face-sad"><path d="M68 91q12-9 24 0" fill="none" stroke="#713d4c" stroke-width="3"/><path class="tear" d="M103 77q-7 10 0 14 7-4 0-14" fill="#67c9f5"/></g>
      <g class="face-sleepy"><path d="M59 70q5 5 10 0m22 0q5 5 10 0" fill="none" stroke="#30253c" stroke-width="4" stroke-linecap="round"/><text x="109" y="44" fill="#8e58cc" font-size="17" font-weight="700">z</text></g>
      <g class="face-scared"><ellipse cx="64" cy="69" rx="5" ry="8" fill="#30253c"/><ellipse cx="96" cy="69" rx="5" ry="8" fill="#30253c"/><ellipse cx="80" cy="89" rx="6" ry="8" fill="#713d4c"/></g>
      <g class="face-happy"><path d="M66 83q14 20 28 0" fill="#fff" stroke="#713d4c" stroke-width="3" stroke-linejoin="round"/></g>
    </g>
  </svg>`;
}

function showAvatar(photo = savedAvatar) {
  avatarElements.forEach((avatar) => {
    avatar.style.backgroundImage = photo ? `url("${photo}")` : '';
    avatar.classList.toggle('has-photo', Boolean(photo));
    avatar.classList.toggle('has-generated-avatar', !photo);
    avatar.innerHTML = photo ? '' : avatarSvg(savedAvatarStyle, 'idle');
  });
  if (avatarStage) avatarStage.innerHTML = avatarSvg(savedAvatarStyle, previewAvatarState);
}

function applyPreferences(preferences) {
  document.body.style.setProperty('--student-accent', preferences.color || '#8e58cc');
  selectedStudentTheme = ['light', 'dark', 'galaxy'].includes(preferences.theme)
    ? preferences.theme
    : (preferences.background === 'galaxy' ? 'galaxy' : preferences.appearance === 'dark' ? 'dark' : 'light');
  document.body.dataset.theme = selectedStudentTheme === 'light' ? 'light' : 'dark';
  savedBackgroundPhoto = preferences.backgroundPhoto || '';
  if (savedBackgroundPhoto) {
    document.body.style.setProperty('--dashboard-background-image', `url("${savedBackgroundPhoto}")`);
  } else {
    document.body.style.removeProperty('--dashboard-background-image');
  }
  const selectedBackground = selectedStudentTheme === 'galaxy' ? 'galaxy' : 'default';
  document.body.dataset.background = selectedBackground;
  savedAvatar = typeof preferences.avatar === 'string' ? preferences.avatar : '';
  savedAvatarStyle = { ...defaultAvatarStyle, ...(preferences.avatarStyle || {}) };
  showAvatar(savedAvatar);
  avatarSkinInput.value = savedAvatarStyle.skin;
  avatarHairInput.value = savedAvatarStyle.hair;
  avatarClothingColorInput.value = savedAvatarStyle.clothes;
  avatarClothesSelect.value = savedAvatarStyle.outfit;
  studentThemeButtons.forEach((button) => {
    const active = button.dataset.studentTheme === selectedStudentTheme;
    button.classList.toggle('is-selected', active);
    button.setAttribute('aria-pressed', String(active));
  });
  updateStudentNotificationSettings(preferences.notificationsEnabled === true);
}

try {
  const savedSettings = JSON.parse(localStorage.getItem(settingsKey) || '{}');
  applyPreferences(savedSettings);
  const savedLanguage = localStorage.getItem('english-school-language');
  if (savedLanguage === 'en' || savedLanguage === 'pt') currentLanguage = savedLanguage;
} catch {
  applyPreferences({});
}
applyLanguage(currentLanguage);
updateStudentGameProgressWidget();

const assignedLessonsSection = document.getElementById('assigned-lessons-section');
const assignedLessonsList = document.getElementById('assigned-lessons-list');
const studentLessonScreen = document.getElementById('student-lesson-screen');
const studentAttachmentUrls = new Map();
let currentAssignedLessons = [];
let activeStudentLesson = null;
let activeStudentFileIndex = 0;
let studentImageZoom = 1;

function clearStudentAttachmentUrls() {
  studentAttachmentUrls.forEach((url) => URL.revokeObjectURL(url));
  studentAttachmentUrls.clear();
}

function escapeStudentText(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function studentFileKind(file) {
  const type = String(file.type || '').toLowerCase();
  const name = String(file.name || '').toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (type.startsWith('audio/')) return 'audio';
  if (type.startsWith('video/')) return 'video';
  if (type.startsWith('text/') || /\.(txt|csv|md|log)$/.test(name)) return 'text';
  if (/\.(doc|docx|xls|xlsx|ppt|pptx)$/.test(name)) return 'document';
  return 'file';
}

function studentFileIcon(kind) {
  return ({ image: '▧', pdf: 'PDF', audio: '♫', video: '▶', text: 'TXT', document: 'DOC', file: '↧' })[kind] || '↧';
}

function renderAssignedLessonList() {
  if (!currentAssignedLessons.length) return;
  assignedLessonsList.innerHTML = currentAssignedLessons.map((lesson, lessonIndex) => {
    const attachments = Array.isArray(lesson.attachments) ? lesson.attachments : [];
    const files = attachments.map((file, fileIndex) => {
      const id = escapeStudentText(file.id);
      const name = escapeStudentText(file.name || 'Arquivo anexado');
      const kind = studentFileKind(file);
      const preview = kind === 'image'
        ? `<img data-student-attachment="${id}" alt="Prévia de ${name}" loading="lazy">`
        : `<span>${studentFileIcon(kind)}</span>`;
      return `<button class="assigned-lesson-file-card" type="button" data-open-assigned-lesson="${lessonIndex}" data-open-file="${fileIndex}"><span class="assigned-file-preview assigned-file-${kind}">${preview}</span><span class="assigned-file-details"><strong>${name}</strong><small>${studentFileIcon(kind)} · Abrir na lição</small></span><span class="assigned-file-arrow" aria-hidden="true">→</span></button>`;
    }).join('');
    return `<article class="assigned-lesson-card"><div class="assigned-lesson-card-heading"><div><p>${escapeStudentText(lesson.level || '')}</p><h3>${escapeStudentText(lesson.title || 'Lição')}</h3></div><button class="assigned-lesson-open" type="button" data-open-assigned-lesson="${lessonIndex}" data-open-file="0">Abrir lição <span aria-hidden="true">→</span></button></div><div class="assigned-lesson-files-list">${files || '<p>Esta lição não tem arquivos anexados. Abra para responder e fazer anotações.</p>'}</div></article>`;
  }).join('');
}

function renderStudentLessonFile() {
  if (!activeStudentLesson || !studentLessonScreen) return;
  const files = Array.isArray(activeStudentLesson.attachments) ? activeStudentLesson.attachments : [];
  const viewer = document.getElementById('student-lesson-viewer-content');
  const fileNav = document.getElementById('student-lesson-file-nav');
  const file = files[activeStudentFileIndex];
  if (!file) {
    document.getElementById('student-lesson-title').textContent = activeStudentLesson.title || 'Lição';
    viewer.innerHTML = '<div class="student-file-empty">Esta lição não tem arquivos anexados. Use o bloco ao lado para responder ou registrar suas anotações.</div>';
    fileNav.innerHTML = '';
    return;
  }
  const name = escapeStudentText(file.name || 'Arquivo da lição');
  const kind = studentFileKind(file);
  document.getElementById('student-lesson-title').textContent = file.name || activeStudentLesson.title || 'Lição';
  let url = studentAttachmentUrls.get(String(file.id));
  if (!url) {
    viewer.innerHTML = '<div class="student-file-empty">Carregando arquivo da lição…</div>';
    fetch(`/api/files/${encodeURIComponent(file.id)}/content`, { credentials: 'same-origin' })
      .then((response) => { if (!response.ok) throw new Error('Arquivo indisponível'); return response.blob(); })
      .then((blob) => {
        const objectUrl = URL.createObjectURL(blob);
        studentAttachmentUrls.set(String(file.id), objectUrl);
        assignedLessonsList?.querySelectorAll('img[data-student-attachment]').forEach((image) => {
          if (image.dataset.studentAttachment === String(file.id)) image.src = objectUrl;
        });
        if (activeStudentLesson === lessonForFile && activeStudentFileIndex === fileIndexForFile) renderStudentLessonFile();
      })
      .catch(() => { if (activeStudentLesson === lessonForFile && activeStudentFileIndex === fileIndexForFile) viewer.innerHTML = '<div class="student-file-empty">Não foi possível carregar este arquivo. Tente novamente.</div>'; });
    const lessonForFile = activeStudentLesson;
    const fileIndexForFile = activeStudentFileIndex;
    fileNav.innerHTML = files.length > 1 ? `<span>Lição ${activeStudentFileIndex + 1} de ${files.length}</span>` : '<span>1 lição</span>';
    return;
  }
  let preview = '';
  if (kind === 'image') {
    studentImageZoom = 1;
    preview = `<div class="student-image-preview"><div class="student-image-controls" role="group" aria-label="Controles de zoom da imagem"><button type="button" data-image-zoom="out" aria-label="Diminuir zoom">−</button><span data-image-zoom-level>100%</span><button type="button" data-image-zoom="in" aria-label="Aumentar zoom">+</button><button type="button" data-image-zoom="reset">Ajustar</button></div><div class="student-image-viewport"><img class="student-file-image" src="${url}" alt="${name}" style="width: 100%"></div></div>`;
  } else if (kind === 'pdf') {
    preview = `<iframe class="student-file-pdf" src="${url}#toolbar=1" title="${name}"></iframe>`;
  } else if (kind === 'audio') {
    preview = `<div class="student-file-media"><p>${name}</p><audio controls autoplay src="${url}"></audio></div>`;
  } else if (kind === 'video') {
    preview = `<video class="student-file-video" controls autoplay src="${url}"></video>`;
  } else if (kind === 'text') {
    preview = `<iframe class="student-file-text" src="${url}" title="${name}"></iframe>`;
  } else {
    preview = `<div class="student-file-empty"><span class="student-file-type-icon">${studentFileIcon(kind)}</span><h3>${name}</h3><p>Este formato não pode ser exibido diretamente no navegador. Baixe o arquivo para abrir e responder.</p><a class="student-file-download" href="${url}" download="${name}">Baixar ${name}</a></div>`;
  }
  viewer.innerHTML = `<div class="student-file-name">${name}</div>${preview}`;
  fileNav.innerHTML = files.length > 1
    ? `<button type="button" data-student-file-step="-1" ${activeStudentFileIndex === 0 ? 'disabled' : ''}>← Lição anterior</button><span>Lição ${activeStudentFileIndex + 1} de ${files.length}</span><button type="button" data-student-file-step="1" ${activeStudentFileIndex === files.length - 1 ? 'disabled' : ''}>Próxima lição →</button>`
    : `<span>1 lição</span>`;
}

function sanitizeStudentNoteHtml(html) {
  const parser = document.createElement('template');
  parser.innerHTML = String(html || '');
  const allowedTags = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'P', 'DIV', 'BR', 'UL', 'OL', 'LI', 'SPAN', 'FONT', 'H2', 'H3', 'BLOCKQUOTE']);
  const cleanNode = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.textContent || '');
    if (node.nodeType !== Node.ELEMENT_NODE) return document.createDocumentFragment();
    const tag = node.tagName;
    const fragment = document.createDocumentFragment();
    if (!allowedTags.has(tag)) {
      [...node.childNodes].forEach((child) => fragment.append(cleanNode(child)));
      return fragment;
    }
    const element = document.createElement(tag === 'FONT' ? 'span' : tag.toLowerCase());
    const styles = ['color', 'backgroundColor', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'textDecoration', 'textAlign'];
    styles.forEach((property) => {
      const value = node.style[property];
      if (!value) return;
      const cssProperty = property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      if (CSS.supports(cssProperty, value)) element.style[property] = value;
    });
    if (tag === 'FONT') {
      const color = node.getAttribute('color');
      if (color && CSS.supports('color', color)) element.style.color = color;
      const fontSizes = { 1: '10px', 2: '13px', 3: '16px', 4: '18px', 5: '24px', 6: '32px', 7: '48px' };
      if (!element.style.fontSize && fontSizes[node.getAttribute('size')]) element.style.fontSize = fontSizes[node.getAttribute('size')];
    }
    [...node.childNodes].forEach((child) => element.append(cleanNode(child)));
    return element;
  };
  const clean = document.createElement('div');
  [...parser.content.childNodes].forEach((node) => clean.append(cleanNode(node)));
  return clean.innerHTML;
}

function studentNoteKey(lesson, lessonIndex, file, fileIndex) {
  const usernameKey = encodeURIComponent(String(currentStudentUsername).trim().toLocaleLowerCase('pt-BR'));
  const lessonKey = encodeURIComponent(String(lesson.id || lessonIndex));
  const fileKey = file ? encodeURIComponent(String(file.id || fileIndex)) : 'sem-arquivo';
  return `english-school-student-note:${usernameKey}:${lessonKey}:${fileKey}`;
}

function loadStudentLessonNotes() {
  if (!activeStudentLesson) return;
  const notes = document.getElementById('student-lesson-notes-input');
  const lessonIndex = currentAssignedLessons.indexOf(activeStudentLesson);
  const files = Array.isArray(activeStudentLesson.attachments) ? activeStudentLesson.attachments : [];
  const file = files[activeStudentFileIndex];
  const noteKey = studentNoteKey(activeStudentLesson, lessonIndex, file, activeStudentFileIndex);
  notes.dataset.noteKey = noteKey;
  notes.innerHTML = '';
  document.getElementById('student-lesson-notes-status').textContent = 'Carregando anotações…';
  schoolApi(`/api/lessons/${encodeURIComponent(activeStudentLesson.id)}/notes?fileId=${encodeURIComponent(file?.id || '')}`)
    .then((result) => { if (notes.dataset.noteKey === noteKey) notes.innerHTML = sanitizeStudentNoteHtml(result.content || ''); })
    .catch(() => { document.getElementById('student-lesson-notes-status').textContent = 'Não foi possível carregar as anotações'; });
}

function openStudentLesson(lessonIndex, fileIndex = 0) {
  const lesson = currentAssignedLessons[lessonIndex];
  if (!lesson || !studentLessonScreen) return;
  activeStudentLesson = lesson;
  activeStudentFileIndex = Math.max(0, Math.min(fileIndex, (lesson.attachments || []).length - 1));
  document.getElementById('student-lesson-title').textContent = lesson.title || 'Lição';
  document.getElementById('student-lesson-level').textContent = lesson.level || 'LIÇÃO ATRIBUÍDA';
  loadStudentLessonNotes();
  assignedLessonsList.hidden = true;
  studentLessonScreen.hidden = false;
  document.getElementById('dashboard-home')?.classList.add('lesson-focused');
  document.getElementById('student-dashboard')?.classList.add('lesson-focused-dashboard');
  renderStudentLessonFile();
  document.getElementById('student-lesson-title').focus();
}

async function showAssignedLessons(username) {
  if (!assignedLessonsSection || !assignedLessonsList) return;
  clearStudentAttachmentUrls();
  currentAssignedLessons = [];
  activeStudentLesson = null;
  assignedLessonsList.innerHTML = '';
  assignedLessonsList.hidden = false;
  if (studentLessonScreen) studentLessonScreen.hidden = true;
  document.getElementById('dashboard-home')?.classList.remove('lesson-focused');
  document.getElementById('student-dashboard')?.classList.remove('lesson-focused-dashboard');
  assignedLessonsSection.hidden = true;
  try {
    const result = await schoolApi('/api/lessons');
    currentAssignedLessons = Array.isArray(result.lessons) ? result.lessons : [];
    if (!currentAssignedLessons.length) return;
    renderAssignedLessonList();
    assignedLessonsSection.hidden = false;
  } catch {
    assignedLessonsList.innerHTML = '<p>Não foi possível carregar as lições ou seus arquivos neste navegador.</p>';
    assignedLessonsSection.hidden = false;
  }
}

document.getElementById('assigned-lessons-list')?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-open-assigned-lesson]');
  if (button) openStudentLesson(Number(button.dataset.openAssignedLesson), Number(button.dataset.openFile || 0));
});
document.getElementById('student-lesson-back')?.addEventListener('click', () => {
  if (studentLessonScreen) studentLessonScreen.hidden = true;
  assignedLessonsList.hidden = false;
  document.getElementById('dashboard-home')?.classList.remove('lesson-focused');
  document.getElementById('student-dashboard')?.classList.remove('lesson-focused-dashboard');
});
document.getElementById('student-lesson-file-nav')?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-student-file-step]');
  if (!button || button.disabled) return;
  saveStudentNotes();
  activeStudentFileIndex += Number(button.dataset.studentFileStep);
  savedStudentNoteRange = null;
  loadStudentLessonNotes();
  renderStudentLessonFile();
});
document.getElementById('student-lesson-viewer-content')?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-image-zoom]');
  if (!button) return;
  const action = button.dataset.imageZoom;
  if (action === 'in') studentImageZoom = Math.min(3, studentImageZoom + 0.25);
  else if (action === 'out') studentImageZoom = Math.max(0.5, studentImageZoom - 0.25);
  else studentImageZoom = 1;
  const image = document.querySelector('.student-image-preview .student-file-image');
  const level = document.querySelector('[data-image-zoom-level]');
  if (image) image.style.width = `${studentImageZoom * 100}%`;
  if (level) level.textContent = `${Math.round(studentImageZoom * 100)}%`;
});
const studentNotesEditor = document.getElementById('student-lesson-notes-input');
let savedStudentNoteRange = null;

let studentNotesSaveTimer;
function saveStudentNotes() {
  if (!studentNotesEditor?.dataset.noteKey || !activeStudentLesson) return;
  const status = document.getElementById('student-lesson-notes-status');
  status.textContent = 'Salvando…';
  window.clearTimeout(studentNotesSaveTimer);
  studentNotesSaveTimer = window.setTimeout(async () => {
    const file = activeStudentLesson.attachments?.[activeStudentFileIndex];
    try {
      await schoolApi(`/api/lessons/${encodeURIComponent(activeStudentLesson.id)}/notes`, { method: 'PUT', body: { fileId: file?.id || '', content: sanitizeStudentNoteHtml(studentNotesEditor.innerHTML) } });
      status.textContent = 'Salvo no servidor';
    } catch { status.textContent = 'Não foi possível salvar as anotações'; }
  }, 350);
}

studentNotesEditor?.addEventListener('input', saveStudentNotes);
studentNotesEditor?.addEventListener('keyup', () => {
  const selection = window.getSelection();
  if (selection?.rangeCount && studentNotesEditor.contains(selection.anchorNode)) {
    savedStudentNoteRange = selection.getRangeAt(0).cloneRange();
  }
});
studentNotesEditor?.addEventListener('mouseup', () => {
  const selection = window.getSelection();
  if (selection?.rangeCount && studentNotesEditor.contains(selection.anchorNode)) {
    savedStudentNoteRange = selection.getRangeAt(0).cloneRange();
  }
});

function restoreStudentNoteSelection() {
  if (!studentNotesEditor) return;
  studentNotesEditor.focus();
  const selection = window.getSelection();
  if (savedStudentNoteRange && selection) {
    selection.removeAllRanges();
    selection.addRange(savedStudentNoteRange);
  }
}

function applyStudentNoteCommand(command, value = null) {
  if (!studentNotesEditor) return;
  restoreStudentNoteSelection();
  document.execCommand('styleWithCSS', false, true);
  document.execCommand(command, false, value);
  saveStudentNotes();
}

document.querySelector('.student-notes-toolbar')?.addEventListener('mousedown', (event) => {
  if (event.target.closest('button')) event.preventDefault();
});
document.querySelector('.student-notes-toolbar')?.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-note-command]');
  if (button) applyStudentNoteCommand(button.dataset.noteCommand);
});
document.querySelector('.student-notes-toolbar')?.addEventListener('change', (event) => {
  const control = event.target.closest('select[data-note-command]');
  if (!control || !control.value) return;
  applyStudentNoteCommand(control.dataset.noteCommand, control.value);
  control.selectedIndex = 0;
});
document.getElementById('student-note-color')?.addEventListener('input', (event) => {
  applyStudentNoteCommand('foreColor', event.target.value);
});
document.getElementById('student-note-highlight')?.addEventListener('input', (event) => {
  applyStudentNoteCommand('hiliteColor', event.target.value);
});

roleButtons.forEach((button) => {
  button.addEventListener('click', () => {
    selectedRole = button.dataset.role;
    loginPage.dataset.role = selectedRole;
    document.body.dataset.role = selectedRole;

    roleButtons.forEach((roleButton) => {
      const isActive = roleButton === button;
      roleButton.classList.toggle('active', isActive);
      roleButton.setAttribute('aria-pressed', String(isActive));
    });

    roleDescription.textContent = selectedRole === 'professor'
      ? 'Entre para acessar sua área de professor.'
      : 'Entre para continuar sua jornada de aprendizado.';
    helpNote.hidden = selectedRole === 'professor';
    passwordInput.maxLength = selectedRole === 'aluno' ? 6 : 80;
    formMessage.textContent = '';
  });
});

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const username = loginInput.value.trim();
  const password = passwordInput.value;
  const loginButton = loginForm.querySelector('[type="submit"]');
  loginButton.disabled = true;
  formMessage.textContent = 'Conectando ao servidor…';
  try {
    const result = await schoolApi('/api/auth/login', { method: 'POST', body: { username, password, role: selectedRole } });
    const user = result.user;
    formMessage.textContent = '';
    if (user.role === 'teacher' || user.role === 'admin') {
      window.showSchoolTeacherPortal(user);
      return;
    }
    currentStudentUsername = user.username;
    currentStudentName = user.name || user.username;
    const displayName = currentStudentName.trim().split(/\s+/)[0] || currentStudentName;
    document.querySelector('[data-i18n="helloRudson"]').textContent = `Olá, ${currentStudentName}`;
    const profileName = document.querySelector('.profile-details strong');
    if (profileName) profileName.textContent = displayName;
    loginPage.hidden = true;
    studentDashboard.hidden = false;
    document.body.dataset.view = 'dashboard';
    applyLanguage(currentLanguage);
    schoolApi('/api/settings')
      .then((resultSettings) => applyPreferences(resultSettings.settings || {}))
      .catch(() => applyPreferences({}));
    showAssignedLessons(currentStudentUsername);
    initializeStudentNoticeBoard();
    initializeStudentPushNotifications();
    updateStudentGameProgressWidget();
    document.getElementById('dashboard-title').focus();
  } catch (error) {
    formMessage.textContent = error.message || 'Login ou senha incorretos.';
  } finally { loginButton.disabled = false; }
});

async function initializeStudentPushNotifications() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    updateStudentNotificationSettings(false, 'Este navegador não oferece suporte a notificações push.');
    return;
  }
  try {
    const registration = await navigator.serviceWorker.register('/service-worker.js');
    if (Notification.permission === 'granted' && localStorage.getItem('english-school-notifications-enabled') === 'true') {
      await subscribeStudentPush(registration);
    }
  } catch (error) {
    console.warn('Push notification initialization failed:', error);
  }
}
async function subscribeStudentPush(registration) {
  const keyResult = await fetch('/api/notifications/public-key').then((response) => response.json());
  if (!keyResult.publicKey) throw new Error('A escola ainda não configurou o serviço de notificações.');
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: decodePushKey(keyResult.publicKey)
  });
  await schoolApi('/api/notifications/subscriptions', { method: 'POST', body: { subscription: subscription.toJSON() } });
}
function updateStudentNotificationSettings(enabled, message = '') {
  if (notificationToggle) {
    notificationToggle.setAttribute('aria-checked', String(enabled));
    notificationToggle.setAttribute('aria-label', enabled ? 'Notificações ligadas' : 'Notificações desligadas');
    notificationToggle.textContent = enabled ? 'Ligado' : 'Desligado';
    notificationToggle.classList.toggle('is-enabled', enabled);
  }
  if (notificationSettingsStatus) {
    notificationSettingsStatus.textContent = message || (enabled
      ? 'Permissão concedida neste navegador. Você receberá avisos enquanto estiver usando o site.'
      : 'Ative para permitir que este navegador mostre notificações da escola.');
  }
}
async function syncStudentNotificationToggle() {
  const supported = 'Notification' in window;
  const enabled = supported
    && localStorage.getItem('english-school-notifications-enabled') === 'true'
    && Notification.permission === 'granted';
  updateStudentNotificationSettings(enabled, !supported
    ? 'Este navegador não oferece suporte a notificações.'
    : Notification.permission === 'denied'
      ? 'A permissão foi bloqueada. Libere as notificações nas configurações do navegador.'
      : '');
}
async function toggleStudentBrowserNotifications() {
  if (!('Notification' in window)) {
    updateStudentNotificationSettings(false, 'Este navegador não oferece suporte a notificações.');
    return;
  }
  const currentlyEnabled = localStorage.getItem('english-school-notifications-enabled') === 'true';
  try {
    if (currentlyEnabled) {
      const registration = 'serviceWorker' in navigator
        ? await navigator.serviceWorker.getRegistration('/service-worker.js')
        : null;
      const subscription = registration && 'pushManager' in registration
        ? await registration.pushManager.getSubscription()
        : null;
      if (subscription) {
        try { await schoolApi('/api/notifications/subscriptions', { method: 'DELETE', body: { endpoint: subscription.endpoint } }); }
        finally { await subscription.unsubscribe(); }
      }
      localStorage.setItem('english-school-notifications-enabled', 'false');
      updateStudentNotificationSettings(false, 'Notificações desligadas neste navegador. A permissão do navegador continua válida, mas o site não enviará avisos.');
      return;
    }

    // A solicitação nativa é disparada diretamente pelo clique do aluno.
    const permission = Notification.permission === 'default'
      ? await Notification.requestPermission()
      : Notification.permission;
    if (permission !== 'granted') {
      localStorage.setItem('english-school-notifications-enabled', 'false');
      updateStudentNotificationSettings(false, permission === 'denied'
        ? 'Você bloqueou as notificações. Para permitir, altere a permissão nas configurações do navegador.'
        : 'Você não concedeu a permissão para notificações.');
      return;
    }

    localStorage.setItem('english-school-notifications-enabled', 'true');
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      try {
        const registration = await navigator.serviceWorker.register('/service-worker.js');
        await subscribeStudentPush(registration);
        updateStudentNotificationSettings(true, 'Notificações ativadas neste navegador, inclusive com o site em segundo plano.');
      } catch (pushError) {
        updateStudentNotificationSettings(true, 'Permissão concedida. Avisos aparecerão enquanto o site estiver aberto; notificações com o site fechado dependem da configuração de envio push da escola.');
      }
    } else {
      updateStudentNotificationSettings(true, 'Permissão concedida. As notificações serão exibidas enquanto o site estiver aberto.');
    }
  } catch (error) {
    localStorage.setItem('english-school-notifications-enabled', 'false');
    updateStudentNotificationSettings(false, error.message || 'Não foi possível ativar as notificações agora.');
  }
}
notificationToggle?.addEventListener('click', toggleStudentBrowserNotifications);
function decodePushKey(value) {
  const padding = '='.repeat((4 - value.length % 4) % 4);
  const raw = atob((value + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}
function showStudentNotificationToast(item) {
  let stack = document.querySelector('.student-notification-stack');
  if (!stack) { stack = document.createElement('div'); stack.className = 'student-notification-stack'; stack.setAttribute('aria-label', 'Novas notificações'); document.body.appendChild(stack); }
  const toast = document.createElement('button');
  toast.type = 'button'; toast.className = 'student-notification-toast'; toast.innerHTML = '<strong></strong><span></span>';
  const isBirthday = item.notification_type === 'birthday';
  toast.querySelector('strong').textContent = item.notification_type === 'word_of_day' ? 'PALAVRA DO DIA' : (isBirthday ? 'FELIZ ANIVERSÁRIO' : (item.title || 'Nova notificação'));
  toast.querySelector('span').textContent = item.notification_type === 'word_of_day' ? `Palavra: ${item.title || ''}\n${item.body || ''}` : (item.body || '');
  if (localStorage.getItem('english-school-notifications-enabled') === 'true' && 'Notification' in window && Notification.permission === 'granted') {
    try { new Notification(item.notification_type === 'word_of_day' ? 'PALAVRA DO DIA' : (isBirthday ? 'FELIZ ANIVERSÁRIO' : (item.title || 'Wiseman')),  { body: item.notification_type === 'word_of_day' ? `Palavra: ${item.title || ''}\n${item.body || ''}` : (item.body || ''), icon: '/favicon.ico' }); } catch { /* In-page toast remains available. */ }
  }
  toast.addEventListener('click', () => { window.location.href = item.target_url || '/'; });
  stack.appendChild(toast);
  window.setTimeout(() => { toast.classList.add('is-leaving'); window.setTimeout(() => { toast.remove(); if (!stack.children.length) stack.remove(); }, 250); }, 10000);
}
function renderStudentNotice(index, animate = true) {
  const slide = document.getElementById('student-notice-slide'), dots = document.getElementById('student-notice-dots'), counter = document.getElementById('student-notice-counter');
  if (!slide || !dots || !counter) return;
  const items = studentNoticeItems;
  if (!items.length) {
    document.getElementById('student-notice-type').textContent = 'WISEMAN';
    document.getElementById('student-notice-title').textContent = 'Nenhum aviso por enquanto';
    document.getElementById('student-notice-body').textContent = 'Quando houver novidades, elas aparecerão aqui.';
    dots.replaceChildren(); counter.textContent = '0 avisos'; return;
  }
  studentNoticeIndex = (index + items.length) % items.length;
  const item = items[studentNoticeIndex];
  const isWordOfDay = item.notification_type === 'word_of_day';
  const isBirthday = item.notification_type === 'birthday';
  slide.classList.toggle('is-word-of-day', isWordOfDay);
  slide.classList.toggle('is-school-notice', !isWordOfDay);
  const update = () => {
    const heading = document.getElementById('student-notice-heading');
    const eyebrow = document.getElementById('student-notice-eyebrow');
    if (heading) heading.textContent = isWordOfDay ? 'PALAVRA DO DIA' : (isBirthday ? 'FELIZ ANIVERSÁRIO' : 'AVISO');
    if (eyebrow) {
      eyebrow.textContent = isWordOfDay ? '' : (isBirthday ? 'UMA MENSAGEM ESPECIAL DA WISEMAN' : 'DATAS E COMUNICADOS');
      eyebrow.hidden = isWordOfDay;
    }
    const noticeType = document.getElementById('student-notice-type');
    noticeType.textContent = '';
    noticeType.hidden = isWordOfDay;
    document.getElementById('student-notice-title').textContent = item.title || 'Aviso';
    document.getElementById('student-notice-body').textContent = item.body || '';
    dots.replaceChildren();
    items.forEach((notice, position) => {
      const dot = document.createElement('button'); dot.type = 'button';
      dot.className = 'notice-dot' + (position === studentNoticeIndex ? ' active' : '');
      dot.setAttribute('aria-label', 'Mostrar aviso ' + (position + 1));
      dot.setAttribute('aria-current', position === studentNoticeIndex ? 'true' : 'false');
      dot.addEventListener('click', () => { renderStudentNotice(position); restartStudentNoticeTimer(); });
      dots.appendChild(dot);
    });
    counter.textContent = (studentNoticeIndex + 1) + ' de ' + items.length;
  };
  if (!animate) { slide.classList.remove('notice-enter','notice-exit'); update(); return; }
  slide.classList.remove('notice-enter'); slide.classList.add('notice-exit');
  window.setTimeout(() => { update(); slide.classList.remove('notice-exit'); void slide.offsetWidth; slide.classList.add('notice-enter'); }, 260);
}
function restartStudentNoticeTimer() {
  if (studentNoticeTimer) window.clearInterval(studentNoticeTimer);
  if (studentNoticeItems.length > 1) studentNoticeTimer = window.setInterval(() => renderStudentNotice(studentNoticeIndex + 1), 10000);
}
async function refreshStudentNoticeBoard(initial = false) {
  try {
    const inbox = await schoolApi('/api/notifications/inbox'), notifications = inbox.notifications || [];
    studentNoticeItems = notifications.filter((item) => item.notification_type === 'notice' || item.notification_type === 'word_of_day' || item.notification_type === 'birthday');
    renderStudentNotice(Math.min(studentNoticeIndex, Math.max(0, studentNoticeItems.length - 1)), !initial);
    restartStudentNoticeTimer();
    notifications.slice().reverse().forEach((item) => {
      const id = String(item.id || '');
      if (!id || knownStudentNotificationIds.has(id)) return;
      if (!initial || !item.read_at) showStudentNotificationToast(item);
      knownStudentNotificationIds.add(id);
    });
  } catch (error) { console.warn('Não foi possível atualizar o painel de avisos:', error); }
}
function initializeStudentNoticeBoard() {
  knownStudentNotificationIds = new Set();
  if (studentNotificationPollTimer) window.clearInterval(studentNotificationPollTimer);
  refreshStudentNoticeBoard(true);
  studentNotificationPollTimer = window.setInterval(() => {
    if (!studentDashboard.hidden && currentStudentUsername) refreshStudentNoticeBoard(false);
  }, 30000);
}
document.getElementById('enable-push-notifications')?.addEventListener('click', async (event) => {
  const button = event.currentTarget;
  try {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) throw new Error('Este navegador não oferece suporte a notificações push.');
    const keyResult = await fetch('/api/notifications/public-key').then((response) => response.json());
    if (!keyResult.publicKey) throw new Error('O servidor ainda precisa configurar as chaves VAPID para ativar notificações.');
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('Permissão de notificações não concedida.');
    const registration = await navigator.serviceWorker.register('/service-worker.js');
    let existing = await registration.pushManager.getSubscription();
    if (existing) {
      await schoolApi('/api/notifications/subscriptions', { method: 'DELETE', body: { endpoint: existing.endpoint } });
      await existing.unsubscribe();
      button.textContent = 'Ativar notificações';
      alert('Notificações desativadas neste dispositivo.');
      return;
    }
    if (Notification.permission !== 'granted') {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('Permissão de notificações não concedida.');
    }
    existing = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodePushKey(keyResult.publicKey)
    });
    await schoolApi('/api/notifications/subscriptions', { method: 'POST', body: { subscription: existing.toJSON() } });
    button.textContent = 'Gerenciar notificações';
    alert('Notificações ativadas neste dispositivo!');
  } catch (error) { alert(error.message || 'Não foi possível ativar as notificações.'); }
});

function refreshAvatarPreview() {
  const look = {
    skin: avatarSkinInput.value,
    hair: avatarHairInput.value,
    clothes: avatarClothingColorInput.value,
    outfit: avatarClothesSelect.value
  };
  avatarStage.innerHTML = avatarSvg(look, previewAvatarState);
}

function setAvatarState(state) {
  previewAvatarState = state;
  document.querySelectorAll('.avatar-stage .funko-avatar, .profile-avatar .funko-avatar').forEach((avatar) => {
    avatar.className.baseVal = `funko-avatar state-${state}`;
  });
  if (state !== 'idle') {
    window.clearTimeout(setAvatarState.timer);
    setAvatarState.timer = window.setTimeout(() => setAvatarState('idle'), 2600);
  }
}

avatarElements.forEach((avatar) => {
  avatar.addEventListener('click', () => {
    avatarSkinInput.value = savedAvatarStyle.skin;
    avatarHairInput.value = savedAvatarStyle.hair;
    avatarClothingColorInput.value = savedAvatarStyle.clothes;
    avatarClothesSelect.value = savedAvatarStyle.outfit;
    previewAvatarState = 'idle';
    refreshAvatarPreview();
    avatarDialog.showModal();
  });
});

[avatarSkinInput, avatarHairInput, avatarClothingColorInput, avatarClothesSelect].forEach((control) => {
  control.addEventListener('input', refreshAvatarPreview);
  control.addEventListener('change', refreshAvatarPreview);
});

document.querySelectorAll('[data-avatar-state]').forEach((button) => {
  button.addEventListener('click', () => setAvatarState(button.dataset.avatarState));
});

document.getElementById('close-avatar-dialog').addEventListener('click', () => avatarDialog.close());
document.getElementById('choose-avatar-photo').addEventListener('click', () => avatarUpload.click());
document.getElementById('use-avatar-character').addEventListener('click', () => {
  savedAvatar = '';
  showAvatar('');
  refreshAvatarPreview();
});
document.getElementById('save-avatar-settings').addEventListener('click', async () => {
  savedAvatarStyle = {
    skin: avatarSkinInput.value,
    hair: avatarHairInput.value,
    clothes: avatarClothingColorInput.value,
    outfit: avatarClothesSelect.value
  };
  showAvatar(savedAvatar);
  try {
    const current = JSON.parse(localStorage.getItem(settingsKey) || '{}');
    const preferences = { ...current, avatar: savedAvatar, avatarStyle: savedAvatarStyle };
    await schoolApi('/api/settings', { method: 'PUT', body: preferences });
    localStorage.setItem(settingsKey, JSON.stringify(preferences));
  } catch (error) { alert(error.message || 'Não foi possível salvar o avatar.'); }
  avatarDialog.close();
});

avatarDialog.addEventListener('click', (event) => {
  if (event.target === avatarDialog) avatarDialog.close();
});

document.getElementById('open-profile-settings').addEventListener('click', () => {
  pendingAvatar = savedAvatar;
  pendingBackgroundPhoto = savedBackgroundPhoto;
  photoUpload.value = '';
  selectedStudentTheme = document.body.dataset.background === 'galaxy'
    ? 'galaxy'
    : document.body.dataset.theme === 'dark' ? 'dark' : 'light';
  studentThemeButtons.forEach((button) => {
    const active = button.dataset.studentTheme === selectedStudentTheme;
    button.classList.toggle('is-selected', active);
    button.setAttribute('aria-pressed', String(active));
  });
  syncStudentNotificationToggle();
  profileDialog.showModal();
});

studentThemeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    selectedStudentTheme = button.dataset.studentTheme;
    const preview = JSON.parse(localStorage.getItem(settingsKey) || '{}');
    preview.theme = selectedStudentTheme;
    preview.appearance = selectedStudentTheme === 'light' ? 'light' : 'dark';
    preview.background = selectedStudentTheme === 'galaxy' ? 'galaxy' : 'default';
    applyPreferences(preview);
  });
});

document.getElementById('save-profile-settings').addEventListener('click', async () => {
  const preferences = {
    color: (JSON.parse(localStorage.getItem(settingsKey) || '{}').color || '#8e58cc'),
    theme: selectedStudentTheme,
    appearance: selectedStudentTheme === 'light' ? 'light' : 'dark',
    background: selectedStudentTheme === 'galaxy' ? 'galaxy' : 'default',
    avatar: savedAvatar,
    avatarStyle: savedAvatarStyle,
    backgroundPhoto: pendingBackgroundPhoto,
    notificationsEnabled: localStorage.getItem('english-school-notifications-enabled') === 'true'
  };
  try {
    await schoolApi('/api/settings', { method: 'PUT', body: preferences });
    localStorage.setItem(settingsKey, JSON.stringify(preferences));
    applyPreferences(preferences);
    profileDialog.close();
  } catch (error) {
    alert(error.message || (currentLanguage === 'en' ? 'Could not save these settings.' : 'Não foi possível salvar as configurações.'));
  }
});

document.getElementById('reset-profile-settings').addEventListener('click', async () => {
  pendingAvatar = '';
  pendingBackgroundPhoto = '';
  try {
    await schoolApi('/api/settings', { method: 'PUT', body: {} });
    localStorage.removeItem(settingsKey);
    applyPreferences({});
    profileDialog.close();
  } catch (error) { alert(error.message); }
});

function readSelectedImage(input, onLoad) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/') || file.size > 3 * 1024 * 1024) {
    alert(currentLanguage === 'en' ? 'Choose an image smaller than 3 MB.' : 'Escolha uma imagem com menos de 3 MB.');
    input.value = '';
    return;
  }
  const reader = new FileReader();
  reader.addEventListener('load', () => onLoad(reader.result));
  reader.readAsDataURL(file);
}

photoUpload.addEventListener('change', () => {
  readSelectedImage(photoUpload, (dataUrl) => {
    pendingBackgroundPhoto = dataUrl;
    // A imagem enviada continua preservada, mas não altera o seletor de tema.
  });
});

avatarUpload.addEventListener('change', () => {
  readSelectedImage(avatarUpload, (dataUrl) => {
    savedAvatar = dataUrl;
    showAvatar(savedAvatar);
    try {
      const preferences = JSON.parse(localStorage.getItem(settingsKey) || '{}');
      preferences.avatar = savedAvatar;
      preferences.avatarStyle = savedAvatarStyle;
      localStorage.setItem(settingsKey, JSON.stringify(preferences));
    } catch {
      alert(currentLanguage === 'en'
        ? 'The photo was applied, but could not be saved in this browser.'
        : 'A foto foi aplicada, mas não pôde ser salva neste navegador.');
    }
    avatarDialog.close();
  });
});

profileDialog.addEventListener('close', () => {
  if (pendingAvatar !== savedAvatar) showAvatar(savedAvatar);
});

document.getElementById('open-feedback-dialog').addEventListener('click', () => {
  feedbackStatus.textContent = '';
  feedbackForm.reset();
  feedbackDialog.showModal();
  feedbackMessage.focus();
});

document.getElementById('close-feedback-dialog').addEventListener('click', () => feedbackDialog.close());

feedbackForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = feedbackMessage.value.trim();
  if (!message || !currentStudentUsername) { feedbackStatus.textContent = translations[currentLanguage].feedbackError; return; }
  try {
    await schoolApi('/api/feedback', { method: 'POST', body: { message } });
    feedbackStatus.textContent = translations[currentLanguage].feedbackSent;
    feedbackForm.reset();
    window.setTimeout(() => feedbackDialog.close(), 1200);
  } catch { feedbackStatus.textContent = translations[currentLanguage].feedbackError; }
});

languageSelect.addEventListener('change', () => {
  currentLanguage = languageSelect.value;
  try { localStorage.setItem('english-school-language', currentLanguage); } catch { /* Language still changes for this session. */ }
  applyLanguage(currentLanguage);
});

logoutButtons.forEach((button) => {
  button.addEventListener('click', async () => {
    try { await schoolApi('/api/auth/logout', { method: 'POST', body: {} }); } catch { /* Reset the page even if the server cannot be reached. */ }
    studentDashboard.hidden = true;
    loginPage.hidden = false;
    currentStudentUsername = '';
    if (studentNotificationPollTimer) window.clearInterval(studentNotificationPollTimer);
    if (studentNoticeTimer) window.clearInterval(studentNoticeTimer);
    document.querySelector('.student-notification-stack')?.remove();
    currentStudentName = 'Rudson';
    clearStudentAttachmentUrls();
    if (assignedLessonsSection) assignedLessonsSection.hidden = true;
    if (studentLessonScreen) studentLessonScreen.hidden = true;
    assignedLessonsList.hidden = false;
    currentAssignedLessons = [];
    activeStudentLesson = null;
    document.body.dataset.view = 'login';
    document.body.dataset.role = 'aluno';
    loginPage.dataset.role = 'aluno';
    document.title = 'Login | English School';
    loginForm.reset();
    formMessage.textContent = '';
    selectedRole = 'aluno';

    roleButtons.forEach((roleButton) => {
      const isStudentButton = roleButton.dataset.role === 'aluno';
      roleButton.classList.toggle('active', isStudentButton);
      roleButton.setAttribute('aria-pressed', String(isStudentButton));
    });

    roleDescription.textContent = 'Entre para continuar sua jornada de aprendizado.';
    helpNote.hidden = false;
    updateStudentGameProgressWidget();
    loginInput.focus();
  });
});

// Verifica a sessão antes de exibir o login, evitando o flash da tela de entrada
// quando o aluno retorna da área de jogos.
loginPage.hidden = true;
(async function restoreStudentSession() {
  try {
    const result = await schoolApi('/api/auth/me');
    const user = result?.user;
    if (!user || user.role !== 'student') {
      loginPage.hidden = false;
      return;
    }

    currentStudentUsername = user.username;
    currentStudentName = user.name || user.username;
    const displayName = currentStudentName.trim().split(/\\s+/)[0] || currentStudentName;
    const greeting = document.querySelector('[data-i18n="helloRudson"]');
    const profileName = document.querySelector('.profile-details strong');
    if (greeting) greeting.textContent = `Olá, ${currentStudentName}`;
    if (profileName) profileName.textContent = displayName;

    loginPage.hidden = true;
    studentDashboard.hidden = false;
    document.body.dataset.view = 'dashboard';
    document.body.dataset.role = 'aluno';
    applyLanguage(currentLanguage);

    schoolApi('/api/settings')
      .then((settings) => applyPreferences(settings.settings || {}))
      .catch(() => applyPreferences({}));

    await showAssignedLessons(currentStudentUsername);
    initializeStudentNoticeBoard();
    initializeStudentPushNotifications();
    updateStudentGameProgressWidget();

    // Leva diretamente ao painel onde aparecem as lições do aluno.
    if (assignedLessonsSection) {
      assignedLessonsSection.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  } catch {
    // Sem sessão válida ou se a API estiver indisponível, exibe o login.
    loginPage.hidden = false;
  }
})();

