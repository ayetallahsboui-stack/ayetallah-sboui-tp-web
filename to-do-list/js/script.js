/* =====================================================
   PlanTask - Complete JavaScript
   User profile, categories, tasks, dashboard, localStorage
   ===================================================== */

const STORAGE_KEYS = {
  user: "planTaskUser",
  tasks: "planTaskTasks",
  categories: "planTaskCategories"
};

function readStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch (error) {
    console.error("Could not read saved data:", error);
    return fallback;
  }
}

let user = readStorage(STORAGE_KEYS.user, null);
let tasks = readStorage(STORAGE_KEYS.tasks, []);
let categories = readStorage(STORAGE_KEYS.categories, ["Personal", "Education", "Work"]);
let selectedTaskId = null;
let currentCategory = "all";

if (!Array.isArray(tasks)) tasks = [];
if (!Array.isArray(categories) || categories.length === 0) {
  categories = ["Personal", "Education", "Work"];
}

// Ensure every task has a valid category without deleting task data.
tasks = tasks.map(task => ({
  ...task,
  category: categories.includes(task.category) ? task.category : categories[0],
  completed: Boolean(task.completed)
}));

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
    localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
    localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(categories));
  } catch (error) {
    alert("Your data could not be saved. Please check your browser storage.");
    console.error(error);
  }
}

/* ---------------- WELCOME PAGE ---------------- */

const userForm = document.getElementById("userForm");

if (userForm) {
  const firstNameInput = document.getElementById("firstName");
  const lastNameInput = document.getElementById("lastName");
  const emailInput = document.getElementById("email");
  const nextBtn = document.getElementById("nextBtn");
  const formMessage = document.getElementById("formMessage");

  // Restore saved profile, but always require Validate again in this visit.
  if (user) {
    firstNameInput.value = user.firstName || "";
    lastNameInput.value = user.lastName || "";
    emailInput.value = user.email || "";
  }
  nextBtn.classList.add("hidden");

  firstNameInput.addEventListener("input", () => {
    nextBtn.classList.add("hidden");
    formMessage.textContent = "";
  });

  userForm.addEventListener("submit", event => {
    event.preventDefault();

    const firstName = firstNameInput.value.trim();
    const lastName = lastNameInput.value.trim();
    const email = emailInput.value.trim();

    if (!firstName) {
      formMessage.textContent = "Please enter your first name.";
      nextBtn.classList.add("hidden");
      firstNameInput.focus();
      return;
    }

    if (email && !emailInput.checkValidity()) {
      formMessage.textContent = "Please enter a valid email address.";
      nextBtn.classList.add("hidden");
      emailInput.focus();
      return;
    }

    user = { firstName, lastName, email };
    saveData();
    formMessage.textContent = `Welcome ${firstName}! Your information has been saved.`;
    nextBtn.classList.remove("hidden");
  });

  nextBtn.addEventListener("click", () => {
    if (!user || !user.firstName || !user.firstName.trim()) {
      formMessage.textContent = "Please enter your first name and validate first.";
      nextBtn.classList.add("hidden");
      return;
    }
    window.location.href = "dashbord.html";
  });
}

/* ---------------- DASHBOARD PAGE GUARD ---------------- */

const welcomeMessage = document.getElementById("welcomeMessage");

if (welcomeMessage) {
  if (!user || !user.firstName || !user.firstName.trim()) {
    window.location.replace("index.html");
  } else {
    welcomeMessage.textContent = `Welcome, ${user.firstName}!`;
  }
}

/* ---------------- PAGE NAVIGATION ---------------- */

const sections = {
  welcome: document.getElementById("welcomeSection"),
  dashboard: document.getElementById("dashboardSection"),
  tasks: document.getElementById("tasksSection")
};

const navButtons = document.querySelectorAll(".nav-btn");

function showSection(view) {
  if (!sections.welcome) return;
  Object.values(sections).forEach(section => {
    if (section) section.classList.add("hidden");
  });
  if (sections[view]) sections[view].classList.remove("hidden");

  navButtons.forEach(button => {
    button.classList.toggle("active", button.dataset.view === view);
  });

  if (view === "dashboard") updateDashboard();
  if (view === "tasks") renderTasks();
}

