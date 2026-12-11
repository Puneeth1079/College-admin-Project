(function () {
  const THEME_STORAGE_KEY = 'collegeAdminTheme';
  const SIDEBAR_STORAGE_KEY = 'collegeAdminSidebarCollapsed';

  // Apply persisted theme as early as possible
  function applySavedTheme() {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    const theme = saved === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    return theme;
  }

  applySavedTheme();

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(THEME_STORAGE_KEY, next);
    updateThemeToggleLabel();
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: next } }));
  }

  function updateThemeToggleLabel() {
    const btn = document.getElementById('themeToggleBtn');
    if (!btn) return;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    btn.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
    btn.innerHTML = isDark
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function apiFetch(endpoint, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = new Headers(options.headers || {});

    if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && window.__CA_CSRF_TOKEN__) {
      headers.set('X-CSRF-Token', window.__CA_CSRF_TOKEN__);
    }

    const response = await fetch(`${window.APP_CONFIG.API_BASE_URL}${endpoint}`, {
      ...options,
      method,
      headers,
      credentials: 'include',
      body:
        options.body && typeof options.body === 'object' && !(options.body instanceof FormData)
          ? JSON.stringify(options.body)
          : options.body,
    });

    let payload = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      payload = await response.json();
    }

    if (response.status === 401 && !options.skipAuthRedirect) {
      const reason = payload && payload.code === 'TOKEN_EXPIRED' ? 'expired' : 'unauthorized';
      window.location.href = `login.html?reason=${encodeURIComponent(reason)}`;
      throw new Error((payload && payload.message) || 'Authentication required.');
    }

    if (!response.ok) {
      const error = new Error((payload && payload.message) || `Request failed (${response.status})`);
      error.status = response.status;
      error.data = payload;
      throw error;
    }

    return payload;
  }

  async function requireAdminAuth() {
    try {
      const result = await apiFetch('/auth/me', { skipAuthRedirect: true });
      if (!result || !result.user) {
        window.location.href = 'login.html?reason=unauthorized';
        return null;
      }

      window.__CA_CSRF_TOKEN__ = result.csrfToken || null;
      window.__CA_USER__ = result.user;

      const nameEl = document.getElementById('adminNameDisplay');
      const emailEl = document.getElementById('adminEmailDisplay');
      const avatarEl = document.getElementById('adminAvatarInitials');

      if (nameEl) nameEl.textContent = result.user.name || 'Administrator';
      if (emailEl) emailEl.textContent = result.user.email || '';
      if (avatarEl) {
        const parts = String(result.user.name || 'AD').trim().split(/\s+/);
        avatarEl.textContent =
          parts.length >= 2
            ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
            : parts[0].slice(0, 2).toUpperCase();
      }

      return result.user;
    } catch {
      window.location.href = 'login.html?reason=unauthorized';
      return null;
    }
  }

  async function handleLogout() {
    try {
      await apiFetch('/auth/logout', { method: 'POST', skipAuthRedirect: true });
    } catch {
      // Redirect even if cookie was already expired
    } finally {
      window.__CA_CSRF_TOKEN__ = null;
      window.__CA_USER__ = null;
      window.location.href = 'login.html?reason=logged_out';
    }
  }

  function showToast(message, type = 'info', duration = 3500) {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const textSpan = document.createElement('span');
    textSpan.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn btn-ghost btn-sm';
    closeBtn.style.color = '#ffffff';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => toast.remove());

    toast.appendChild(textSpan);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, duration);
  }

  function showConfirmDialog({
    title = 'Confirm Action',
    message = 'Are you sure you want to proceed?',
    confirmText = 'Confirm',
    danger = false,
  }) {
    return new Promise((resolve) => {
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');

      const card = document.createElement('div');
      card.className = 'modal-card';

      const heading = document.createElement('h3');
      heading.textContent = title;

      const body = document.createElement('p');
      body.textContent = message;

      const actions = document.createElement('div');
      actions.className = 'modal-actions';

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn btn-secondary';
      cancelBtn.textContent = 'Cancel';

      const confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';
      confirmBtn.textContent = confirmText;

      const cleanup = (result) => {
        document.removeEventListener('keydown', onKeyDown);
        backdrop.remove();
        resolve(result);
      };

      const onKeyDown = (e) => {
        if (e.key === 'Escape') cleanup(false);
      };

      cancelBtn.addEventListener('click', () => cleanup(false));
      confirmBtn.addEventListener('click', () => cleanup(true));
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) cleanup(false);
      });
      document.addEventListener('keydown', onKeyDown);

      actions.appendChild(cancelBtn);
      actions.appendChild(confirmBtn);
      card.appendChild(heading);
      card.appendChild(body);
      card.appendChild(actions);
      backdrop.appendChild(card);
      document.body.appendChild(backdrop);

      confirmBtn.focus();
    });
  }

  function initSidebar(activeKey) {
    const sidebar = document.getElementById('appSidebar');
    if (!sidebar) return;

    const navItems = [
      {
        key: 'dashboard',
        href: 'dashboard.html',
        label: 'Dashboard',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
      },
      {
        key: 'students',
        href: 'students.html',
        label: 'All Students',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
      },
      {
        key: 'add-student',
        href: 'add-student.html',
        label: 'Add Student',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>',
      },
      {
        key: 'faculty',
        href: 'faculty.html',
        label: 'All Faculty',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>',
      },
      {
        key: 'add-faculty',
        href: 'add-faculty.html',
        label: 'Add Faculty',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="7" r="4"/><path d="M5.5 21a6.5 6.5 0 0 1 13 0"/><line x1="12" y1="14" x2="12" y2="20"/><line x1="9" y1="17" x2="15" y2="17"/></svg>',
      },
      {
        key: 'about',
        href: 'about.html',
        label: 'About',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
      },
    ];

    sidebar.innerHTML = `
      <div class="sidebar-header">
        <a href="dashboard.html" class="sidebar-brand">
          <span class="brand-icon" aria-hidden="true">CA</span>
          <span class="sidebar-label">College Admin</span>
        </a>
      </div>
      <nav class="sidebar-nav" aria-label="Main Navigation">
        <span class="nav-section-label">Administration</span>
        ${navItems
          .map(
            (item) => `
          <a href="${item.href}" class="nav-link ${item.key === activeKey ? 'active' : ''}">
            ${item.icon}
            <span class="sidebar-label">${item.label}</span>
          </a>
        `
          )
          .join('')}
      </nav>
      <div class="sidebar-footer">
        <button type="button" id="sidebarLogoutBtn" class="nav-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          <span class="sidebar-label">Logout</span>
        </button>
      </div>
    `;

    // Restore collapsed state on desktop
    if (localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true' && window.innerWidth > 768) {
      document.body.classList.add('sidebar-collapsed');
    }

    const toggleBtn = document.getElementById('sidebarToggleBtn');
    const backdrop = document.getElementById('sidebarBackdrop');

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        if (window.innerWidth <= 768) {
          document.body.classList.toggle('sidebar-open');
        } else {
          document.body.classList.toggle('sidebar-collapsed');
          localStorage.setItem(
            SIDEBAR_STORAGE_KEY,
            document.body.classList.contains('sidebar-collapsed') ? 'true' : 'false'
          );
        }
      });
    }

    if (backdrop) {
      backdrop.addEventListener('click', () => {
        document.body.classList.remove('sidebar-open');
      });
    }

    const logoutButtons = [
      document.getElementById('sidebarLogoutBtn'),
      document.getElementById('topbarLogoutBtn'),
    ].filter(Boolean);

    logoutButtons.forEach((btn) => {
      btn.addEventListener('click', handleLogout);
    });

    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) {
      updateThemeToggleLabel();
      themeBtn.addEventListener('click', toggleTheme);
    }
  }

  function populateSelect(selectEl, options, defaultOptionLabel = '') {
    if (!selectEl) return;
    const previousValue = selectEl.value;
    selectEl.innerHTML = '';

    if (defaultOptionLabel) {
      const defaultOpt = document.createElement('option');
      defaultOpt.value = '';
      defaultOpt.textContent = defaultOptionLabel;
      selectEl.appendChild(defaultOpt);
    }

    options.forEach((opt) => {
      const optionEl = document.createElement('option');
      if (typeof opt === 'object' && opt !== null) {
        optionEl.value = opt.value;
        optionEl.textContent = opt.label;
      } else {
        optionEl.value = opt;
        optionEl.textContent = opt;
      }
      selectEl.appendChild(optionEl);
    });

    if (previousValue) {
      selectEl.value = previousValue;
    }
  }

  function formatDate(dateVal) {
    if (!dateVal) return '—';
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  function formatDateInput(dateVal) {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return '';
    return d.toISOString().split('T')[0];
  }

  function formatDateTime(dateVal) {
    if (!dateVal) return '—';
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function getInitials(firstName, lastName) {
    const f = String(firstName || '').trim().charAt(0);
    const l = String(lastName || '').trim().charAt(0);
    return `${f}${l}`.toUpperCase() || 'NA';
  }

  function getCgpaIndicator(cgpa) {
    const val = Number(cgpa);
    if (!Number.isFinite(val)) return { label: 'N/A', className: 'badge-neutral' };
    if (val >= 9) return { label: 'Excellent', className: 'badge-excellent' };
    if (val >= 7.5) return { label: 'Good', className: 'badge-good' };
    if (val >= 6) return { label: 'Average', className: 'badge-average' };
    return { label: 'Needs Improvement', className: 'badge-poor' };
  }

  function getAttendanceIndicator(attendance) {
    const val = Number(attendance);
    if (!Number.isFinite(val)) return { label: 'N/A', className: 'badge-neutral' };
    if (val >= 85) return { label: 'Good', className: 'badge-good' };
    if (val >= 75) return { label: 'Warning', className: 'badge-warning' };
    return { label: 'Low Attendance', className: 'badge-poor' };
  }

  function getStatusBadgeClass(status) {
    switch (status) {
      case 'Active':
        return 'badge-active';
      case 'Graduated':
        return 'badge-graduated';
      case 'On Leave':
        return 'badge-onleave';
      case 'Inactive':
        return 'badge-inactive';
      default:
        return 'badge-neutral';
    }
  }

  /**
   * Neutralize potential spreadsheet formula injection before quoting CSV cells.
   */
  function sanitizeCsvCell(rawValue) {
    if (rawValue === null || rawValue === undefined) return '""';
    let str = Array.isArray(rawValue) ? rawValue.join('; ') : String(rawValue);
    str = str.replace(/\r?\n/g, ' ');
    if (/^[\t\r ]*[=+\-@]/.test(str)) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  }

  function exportToCsv(filename, headers, rows) {
    const csvLines = [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map((row) => row.map(sanitizeCsvCell).join(',')),
    ];
    const blob = new Blob([csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function setButtonLoading(btn, isLoading, loadingText = 'Processing...') {
    if (!btn) return;
    if (isLoading) {
      btn.dataset.originalHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner spinner-sm" aria-hidden="true"></span><span>${escapeHtml(
        loadingText
      )}</span>`;
    } else {
      btn.disabled = false;
      if (btn.dataset.originalHtml) {
        btn.innerHTML = btn.dataset.originalHtml;
      }
    }
  }

  function showFieldError(fieldId, message) {
    const input = document.getElementById(fieldId);
    const errorEl = document.getElementById(`${fieldId}Error`);
    if (input) input.classList.toggle('is-invalid', Boolean(message));
    if (errorEl) errorEl.textContent = message || '';
  }

  function clearFormErrors(formEl) {
    if (!formEl) return;
    formEl.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    formEl.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
    });
  }

  window.CollegeAdmin = {
    apiFetch,
    requireAdminAuth,
    handleLogout,
    initSidebar,
    toggleTheme,
    updateThemeToggleLabel,
    escapeHtml,
    populateSelect,
    formatDate,
    formatDateInput,
    formatDateTime,
    getInitials,
    getCgpaIndicator,
    getAttendanceIndicator,
    getStatusBadgeClass,
    exportToCsv,
    showToast,
    showConfirmDialog,
    setButtonLoading,
    showFieldError,
    clearFormErrors,
  };
})();
