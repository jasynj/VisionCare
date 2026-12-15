const token = new URLSearchParams(location.search).get("token");
const feedback = document.querySelector("#feedback");
const controls = document.querySelector("#controls");

controls.onclick = async (event) => {
  const button = event.target.closest("button");
  if (!button || controls.getAttribute("aria-busy") === "true") return;
  controls.setAttribute("aria-busy", "true");
  const direction = button.dataset.direction;
  try {
    const response = await fetch("/submit_direction", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, direction }),
    });
    if (!response.ok) throw new Error();
    feedback.textContent = button.getAttribute("aria-label") || "Skipped";
  } catch {
    feedback.textContent = "Couldn’t send your answer. Try again.";
  } finally {
    controls.removeAttribute("aria-busy");
  }
};

async function checkFinished() {
  try {
    const response = await fetch("/check_finished/" + token);
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (data.finished) {
      controls.hidden = true;
      document.querySelector("#exit").hidden = true;
      feedback.textContent = "";
      for (const eye of ["right", "left"]) {
        document.getElementById(eye).textContent =
          (eye === "right" ? "Right" : "Left") + " eye  " + data[eye + "_eye"] + "/8 (" + data[eye + "_acuity"] + ")";
      }
      document.querySelector("#complete").hidden = false;
      document.querySelector("#complete a").focus();
      return;
    }
  } catch {
    feedback.textContent = "Connection lost. Retrying…";
  }
  setTimeout(checkFinished, 1000);
}
checkFinished();
