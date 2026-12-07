/* ==========================================================================
   TaskFlow – Personal Productivity Manager
   Vanilla JavaScript Application Logic
   ========================================================================== */

(function () {
  "use strict";

  // LocalStorage key used to persist tasks in the browser
  const STORAGE_KEY = "taskflow_tasks";

  // Application State
  let tasks = [];
  let currentView = "dashboard"; // "dashboard" | "my-tasks" | "completed" | "important"
  let searchQuery = "";
  let statusFilter = "all"; // "all" | "pending" | "completed" | "overdue"
  let priorityFilter = "all"; // "all" | "High" | "Medium" | "Low"
  let sortBy = "due-asc"; // "due-asc" | "due-desc" | "created-desc"
  let taskPendingDeleteId = null;

  // ========================================================================
  // DOM Element References
  // ========================================================================

  const sidebar = document.getElementById("sidebar");
  const sidebarOverlay = document.getElementById("sidebarOverlay");
  const menuToggleBtn = document.getElementById("menuToggleBtn");
  const closeSidebarBtn = document.getElementById("closeSidebarBtn");
  const navItems = document.querySelectorAll(".nav-item");

  const currentDateText = document.getElementById("currentDateText");
  const viewTitle = document.getElementById("viewTitle");
  const viewSubtitle = document.getElementById("viewSubtitle");
  const addTaskBtn = document.getElementById("addTaskBtn");

  // Statistics elements
  const statTotal = document.getElementById("statTotal");
  const statCompleted = document.getElementById("statCompleted");
  const statPending = document.getElementById("statPending");
  const statOverdue = document.getElementById("statOverdue");

  // Sidebar badges & progress elements
  const navCountMyTasks = document.getElementById("navCountMyTasks");
  const navCountCompleted = document.getElementById("navCountCompleted");
  const navCountImportant = document.getElementById("navCountImportant");
  const completionPercent = document.getElementById("completionPercent");
  const completionFill = document.getElementById("completionFill");
  const completionProgressBar = document.getElementById("completionProgressBar");
  const completionSummary = document.getElementById("completionSummary");

  // Search, filter & sort elements
  const searchInput = document.getElementById("searchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const statusFilterSelect = document.getElementById("statusFilter");
  const priorityFilterSelect = document.getElementById("priorityFilter");
  const sortSelect = document.getElementById("sortSelect");

  // Task list sections & empty state
  const pendingSection = document.getElementById("pendingSection");
  const completedSection = document.getElementById("completedSection");
  const pendingTaskList = document.getElementById("pendingTaskList");
  const completedTaskList = document.getElementById("completedTaskList");
  const pendingCount = document.getElementById("pendingCount");
  const completedCount = document.getElementById("completedCount");
  const emptyState = document.getElementById("emptyState");
  const emptyStateTitle = document.getElementById("emptyStateTitle");
  const emptyStateText = document.getElementById("emptyStateText");
  const emptyStateBtn = document.getElementById("emptyStateBtn");

  // Task Create/Edit Modal elements
  const taskModal = document.getElementById("taskModal");
  const modalTitle = document.getElementById("modalTitle");
  const modalSubtitle = document.getElementById("modalSubtitle");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const cancelModalBtn = document.getElementById("cancelModalBtn");
  const taskForm = document.getElementById("taskForm");
  const taskIdInput = document.getElementById("taskId");
  const taskTitleInput = document.getElementById("taskTitle");
  const taskDescriptionInput = document.getElementById("taskDescription");
  const taskDueDateInput = document.getElementById("taskDueDate");
  const taskPriorityInput = document.getElementById("taskPriority");
  const taskCategoryInput = document.getElementById("taskCategory");
  const titleError = document.getElementById("titleError");
  const saveTaskBtn = document.getElementById("saveTaskBtn");

  // Delete Confirmation Modal elements
  const deleteModal = document.getElementById("deleteModal");
  const deleteTaskName = document.getElementById("deleteTaskName");
  const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
  const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");

  // Toast container
  const toastContainer = document.getElementById("toastContainer");

  // ========================================================================
  // Initialization
  // ========================================================================

  function initApp() {
    displayCurrentDate();
    tasks = loadTasksFromStorage();
    bindEventListeners();
    renderApp();
  }

  function displayCurrentDate() {
    const today = new Date();
    const formatted = today.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    });
    currentDateText.textContent = formatted;
  }

  // ========================================================================
  // LocalStorage Persistence
  // ========================================================================

  function loadTasksFromStorage() {
    try {
      const savedData = localStorage.getItem(STORAGE_KEY);
      if (!savedData) {
        return [];
      }
      const parsed = JSON.parse(savedData);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.error("Failed to load tasks from LocalStorage:", error);
      return [];
    }
  }

  function saveTasksToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
      console.error("Failed to save tasks to LocalStorage:", error);
      showToast("Unable to save changes to browser storage.", "danger");
    }
  }

  // ========================================================================
  // Date & Task Status Helpers
  // ========================================================================

  // Returns today's local date in YYYY-MM-DD format
  function getTodayDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function isTaskOverdue(task) {
    if (task.completed || !task.dueDate) {
      return false;
    }
    return task.dueDate < getTodayDateString();
  }

  function isDueToday(dueDate) {
    if (!dueDate) {
      return false;
    }
    return dueDate === getTodayDateString();
  }

  function formatDueDate(dueDate) {
    if (!dueDate) {
      return "No due date";
    }
    const parts = dueDate.split("-");
    if (parts.length !== 3) {
      return dueDate;
    }
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    const dateObj = new Date(year, month, day);

    const formatted = dateObj.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });

    if (isDueToday(dueDate)) {
      return `Today (${formatted})`;
    }
    return formatted;
  }

  function generateTaskId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `task_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  // ========================================================================
  // Event Listeners
  // ========================================================================

  function bindEventListeners() {
    // Sidebar navigation
    navItems.forEach((button) => {
      button.addEventListener("click", () => {
        const selectedView = button.dataset.view;
        switchView(selectedView);
        closeMobileSidebar();
      });
    });

    // Mobile drawer controls
    menuToggleBtn.addEventListener("click", openMobileSidebar);
    closeSidebarBtn.addEventListener("click", closeMobileSidebar);
    sidebarOverlay.addEventListener("click", closeMobileSidebar);

    // Add Task buttons
    addTaskBtn.addEventListener("click", () => openTaskModal());

    // Search & filter controls
    searchInput.addEventListener("input", (event) => {
      searchQuery = event.target.value.trim().toLowerCase();
      clearSearchBtn.classList.toggle("hidden", searchQuery.length === 0);
      renderTasks();
    });

    clearSearchBtn.addEventListener("click", () => {
      searchInput.value = "";
      searchQuery = "";
      clearSearchBtn.classList.add("hidden");
      searchInput.focus();
      renderTasks();
    });

    statusFilterSelect.addEventListener("change", (event) => {
      statusFilter = event.target.value;
      renderTasks();
    });

    priorityFilterSelect.addEventListener("change", (event) => {
      priorityFilter = event.target.value;
      renderTasks();
    });

    sortSelect.addEventListener("change", (event) => {
      sortBy = event.target.value;
      renderTasks();
    });

    // Task Create/Edit modal events
    closeModalBtn.addEventListener("click", closeTaskModal);
    cancelModalBtn.addEventListener("click", closeTaskModal);
    taskModal.addEventListener("click", (event) => {
      if (event.target === taskModal) {
        closeTaskModal();
      }
    });

    taskTitleInput.addEventListener("input", () => {
      if (taskTitleInput.value.trim().length > 0) {
        clearTitleValidationError();
      }
    });

    taskForm.addEventListener("submit", handleTaskFormSubmit);

    // Delete confirmation modal events
    cancelDeleteBtn.addEventListener("click", closeDeleteModal);
    confirmDeleteBtn.addEventListener("click", confirmDeleteTask);
    deleteModal.addEventListener("click", (event) => {
      if (event.target === deleteModal) {
        closeDeleteModal();
      }
    });

    // Close modals or mobile drawer with Escape key
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (!taskModal.classList.contains("hidden")) {
          closeTaskModal();
        } else if (!deleteModal.classList.contains("hidden")) {
          closeDeleteModal();
        } else if (sidebar.classList.contains("open")) {
          closeMobileSidebar();
        }
      }
    });
  }

  // ========================================================================
  // Navigation & Mobile Sidebar
  // ========================================================================

  function switchView(view) {
    currentView = view;

    // Update active navigation button state
    navItems.forEach((item) => {
      item.classList.toggle("active", item.dataset.view === view);
    });

    // Update page heading & contextual controls
    const viewDetails = {
      dashboard: {
        title: "Welcome back to TaskFlow",
        subtitle: "Organise your priorities, track deadlines, and stay focused."
      },
      "my-tasks": {
        title: "My Tasks",
        subtitle: "Your active pending tasks waiting to be completed."
      },
      completed: {
        title: "Completed Tasks",
        subtitle: "Review everything you have accomplished so far."
      },
      important: {
        title: "Important Tasks",
        subtitle: "High-priority tasks that need your immediate focus."
      }
    };

    const info = viewDetails[view] || viewDetails.dashboard;
    viewTitle.textContent = info.title;
    viewSubtitle.textContent = info.subtitle;

    // Lock status dropdown only when viewing a status-specific sidebar tab
    if (view === "completed") {
      statusFilter = "completed";
      statusFilterSelect.value = "completed";
      statusFilterSelect.disabled = true;
    } else if (view === "my-tasks") {
      statusFilter = "pending";
      statusFilterSelect.value = "pending";
      statusFilterSelect.disabled = true;
    } else {
      if (statusFilterSelect.disabled) {
        statusFilter = "all";
        statusFilterSelect.value = "all";
      }
      statusFilterSelect.disabled = false;
    }

    // Lock priority dropdown when viewing Important (High Priority) tab
    if (view === "important") {
      priorityFilter = "High";
      priorityFilterSelect.value = "High";
      priorityFilterSelect.disabled = true;
    } else {
      if (priorityFilterSelect.disabled) {
        priorityFilter = "all";
        priorityFilterSelect.value = "all";
      }
      priorityFilterSelect.disabled = false;
    }

    renderTasks();
  }

  function openMobileSidebar() {
    sidebar.classList.add("open");
    sidebarOverlay.classList.add("active");
    document.body.style.overflow = "hidden";
  }

  function closeMobileSidebar() {
    sidebar.classList.remove("open");
    sidebarOverlay.classList.remove("active");
    document.body.style.overflow = "";
  }

  // ========================================================================
  // CRUD Operations (Create, Read, Update, Delete)
  // ========================================================================

  function handleTaskFormSubmit(event) {
    event.preventDefault();

    const title = taskTitleInput.value.trim();
    const description = taskDescriptionInput.value.trim();
    const dueDate = taskDueDateInput.value;
    const priority = taskPriorityInput.value;
    const category = taskCategoryInput.value;
    const editingId = taskIdInput.value;

    // Validate required task title
    if (!title) {
      titleError.classList.remove("hidden");
      taskTitleInput.classList.add("input-invalid");
      taskTitleInput.focus();
      return;
    }

    if (editingId) {
      // UPDATE existing task
      const existingTask = tasks.find((task) => task.id === editingId);
      if (existingTask) {
        existingTask.title = title;
        existingTask.description = description;
        existingTask.dueDate = dueDate;
        existingTask.priority = priority;
        existingTask.category = category;
        saveTasksToStorage();
        closeTaskModal();
        renderApp();
        showToast("Task updated successfully.", "info");
      }
    } else {
      // CREATE new task
      const newTask = {
        id: generateTaskId(),
        title: title,
        description: description,
        dueDate: dueDate,
        priority: priority,
        category: category,
        completed: false,
        createdAt: Date.now()
      };

      tasks.unshift(newTask);
      saveTasksToStorage();
      closeTaskModal();
      renderApp();
      showToast("Task added successfully.", "success");
    }
  }

  function toggleTaskCompletion(taskId) {
    const targetTask = tasks.find((task) => task.id === taskId);
    if (!targetTask) {
      return;
    }

    targetTask.completed = !targetTask.completed;
    saveTasksToStorage();
    renderApp();

    if (targetTask.completed) {
      showToast("Task marked as completed.", "success");
    } else {
      showToast("Task moved back to pending.", "info");
    }
  }

  function openDeleteModal(taskId) {
    const targetTask = tasks.find((task) => task.id === taskId);
    if (!targetTask) {
      return;
    }

    taskPendingDeleteId = taskId;
    deleteTaskName.textContent = `"${targetTask.title}"`;
    deleteModal.classList.remove("hidden");
    confirmDeleteBtn.focus();
  }

  function closeDeleteModal() {
    taskPendingDeleteId = null;
    deleteModal.classList.add("hidden");
  }

  function confirmDeleteTask() {
    if (!taskPendingDeleteId) {
      return;
    }

    tasks = tasks.filter((task) => task.id !== taskPendingDeleteId);
    saveTasksToStorage();
    closeDeleteModal();
    renderApp();
    showToast("Task deleted.", "danger");
  }

  // ========================================================================
  // Task Create/Edit Modal Controls
  // ========================================================================

  function openTaskModal(taskToEdit = null) {
    clearTitleValidationError();
    taskForm.reset();

    if (taskToEdit) {
      modalTitle.textContent = "Edit Task";
      modalSubtitle.textContent = "Update the task details below.";
      saveTaskBtn.textContent = "Save Changes";

      taskIdInput.value = taskToEdit.id;
      taskTitleInput.value = taskToEdit.title;
      taskDescriptionInput.value = taskToEdit.description || "";
      taskDueDateInput.value = taskToEdit.dueDate || "";
      taskPriorityInput.value = taskToEdit.priority || "Medium";
      taskCategoryInput.value = taskToEdit.category || "Work";
    } else {
      modalTitle.textContent = "Add New Task";
      modalSubtitle.textContent = "Fill in the details below to stay on track.";
      saveTaskBtn.textContent = "Create Task";

      taskIdInput.value = "";
      taskPriorityInput.value = "Medium";
      taskCategoryInput.value = "Work";
    }

    taskModal.classList.remove("hidden");
    taskTitleInput.focus();
  }

  function closeTaskModal() {
    taskModal.classList.add("hidden");
    taskForm.reset();
    taskIdInput.value = "";
    clearTitleValidationError();
  }

  function clearTitleValidationError() {
    titleError.classList.add("hidden");
    taskTitleInput.classList.remove("input-invalid");
  }

  // ========================================================================
  // Filtering, Sorting & Rendering
  // ========================================================================

  function renderApp() {
    updateStatistics();
    renderTasks();
  }

  function updateStatistics() {
    const total = tasks.length;
    const completed = tasks.filter((task) => task.completed).length;
    const pending = total - completed;
    const overdue = tasks.filter((task) => isTaskOverdue(task)).length;
    const highPriority = tasks.filter((task) => task.priority === "High").length;

    // Dashboard stat cards
    statTotal.textContent = total;
    statCompleted.textContent = completed;
    statPending.textContent = pending;
    statOverdue.textContent = overdue;

    // Sidebar navigation counts
    navCountMyTasks.textContent = pending;
    navCountCompleted.textContent = completed;
    navCountImportant.textContent = highPriority;

    // Sidebar completion rate progress bar
    const rate = total === 0 ? 0 : Math.round((completed / total) * 100);
    completionPercent.textContent = `${rate}%`;
    completionFill.style.width = `${rate}%`;
    completionProgressBar.setAttribute("aria-valuenow", String(rate));

    if (total === 0) {
      completionSummary.textContent = "No tasks tracked yet";
    } else {
      completionSummary.textContent = `${completed} of ${total} ${total === 1 ? "task" : "tasks"} completed`;
    }
  }

  function getFilteredAndSortedTasks() {
    const filtered = tasks.filter((task) => {
      // View-level scope
      if (currentView === "my-tasks" && task.completed) {
        return false;
      }
      if (currentView === "completed" && !task.completed) {
        return false;
      }
      if (currentView === "important" && task.priority !== "High") {
        return false;
      }

      // Search by title
      if (searchQuery && !task.title.toLowerCase().includes(searchQuery)) {
        return false;
      }

      // Filter by status
      if (statusFilter === "pending" && task.completed) {
        return false;
      }
      if (statusFilter === "completed" && !task.completed) {
        return false;
      }
      if (statusFilter === "overdue" && !isTaskOverdue(task)) {
        return false;
      }

      // Filter by priority
      if (priorityFilter !== "all" && task.priority !== priorityFilter) {
        return false;
      }

      return true;
    });

    // Sort filtered tasks
    return filtered.sort((a, b) => {
      if (sortBy === "created-desc") {
        return b.createdAt - a.createdAt;
      }

      // Sort by due date (tasks without a due date always go last)
      const aHasDate = Boolean(a.dueDate);
      const bHasDate = Boolean(b.dueDate);

      if (aHasDate && !bHasDate) return -1;
      if (!aHasDate && bHasDate) return 1;

      if (aHasDate && bHasDate && a.dueDate !== b.dueDate) {
        if (sortBy === "due-desc") {
          return b.dueDate.localeCompare(a.dueDate);
        }
        return a.dueDate.localeCompare(b.dueDate);
      }

      // Tie-breaker: newest added first
      return b.createdAt - a.createdAt;
    });
  }

  function renderTasks() {
    const visibleTasks = getFilteredAndSortedTasks();
    const pendingTasks = visibleTasks.filter((task) => !task.completed);
    const completedTasks = visibleTasks.filter((task) => task.completed);

    pendingTaskList.innerHTML = "";
    completedTaskList.innerHTML = "";

    pendingCount.textContent = pendingTasks.length;
    completedCount.textContent = completedTasks.length;

    // Render pending task cards
    pendingTasks.forEach((task) => {
      pendingTaskList.appendChild(createTaskCard(task));
    });

    // Render completed task cards
    completedTasks.forEach((task) => {
      completedTaskList.appendChild(createTaskCard(task));
    });

    // Show or hide sections cleanly
    pendingSection.classList.toggle("hidden", pendingTasks.length === 0);
    completedSection.classList.toggle("hidden", completedTasks.length === 0);

    // Friendly empty state when no tasks are visible
    if (visibleTasks.length === 0) {
      showEmptyState();
    } else {
      emptyState.classList.add("hidden");
    }
  }

  function showEmptyState() {
    emptyState.classList.remove("hidden");

    const hasSearchOrFilter =
      searchQuery.length > 0 ||
      (!statusFilterSelect.disabled && statusFilter !== "all") ||
      (!priorityFilterSelect.disabled && priorityFilter !== "all");

    if (tasks.length === 0) {
      emptyStateTitle.textContent = "No tasks yet";
      emptyStateText.textContent =
        "Create your first task to start organizing your day with TaskFlow.";
      emptyStateBtn.textContent = "Add Your First Task";
      emptyStateBtn.onclick = () => openTaskModal();
      return;
    }

    if (hasSearchOrFilter) {
      emptyStateTitle.textContent = "No matching tasks found";
      emptyStateText.textContent =
        "Try clearing your search or adjusting the filter options.";
      emptyStateBtn.textContent = "Reset Filters";
      emptyStateBtn.onclick = resetFilters;
      return;
    }

    if (currentView === "completed") {
      emptyStateTitle.textContent = "No completed tasks yet";
      emptyStateText.textContent =
        "Tasks you mark as completed will appear here for easy tracking.";
      emptyStateBtn.textContent = "View My Tasks";
      emptyStateBtn.onclick = () => switchView("my-tasks");
      return;
    }

    if (currentView === "important") {
      emptyStateTitle.textContent = "No high-priority tasks";
      emptyStateText.textContent =
        "Add a task with High priority to highlight your most important work here.";
      emptyStateBtn.textContent = "Add Important Task";
      emptyStateBtn.onclick = () => {
        openTaskModal();
        taskPriorityInput.value = "High";
      };
      return;
    }

    emptyStateTitle.textContent = "All caught up!";
    emptyStateText.textContent =
      "You have no pending tasks right now. Add a new task whenever you are ready.";
    emptyStateBtn.textContent = "Add New Task";
    emptyStateBtn.onclick = () => openTaskModal();
  }

  function resetFilters() {
    searchInput.value = "";
    searchQuery = "";
    clearSearchBtn.classList.add("hidden");

    if (!statusFilterSelect.disabled) {
      statusFilter = "all";
      statusFilterSelect.value = "all";
    }
    if (!priorityFilterSelect.disabled) {
      priorityFilter = "all";
      priorityFilterSelect.value = "all";
    }

    renderTasks();
  }

  // ========================================================================
  // DOM Builder for Task Card (Safe against HTML injection)
  // ========================================================================

  function createTaskCard(task) {
    const overdue = isTaskOverdue(task);
    const dueToday = !task.completed && isDueToday(task.dueDate);

    const card = document.createElement("article");
    card.className = "task-card";
    if (task.completed) {
      card.classList.add("is-completed");
    } else if (overdue) {
      card.classList.add("is-overdue");
    }

    // Top section: Checkbox + Title + Priority Badge
    const topRow = document.createElement("div");
    topRow.className = "task-card-top";

    const titleRow = document.createElement("div");
    titleRow.className = "task-title-row";

    const checkboxBtn = document.createElement("button");
    checkboxBtn.type = "button";
    checkboxBtn.className = `task-checkbox${task.completed ? " checked" : ""}`;
    checkboxBtn.setAttribute(
      "aria-label",
      task.completed ? `Mark "${task.title}" as pending` : `Mark "${task.title}" as completed`
    );
    checkboxBtn.title = task.completed ? "Mark as pending" : "Mark as completed";
    checkboxBtn.innerHTML = task.completed
      ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`
      : "";
    checkboxBtn.addEventListener("click", () => toggleTaskCompletion(task.id));

    const titleWrap = document.createElement("div");
    titleWrap.className = "task-title-wrap";

    const titleEl = document.createElement("h3");
    titleEl.className = "task-title";
    titleEl.textContent = task.title;
    titleWrap.appendChild(titleEl);

    if (task.description) {
      const descEl = document.createElement("p");
      descEl.className = "task-description";
      descEl.textContent = task.description;
      titleWrap.appendChild(descEl);
    }

    titleRow.appendChild(checkboxBtn);
    titleRow.appendChild(titleWrap);

    const priorityBadge = document.createElement("span");
    const priorityKey = (task.priority || "Medium").toLowerCase();
    priorityBadge.className = `badge badge-priority-${priorityKey}`;
    priorityBadge.textContent = task.priority || "Medium";

    topRow.appendChild(titleRow);
    topRow.appendChild(priorityBadge);

    // Middle metadata row: Category + Status Badge
    const metaRow = document.createElement("div");
    metaRow.className = "task-meta";

    const categoryBadge = document.createElement("span");
    categoryBadge.className = "badge badge-category";
    categoryBadge.textContent = task.category || "Work";
    metaRow.appendChild(categoryBadge);

    const statusBadge = document.createElement("span");
    if (task.completed) {
      statusBadge.className = "badge badge-status-completed";
      statusBadge.textContent = "Completed";
    } else if (overdue) {
      statusBadge.className = "badge badge-status-overdue";
      statusBadge.textContent = "Overdue";
    } else {
      statusBadge.className = "badge badge-status-pending";
      statusBadge.textContent = "Pending";
    }
    metaRow.appendChild(statusBadge);

    // Footer row: Due date + Edit/Delete buttons
    const footerRow = document.createElement("div");
    footerRow.className = "task-card-footer";

    const dueDateEl = document.createElement("span");
    dueDateEl.className = "task-due-date";
    if (overdue) {
      dueDateEl.classList.add("overdue-text");
    } else if (dueToday) {
      dueDateEl.classList.add("today-text");
    }

    dueDateEl.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`;
    const dueTextSpan = document.createElement("span");
    dueTextSpan.textContent = formatDueDate(task.dueDate);
    dueDateEl.appendChild(dueTextSpan);

    const actionsWrap = document.createElement("div");
    actionsWrap.className = "task-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "card-action-btn";
    editBtn.setAttribute("aria-label", `Edit "${task.title}"`);
    editBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg><span>Edit</span>`;
    editBtn.addEventListener("click", () => openTaskModal(task));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "card-action-btn delete-btn";
    deleteBtn.setAttribute("aria-label", `Delete "${task.title}"`);
    deleteBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg><span>Delete</span>`;
    deleteBtn.addEventListener("click", () => openDeleteModal(task.id));

    actionsWrap.appendChild(editBtn);
    actionsWrap.appendChild(deleteBtn);

    footerRow.appendChild(dueDateEl);
    footerRow.appendChild(actionsWrap);

    card.appendChild(topRow);
    card.appendChild(metaRow);
    card.appendChild(footerRow);

    return card;
  }

  // ========================================================================
  // Toast Feedback Messages
  // ========================================================================

  function showToast(message, type = "success") {
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.setAttribute("role", "status");

    const textSpan = document.createElement("span");
    textSpan.className = "toast-text";
    textSpan.textContent = message;

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "toast-close";
    closeBtn.setAttribute("aria-label", "Dismiss notification");
    closeBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;

    const removeToast = () => {
      if (toast.parentNode) {
        toast.remove();
      }
    };

    closeBtn.addEventListener("click", removeToast);

    toast.appendChild(textSpan);
    toast.appendChild(closeBtn);
    toastContainer.appendChild(toast);

    setTimeout(removeToast, 3200);
  }

  // Start TaskFlow once the DOM is ready
  document.addEventListener("DOMContentLoaded", initApp);
})();