navButtons.forEach(button => {
  button.addEventListener("click", () => {
    currentCategory = "all";
    updateCategorySelection();
    showSection(button.dataset.view);
  });
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => {
    currentCategory = "all";
    updateCategorySelection();
    showSection(button.dataset.go);
  });
});

const logoutBtn = document.getElementById("logoutBtn");
if (logoutBtn) {
  logoutBtn.addEventListener("click", () => {
    window.location.href = "index.html";
  });
}

/* ---------------- CATEGORY MANAGEMENT ---------------- */

const categoryList = document.getElementById("categoryList");
const taskCategory = document.getElementById("taskCategory");
const addCategoryBtn = document.getElementById("addCategoryBtn");

function renderCategories() {
  if (!categoryList) return;

  categoryList.innerHTML = "";

  categories.forEach(category => {
    const row = document.createElement("div");
    row.className = "category-row";

    const selectButton = document.createElement("button");
    selectButton.type = "button";
    selectButton.className = "category-btn";
    selectButton.dataset.category = category;
    selectButton.textContent = category;
    selectButton.addEventListener("click", () => {
      currentCategory = category;
      updateCategorySelection();
      showSection("tasks");
      renderTasks();
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-category-btn";
    deleteButton.textContent = "×";
    deleteButton.title = `Delete ${category}`;
    deleteButton.setAttribute("aria-label", `Delete ${category}`);
    deleteButton.addEventListener("click", () => deleteCategory(category));

    row.append(selectButton, deleteButton);
    categoryList.appendChild(row);
  });

  updateTaskCategoryOptions();
  updateCategorySelection();
}

function updateTaskCategoryOptions() {
  if (!taskCategory) return;

  const previousValue = taskCategory.value;
  taskCategory.innerHTML = "";

  categories.forEach(category => {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    taskCategory.appendChild(option);
  });

  if (categories.includes(previousValue)) {
    taskCategory.value = previousValue;
  }
}

function updateCategorySelection() {
  if (categoryList) {
    categoryList.querySelectorAll(".category-btn").forEach(button => {
      button.classList.toggle("selected", button.dataset.category === currentCategory);
    });
  }

  const heading = document.getElementById("tasksHeading");
  if (heading) {
    heading.textContent = currentCategory === "all" ? "My tasks" : `${currentCategory} tasks`;
  }

  const listTitle = document.getElementById("taskListTitle");
  if (listTitle) {
    listTitle.textContent = currentCategory === "all" ? "All tasks" : `${currentCategory} tasks`;
  }
}

function deleteCategory(category) {
  if (categories.length <= 1) {
    alert("You must keep at least one category.");
    return;
  }

  const destination = categories.find(item => item !== category);
  const confirmed = confirm(
    `Delete "${category}"? Any tasks in this category will be moved to "${destination}".`
  );
  if (!confirmed) return;

  categories = categories.filter(item => item !== category);
  tasks = tasks.map(task => task.category === category
    ? { ...task, category: destination }
    : task
  );

  if (currentCategory === category) currentCategory = "all";

  saveData();
  renderCategories();
  renderTasks();
  updateDashboard();
}

if (addCategoryBtn) {
  addCategoryBtn.addEventListener("click", () => {
    const enteredName = prompt("Enter a category name:");
    if (enteredName === null) return;

    const name = enteredName.trim();
    if (!name) {
      alert("A category name cannot be empty.");
      return;
    }
    if (categories.some(item => item.toLowerCase() === name.toLowerCase())) {
      alert("This category already exists.");
      return;
    }

    categories.push(name);
    saveData();
    renderCategories();
  });
}

/* ---------------- TASK FORM ---------------- */

const taskForm = document.getElementById("taskForm");
const addTaskBtn = document.getElementById("addTaskBtn");
const closeTaskFormBtn = document.getElementById("closeTaskFormBtn");
const cancelTaskBtn = document.getElementById("cancelTaskBtn");
const taskTitle = document.getElementById("taskTitle");
const taskDescription = document.getElementById("taskDescription");
const taskPriority = document.getElementById("taskPriority");
const taskDate = document.getElementById("taskDate");
const saveTaskBtn = document.getElementById("saveTaskBtn");
const deleteTaskBtn = document.getElementById("deleteTaskBtn");
const taskFormTitle = document.getElementById("taskFormTitle");
const taskFormMessage = document.getElementById("taskFormMessage");

function closeTaskForm() {
  if (!taskForm) return;
  taskForm.reset();
  taskForm.classList.add("hidden");
  selectedTaskId = null;
  if (saveTaskBtn) saveTaskBtn.textContent = "Save task";
  if (deleteTaskBtn) deleteTaskBtn.classList.add("hidden");
  if (taskFormTitle) taskFormTitle.textContent = "Create a task";
  if (taskFormMessage) taskFormMessage.textContent = "";
}

function openNewTaskForm() {
  if (!taskForm) return;
  closeTaskForm();
  updateTaskCategoryOptions();

  if (currentCategory !== "all" && categories.includes(currentCategory)) {
    taskCategory.value = currentCategory;
  }

  taskForm.classList.remove("hidden");
  taskTitle.focus();
  taskForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

if (addTaskBtn) addTaskBtn.addEventListener("click", openNewTaskForm);
if (closeTaskFormBtn) closeTaskFormBtn.addEventListener("click", closeTaskForm);
if (cancelTaskBtn) cancelTaskBtn.addEventListener("click", closeTaskForm);

if (taskForm) {
  taskForm.addEventListener("submit", event => {
    event.preventDefault();

    const title = taskTitle.value.trim();
    if (!title) {
      taskFormMessage.textContent = "Please enter a task title.";
      taskTitle.focus();
      return;
    }

    if (!categories.includes(taskCategory.value)) {
      taskFormMessage.textContent = "Please select a category.";
      return;
    }

    const taskDetails = {
      title,
      description: taskDescription.value.trim(),
      category: taskCategory.value,
      priority: taskPriority.value,
      dueDate: taskDate.value
    };

    if (selectedTaskId !== null) {
      const existingTask = tasks.find(task => task.id === selectedTaskId);
      if (!existingTask) {
        taskFormMessage.textContent = "This task could not be found.";
        return;
      }
      Object.assign(existingTask, taskDetails);
    } else {
      tasks.unshift({
        id: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()),
        ...taskDetails,
        completed: false,
        createdAt: new Date().toISOString()
      });
    }

    saveData();
    closeTaskForm();
    renderTasks();
    updateDashboard();
  });
}

function editTask(taskId) {
  const task = tasks.find(item => item.id === taskId);
  if (!task || !taskForm) return;

  selectedTaskId = taskId;
  updateTaskCategoryOptions();

  taskTitle.value = task.title || "";
  taskDescription.value = task.description || "";
  taskCategory.value = task.category;
  taskPriority.value = task.priority || "Medium";
  taskDate.value = task.dueDate || "";

  taskFormTitle.textContent = "Edit task";
  saveTaskBtn.textContent = "Save changes";
  deleteTaskBtn.classList.remove("hidden");
  taskFormMessage.textContent = "";
  taskForm.classList.remove("hidden");
  taskForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

if (deleteTaskBtn) {
  deleteTaskBtn.addEventListener("click", () => {
    if (selectedTaskId === null) return;
    if (!confirm("Are you sure you want to delete this task?")) return;

    tasks = tasks.filter(task => task.id !== selectedTaskId);
    saveData();
    closeTaskForm();
    renderTasks();
    updateDashboard();
  });
}

/* ---------------- TASK LIST, SEARCH AND FILTERS ---------------- */

const taskList = document.getElementById("taskList");
const taskFilter = document.getElementById("taskFilter");
const priorityFilter = document.getElementById("priorityFilter");
const taskSearch = document.getElementById("taskSearch");

function renderTasks() {
  if (!taskList) return;

  updateCategorySelection();
  taskList.innerHTML = "";

  const status = taskFilter ? taskFilter.value : "all";
  const priority = priorityFilter ? priorityFilter.value : "all";
  const query = taskSearch ? taskSearch.value.trim().toLowerCase() : "";

  const visibleTasks = tasks.filter(task => {
    const matchesCategory = currentCategory === "all" || task.category === currentCategory;
    const matchesStatus = status === "all"
      || (status === "active" && !task.completed)
      || (status === "completed" && task.completed);
    const matchesPriority = priority === "all" || (task.priority || "Medium") === priority;
    const matchesSearch = (task.title || "").toLowerCase().includes(query)
      || (task.description || "").toLowerCase().includes(query);
    return matchesCategory && matchesStatus && matchesPriority && matchesSearch;
  });

  const count = document.getElementById("taskCount");
  if (count) count.textContent = `${visibleTasks.length} task${visibleTasks.length === 1 ? "" : "s"}`;

  if (visibleTasks.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const title = document.createElement("strong");
    title.textContent = "No tasks found";
    const message = document.createElement("span");
    message.textContent = "Try another filter or add a new task.";
    empty.append(title, message);
    taskList.appendChild(empty);
    return;
  }

  visibleTasks.forEach(task => {
    const card = document.createElement("article");
    card.className = "task-card";
    if (task.completed) card.classList.add("completed");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(task.completed);
    checkbox.setAttribute("aria-label", `Mark ${task.title} as completed`);
    checkbox.addEventListener("change", () => {
      task.completed = checkbox.checked;
      saveData();
      renderTasks();
      updateDashboard();
    });

    const info = document.createElement("div");
    info.className = "task-info";
    info.tabIndex = 0;
    info.setAttribute("role", "button");
    info.setAttribute("aria-label", `Edit ${task.title}`);

    const title = document.createElement("h3");
    title.textContent = task.title;
    const description = document.createElement("p");
    description.textContent = task.description || "No description";
    info.append(title, description);

    info.addEventListener("click", () => editTask(task.id));
    info.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        editTask(task.id);
      }
    });

    const meta = document.createElement("div");
    meta.className = "task-meta";

    const category = document.createElement("span");
    category.className = "pill";
    category.textContent = task.category;

    const priorityBadge = document.createElement("span");
    priorityBadge.className = `pill priority-${(task.priority || "Medium").toLowerCase()}`;
    priorityBadge.textContent = task.priority || "Medium";

    meta.append(category, priorityBadge);

    if (task.dueDate) {
      const due = document.createElement("span");
      due.className = "due-date";
      due.textContent = `Due: ${task.dueDate}`;
      meta.appendChild(due);
    }

    card.append(checkbox, info, meta);
    taskList.appendChild(card);
  });
}

