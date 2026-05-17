const ADMIN_CODE = "admin_zarya1";
const STORAGE_KEY = "zarya_terminal_database_v1";

const labels = {
  fio: "ФИО",
  gender: "Пол",
  age: "Возраст",
  weight: "Вес",
  height: "Рост",
  character: "Характер",
  bio: "Биография",
  skills: "Профессиональные навыки",
  occupation: "Род деятельности",
  items: "Личные вещи",
};

const state = {
  currentUserCode: null,
  isAdmin: false,
  activeTab: "chat",
};

const defaultDatabase = {
  applications: [],
  requests: [],
  chat: [
    {
      id: crypto.randomUUID(),
      author: "Система",
      role: "Терминал",
      message: "Канал сотрудников активен.",
      createdAt: new Date().toISOString(),
    },
  ],
};

const views = {
  home: document.querySelector("#homeView"),
  questionnaire: document.querySelector("#questionnaireView"),
  dashboard: document.querySelector("#dashboardView"),
  denied: document.querySelector("#deniedView"),
};

const db = loadDatabase();

function loadDatabase() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultDatabase));
    return structuredClone(defaultDatabase);
  }

  try {
    const parsed = JSON.parse(saved);
    return {
      applications: parsed.applications || [],
      requests: parsed.requests || [],
      chat: parsed.chat?.length ? parsed.chat : defaultDatabase.chat,
    };
  } catch {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultDatabase));
    return structuredClone(defaultDatabase);
  }
}

function saveDatabase() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function showView(name) {
  Object.values(views).forEach((view) => view.classList.add("hidden"));
  views[name].classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "instant" });
}

function setMessage(element, text, type = "warning") {
  element.textContent = text;
  element.classList.toggle("success", type === "success");
}

function formatDate(value) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function getStatusLabel(status) {
  if (status === "approved") return "Одобрено";
  if (status === "rejected") return "Отклонено";
  if (status === "answered") return "Рассмотрено";
  return "На проверке";
}

function getStatusClass(status) {
  if (status === "approved" || status === "answered") return "status-approved";
  if (status === "rejected") return "status-rejected";
  return "status-pending";
}

function createCode() {
  let code = "";
  do {
    code = `ZARYA-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.floor(
      100 + Math.random() * 900,
    )}`;
  } while (db.applications.some((application) => application.code === code));

  return code;
}

function getCurrentApplication() {
  return db.applications.find((application) => application.code === state.currentUserCode);
}

function denyAccess() {
  state.currentUserCode = null;
  state.isAdmin = false;
  showView("denied");
}

function openDashboard({ isAdmin, code = null }) {
  state.isAdmin = isAdmin;
  state.currentUserCode = code;
  state.activeTab = "chat";

  document.querySelector("#roleLabel").textContent = isAdmin ? "Администратор" : "Сотрудник";
  document.querySelector("#dashboardTitle").textContent = isAdmin
    ? "Терминал администратора"
    : getCurrentApplication()?.data.fio || "Терминал сотрудника";

  document.querySelectorAll(".admin-only").forEach((element) => {
    element.classList.toggle("hidden", !isAdmin);
  });

  activateTab("chat");
  renderDashboard();
  showView("dashboard");
}

function activateTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.tab === tabName);
  });
  document.querySelectorAll(".panel").forEach((panel) => panel.classList.remove("active"));
  document.querySelector(`#${tabName}Panel`)?.classList.add("active");
}

function renderDashboard() {
  renderChat();
  renderRequests();
  renderDossier();
  renderAdmin();
}

function renderChat() {
  const list = document.querySelector("#chatList");
  document.querySelector("#chatCount").textContent = `${db.chat.length} сообщений`;

  list.innerHTML = db.chat
    .map(
      (message) => `
        <article class="chat-message">
          <div class="chat-meta">
            <span>${escapeHtml(message.author)}</span>
            <span>${escapeHtml(message.role)}</span>
            <span>${formatDate(message.createdAt)}</span>
          </div>
          <p>${escapeHtml(message.message)}</p>
        </article>
      `,
    )
    .join("");
}

