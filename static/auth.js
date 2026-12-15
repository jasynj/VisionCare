const login = document.querySelector("#login");
const signup = document.querySelector("#signup");
const notice = document.querySelector("[role=status]");

function switchForm(next) {
  notice.textContent = "";
  for (const form of [login, signup]) {
    form.hidden = form !== next;
    form.querySelector(".error").textContent = "";
    form.elements.password.value = "";
    if (form.elements.password.type === "text") form.querySelector(".reveal").click();
  }
  document.title = next.querySelector("h1").textContent + " · VisionCare";
  next.querySelector("h1").focus();
}

for (const form of [login, signup]) {
  const toggle = form.querySelector(".switch button");
  toggle.onclick = () => switchForm(form === login ? signup : login);
  const reveal = form.querySelector(".reveal");
  reveal.onclick = () => {
    const password = form.elements.password;
    const show = password.type === "password";
    password.type = show ? "text" : "password";
    reveal.textContent = show ? "Hide" : "Show";
    reveal.setAttribute("aria-label", reveal.textContent + " password");
  };

  form.onsubmit = async (event) => {
    event.preventDefault();
    const error = form.querySelector(".error");
    const submit = form.querySelector("[type=submit]");
    const data = Object.fromEntries(new FormData(form));
    notice.textContent = error.textContent = "";
    for (const key in data) {
      if (key !== "password") data[key] = data[key].trim();
      if (!data[key]) {
        error.textContent = "Complete all fields to continue.";
        form.elements[key].focus();
        return;
      }
    }
    toggle.disabled = submit.disabled = true;
    try {
      const response = await fetch("/" + form.id, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (!response.ok) {
        error.textContent = response.status === 401
          ? "Check your email address and password and try again."
          : result.error || "Please try again.";
      } else if (form === signup) {
        signup.reset();
        switchForm(login);
        login.elements.email.value = data.email;
        notice.textContent = "Account created. Sign in to continue.";
        login.elements.password.focus();
      } else {
        location.assign(result.redirect);
      }
    } catch {
      error.textContent = "Couldn’t reach VisionCare. Check your connection and try again.";
    } finally {
      toggle.disabled = submit.disabled = false;
    }
  };
}
