document.addEventListener("DOMContentLoaded", () => {
  const signupForm = document.getElementById("signupForm");
  const loginForm = document.getElementById("loginForm");
  const logoutBtn = document.getElementById("logoutBtn");
  const authMessage = document.getElementById("authMessage");

  // Utility: show message
  function showMessage(msg, type = "error") {
    if (!authMessage) return;
    authMessage.textContent = msg;
    authMessage.className = `auth-message ${type}`;
    authMessage.style.display = "block";
  }

  /* ---------- SIGNUP ---------- */
  if (signupForm) {
    signupForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("signupName").value.trim();
      const email = document.getElementById("signupEmail").value.trim();
      const password = document.getElementById("signupPassword").value;

      if (!name || !email || !password) {
        showMessage("Please fill all fields.", "error");
        return;
      }

      const userData = { name, email, password };
      localStorage.setItem("gesture_user", JSON.stringify(userData));

      showMessage("Signup successful! Redirecting to login...", "success");

      setTimeout(() => {
        window.location.href = "index.html";
      }, 1500);
    });
  }

  /* ---------- LOGIN ---------- */
  if (loginForm) {
    loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const email = document.getElementById("loginEmail").value.trim();
      const password = document.getElementById("loginPassword").value;

      const storedUser = JSON.parse(localStorage.getItem("gesture_user"));

      if (storedUser && storedUser.email === email && storedUser.password === password) {
        localStorage.setItem("gm_loggedIn_v1", JSON.stringify(storedUser));
        showMessage("Login successful! Redirecting...", "success");

        setTimeout(() => {
          window.location.href = "music-player.html";
        }, 1500);
      } else {
        showMessage("Invalid email or password.", "error");
      }
    });
  }

  /* ---------- LOGOUT ---------- */
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      localStorage.removeItem("gm_loggedIn_v1");
      window.location.href = "index.html";
    });
  }
});