if (taskFilter) taskFilter.addEventListener("change", renderTasks);
if (priorityFilter) priorityFilter.addEventListener("change", renderTasks);
if (taskSearch) taskSearch.addEventListener("input", renderTasks);

/* ---------------- DASHBOARD STATISTICS ---------------- */

function updateDashboard() {
  if (!document.getElementById("totalTasks")) return;

  const total = tasks.length;
  const completed = tasks.filter(task => task.completed).length;
  const remaining = total - completed;
  const percentage = total === 0 ? 0 : Math.round(completed / total * 100);

  document.getElementById("totalTasks").textContent = total;
  document.getElementById("completedTasks").textContent = completed;
  document.getElementById("remainingTasks").textContent = remaining;
  document.getElementById("progressNumber").textContent = `${percentage}%`;
  document.getElementById("progressText").textContent = `${percentage}% completed`;
  document.getElementById("progressBar").style.width = `${percentage}%`;

  const recentTasks = document.getElementById("recentTasks");
  recentTasks.innerHTML = "";

  tasks.slice(0, 4).forEach(task => {
    const row = document.createElement("div");
    row.className = "recent-item";
    const name = document.createElement("span");
    name.textContent = task.title;
    const status = document.createElement("span");
    status.className = "pill";
    status.textContent = task.completed ? "Completed" : "Active";
    row.append(name, status);
    recentTasks.appendChild(row);
  });

  if (tasks.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No tasks yet. Add your first task from the Tasks page.";
    recentTasks.appendChild(empty);
  }

  const categoryStats = document.getElementById("categoryStats");
  categoryStats.innerHTML = "";

  categories.forEach(categoryName => {
    const categoryTasks = tasks.filter(task => task.category === categoryName);
    const done = categoryTasks.filter(task => task.completed).length;

    const row = document.createElement("div");
    row.className = "category-stat-row";

    const label = document.createElement("span");
    label.textContent = categoryName;

    const value = document.createElement("strong");
    value.textContent = `${done}/${categoryTasks.length} completed`;

    row.append(label, value);
    categoryStats.appendChild(row);
  });
}

/* ---------------- INITIALIZE APP ---------------- */

if (taskList) {
  renderCategories();
  renderTasks();
  updateDashboard();
}
