document.addEventListener('DOMContentLoaded', async () => {
  const { apiFetch, showToast, setButtonLoading, updateThemeToggleLabel, toggleTheme } =
    window.CollegeAdmin;

  const themeBtn = document.getElementById('themeToggleBtn');
  if (themeBtn) {
    updateThemeToggleLabel();
    themeBtn.addEventListener('click', toggleTheme);
  }

  const loginForm = document.getElementById('loginForm');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const togglePasswordBtn = document.getElementById('togglePasswordBtn');
  const loginErrorBox = document.getElementById('loginErrorBox');
  const loginInfoBox = document.getElementById('loginInfoBox');
  const loginSubmitBtn = document.getElementById('loginSubmitBtn');

  // Show contextual banner when redirected due to expiry or logout
  const params = new URLSearchParams(window.location.search);
  const reason = params.get('reason');
  if (loginInfoBox && reason) {
    if (reason === 'expired') {
      loginInfoBox.textContent = 'Your session expired. Please log in again.';
      loginInfoBox.classList.remove('hidden');
    } else if (reason === 'logged_out') {
      loginInfoBox.textContent = 'You have been logged out successfully.';
      loginInfoBox.classList.remove('hidden');
    } else if (reason === 'unauthorized') {
      loginInfoBox.textContent = 'Please sign in as an administrator to access that page.';
      loginInfoBox.classList.remove('hidden');
    }
  }

  // If already authenticated with a valid session cookie, redirect to dashboard
  try {
    const me = await apiFetch('/auth/me', { skipAuthRedirect: true });
    if (me && me.user) {
      window.location.href = 'dashboard.html';
      return;
    }
  } catch {
    // Stay on login page when unauthenticated
  }

  if (togglePasswordBtn && passwordInput) {
    togglePasswordBtn.addEventListener('click', () => {
      const isHidden = passwordInput.type === 'password';
      passwordInput.type = isHidden ? 'text' : 'password';
      togglePasswordBtn.textContent = isHidden ? 'Hide' : 'Show';
      togglePasswordBtn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (loginErrorBox) {
        loginErrorBox.classList.add('hidden');
        loginErrorBox.textContent = '';
      }

      const email = emailInput.value.trim();
      const password = passwordInput.value;

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (loginErrorBox) {
          loginErrorBox.textContent = 'Please enter a valid administrator email address.';
          loginErrorBox.classList.remove('hidden');
        }
        emailInput.focus();
        return;
      }

      if (!password) {
        if (loginErrorBox) {
          loginErrorBox.textContent = 'Please enter your password.';
          loginErrorBox.classList.remove('hidden');
        }
        passwordInput.focus();
        return;
      }

      setButtonLoading(loginSubmitBtn, true, 'Signing in...');
      try {
        await apiFetch('/auth/login', {
          method: 'POST',
          skipAuthRedirect: true,
          body: { email, password },
        });
        showToast('Login successful! Redirecting to dashboard...', 'success');
        window.location.href = 'dashboard.html';
      } catch (err) {
        if (loginErrorBox) {
          loginErrorBox.textContent = err.message || 'Invalid email or password.';
          loginErrorBox.classList.remove('hidden');
        }
        setButtonLoading(loginSubmitBtn, false);
      }
    });
  }
});