function renderRequests() {
  const history = document.querySelector("#requestHistory");
  const visibleRequests = state.isAdmin
    ? db.requests
    : db.requests.filter((request) => request.authorCode === state.currentUserCode);

  document.querySelector("#requestCount").textContent = `${visibleRequests.length} запросов`;

  if (!visibleRequests.length) {
    history.innerHTML = `<p class="empty">История запросов пуста.</p>`;
    return;
  }

  history.innerHTML = visibleRequests
    .slice()
    .reverse()
    .map((request) => renderRequestCard(request, false))
    .join("");
}

function renderDossier() {
  const grid = document.querySelector("#dossierGrid");
  const status = document.querySelector("#dossierStatus");
  const application = state.isAdmin ? db.applications[0] : getCurrentApplication();

  if (!application) {
    status.textContent = "Досье не выбрано";
    grid.innerHTML = `<p class="empty">Для администратора досье появляется после первой анкеты.</p>`;
    return;
  }

  status.innerHTML = `<span class="${getStatusClass(application.status)}">${getStatusLabel(
    application.status,
  )}</span>`;

  grid.innerHTML = Object.entries(labels)
    .map(
      ([key, label]) => `
        <article class="dossier-card">
          <strong>${label}</strong>
          <span>${escapeHtml(application.data[key])}</span>
        </article>
      `,
    )
    .join("");
}

function renderAdmin() {
  if (!state.isAdmin) return;

  const pendingApplications = db.applications.filter((item) => item.status === "pending").length;
  const pendingRequests = db.requests.filter((item) => item.status === "pending").length;
  document.querySelector(
    "#adminCounters",
  ).textContent = `${pendingApplications} анкет, ${pendingRequests} запросов на проверке`;

  const applications = document.querySelector("#adminApplications");
  applications.innerHTML = db.applications.length
    ? db.applications
        .slice()
        .reverse()
        .map(renderApplicationCard)
        .join("")
    : `<p class="empty">Анкет пока нет.</p>`;

  const requests = document.querySelector("#adminRequests");
  requests.innerHTML = db.requests.length
    ? db.requests
        .slice()
        .reverse()
        .map((request) => renderRequestCard(request, true))
        .join("")
    : `<p class="empty">Запросов пока нет.</p>`;
}

function renderApplicationCard(application) {
  const details = Object.entries(labels)
    .map(([key, label]) => `<p><strong>${label}:</strong> ${escapeHtml(application.data[key])}</p>`)
    .join("");

  return `
    <article class="item">
      <div class="item-meta">
        <span>${escapeHtml(application.data.fio)}</span>
        <span>Код: ${escapeHtml(application.code)}</span>
        <span class="${getStatusClass(application.status)}">${getStatusLabel(application.status)}</span>
      </div>
      <p>${escapeHtml(application.data.occupation)}</p>
      <div class="item-actions">
        <button class="btn btn-muted btn-small" data-action="toggle-details" data-id="${application.id}">
          Развернуть
        </button>
        <button class="btn btn-primary btn-small" data-action="application-status" data-status="approved" data-id="${application.id}">
          Одобрить
        </button>
        <button class="btn btn-muted btn-small" data-action="application-status" data-status="rejected" data-id="${application.id}">
          Отклонить
        </button>
      </div>
      <div class="details" id="details-${application.id}">${details}</div>
    </article>
  `;
}

function renderRequestCard(request, adminControls) {
  const author = db.applications.find((application) => application.code === request.authorCode);

  return `
    <article class="item">
      <div class="item-meta">
        <span>${escapeHtml(request.subject)}</span>
        <span>${escapeHtml(author?.data.fio || "Администратор")}</span>
        <span>${formatDate(request.createdAt)}</span>
        <span class="${getStatusClass(request.status)}">${getStatusLabel(request.status)}</span>
      </div>
      <p>${escapeHtml(adminControls ? request.text.slice(0, 120) : request.text)}</p>
      ${
        adminControls
          ? `
            <div class="item-actions">
              <button class="btn btn-muted btn-small" data-action="toggle-details" data-id="${request.id}">
                Развернуть
              </button>
              <button class="btn btn-primary btn-small" data-action="request-status" data-status="approved" data-id="${request.id}">
                Одобрить
              </button>
              <button class="btn btn-muted btn-small" data-action="request-status" data-status="rejected" data-id="${request.id}">
                Отклонить
              </button>
            </div>
            <div class="details" id="details-${request.id}">
              <p><strong>Текст запроса:</strong> ${escapeHtml(request.text)}</p>
              <p><strong>Код сотрудника:</strong> ${escapeHtml(request.authorCode)}</p>
            </div>
          `
          : ""
      }
    </article>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

document.querySelector("#showLoginBtn").addEventListener("click", () => {
  document.querySelector("#adminForm").classList.add("hidden");
  document.querySelector("#loginForm").classList.toggle("hidden");
  setMessage(document.querySelector("#loginMessage"), "");
});

document.querySelector("#showAdminBtn").addEventListener("click", () => {
  document.querySelector("#loginForm").classList.add("hidden");
  document.querySelector("#adminForm").classList.toggle("hidden");
  setMessage(document.querySelector("#adminMessage"), "");
});

document.querySelector("#showFormBtn").addEventListener("click", () => {
  document.querySelector("#questionnaireForm").reset();
  setMessage(document.querySelector("#questionnaireMessage"), "");
  showView("questionnaire");
});

document.querySelector("#formBackBtn").addEventListener("click", () => showView("home"));
document.querySelector("#deniedBackBtn").addEventListener("click", () => showView("home"));

document.querySelector("#logoutBtn").addEventListener("click", () => {
  state.currentUserCode = null;
  state.isAdmin = false;
  document.querySelector("#loginForm").reset();
  document.querySelector("#adminForm").reset();
  showView("home");
});

document.querySelector("#loginForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const code = new FormData(event.currentTarget).get("accessCode").trim();
  const application = db.applications.find((item) => item.code === code);

  if (!application || application.status === "rejected") {
    denyAccess();
    return;
  }

  openDashboard({ isAdmin: false, code });
});

document.querySelector("#adminForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const code = new FormData(event.currentTarget).get("adminCode").trim();

  if (code !== ADMIN_CODE) {
    denyAccess();
    return;
  }

  openDashboard({ isAdmin: true });
});

document.querySelector("#questionnaireForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form).entries());
  const message = document.querySelector("#questionnaireMessage");
  const hasEmpty = Object.keys(labels).some((key) => !String(data[key] || "").trim());

  if (hasEmpty) {
    setMessage(message, "Заполните все поля анкеты перед отправкой.");
    return;
  }

  const code = createCode();
  db.applications.push({
    id: crypto.randomUUID(),
    code,
    data,
    status: "pending",
    createdAt: new Date().toISOString(),
  });
  saveDatabase();
  form.reset();
  setMessage(message, `Анкета отправлена на проверку. Ваш код: ${code}`, "success");
});

document.querySelector("#tabs").addEventListener("click", (event) => {
  const tab = event.target.closest(".tab");
  if (!tab) return;
  activateTab(tab.dataset.tab);
});

document.querySelector("#chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const message = new FormData(form).get("message").trim();
  if (!message) return;

  const author = state.isAdmin ? "Администратор" : getCurrentApplication()?.data.fio || "Сотрудник";
  db.chat.push({
    id: crypto.randomUUID(),
    author,
    role: state.isAdmin ? "Администрация" : "Сотрудник",
    message,
    createdAt: new Date().toISOString(),
  });
  saveDatabase();
  form.reset();
  renderChat();
});

document.querySelector("#requestForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form).entries());
  const message = document.querySelector("#requestMessage");

  if (!data.subject.trim() || !data.text.trim()) {
    setMessage(message, "Заполните тему и текст запроса.");
    return;
  }

  db.requests.push({
    id: crypto.randomUUID(),
    authorCode: state.currentUserCode || "ADMIN",
    subject: data.subject.trim(),
    text: data.text.trim(),
    status: "pending",
    createdAt: new Date().toISOString(),
  });
  saveDatabase();
  form.reset();
  setMessage(message, "Ваш запрос отправлен", "success");
  renderRequests();
  renderAdmin();
});

document.querySelector("#dashboardView").addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button || !state.isAdmin) return;

  const { action, id, status } = button.dataset;

  if (action === "toggle-details") {
    const details = document.querySelector(`#details-${CSS.escape(id)}`);
    details?.classList.toggle("open");
    button.textContent = details?.classList.contains("open") ? "Свернуть" : "Развернуть";
    return;
  }

  if (action === "application-status") {
    const application = db.applications.find((item) => item.id === id);
    if (application) application.status = status;
  }

  if (action === "request-status") {
    const request = db.requests.find((item) => item.id === id);
    if (request) request.status = status;
  }

  saveDatabase();
  renderDashboard();
});
