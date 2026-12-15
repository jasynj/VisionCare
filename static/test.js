const paired = document.querySelector(".exam").dataset.mode === "paired";
const token = new URLSearchParams(location.search).get("token");
const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
const instruction = document.querySelector("#instruction");
const promptText = document.querySelector("#prompt");
const details = document.querySelector("#details");
const question = document.querySelector("#question");
const feedback = document.querySelector("#feedback");
const scores = { left_eye: 0, right_eye: 0 };
let eye = "left";
let index = 0;
let direction;
const testSizes = [
  { label: "20/100", size: 21.875, gap: 4.38 },
  { label: "20/80", size: 17.5, gap: 3.5 },
  { label: "20/60", size: 13.125, gap: 2.63 },
  { label: "20/50", size: 13.125, gap: 2.19 },
  { label: "20/40", size: 8.75, gap: 1.75 },
  { label: "20/30", size: 6.5625, gap: 1.31 },
  { label: "20/20", size: 4.375, gap: 0.875 },
  { label: "20/15", size: 3.28, gap: 0.656 },
];
const angleDeg = {
  up: 90,
  right: 180,
  down: 270,
  left: 0,
  "up-right": 135,
  "down-right": 225,
  "down-left": 315,
  "up-left": 45,
};
function drawLandoltC(sizeMm, gapMm, direction) {
  const pxPerMm = 3.78;
  const outerRadius = (sizeMm * pxPerMm) / 2;
  const gapThickness = gapMm * pxPerMm;
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  ctx.lineWidth = gapThickness;
  ctx.strokeStyle = "black";
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  const angle = angleDeg[direction];
  ctx.rotate((angle * Math.PI) / 180);
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillRect(
    -outerRadius - gapThickness,
    -gapThickness / 2,
    gapThickness * 2,
    gapThickness
  );
  ctx.restore();
  ctx.globalCompositeOperation = "source-over";
}

// The gap is cut on the left of the ring before rotation.
const directions = Object.keys(angleDeg);

function startRound() {
  question.hidden = true;
  instruction.hidden = false;
  promptText.textContent = "Cover your " + (eye === "left" ? "right" : "left") + " eye";
  details.textContent = "Keep your " + eye + " eye open. Choose the direction of the gap in the C.";
  setTimeout(showQuestion, paired ? 4000 : 5000);
}

function showQuestion() {
  instruction.hidden = true;
  question.hidden = false;
  const test = testSizes[index];
  direction = directions[Math.floor(Math.random() * directions.length)];
  drawLandoltC(test.size, test.gap, direction);
  document.querySelector("#progress").textContent =
    (eye === "left" ? "Left" : "Right") + " eye · " + (index + 1) + " of " + testSizes.length +
    (paired ? "" : " · " + test.label);
  if (paired) setTimeout(pollPhone, 350);
}

function answer(value) {
  if (question.hidden) return;
  if (value === direction) scores[eye + "_eye"]++;
  index++;
  if (index < testSizes.length) return showQuestion();
  if (eye === "right") return finish();
  index = 0;
  eye = "right";
  startRound();
}

async function finish() {
  question.hidden = true;
  instruction.hidden = false;
  promptText.textContent = "Test complete";
  document.querySelector("#exit").hidden = true;
  details.textContent = "Right eye  " + scores.right_eye + "/8\nLeft eye  " + scores.left_eye + "/8";
  feedback.textContent = "Saving results…";
  try {
    const response = await fetch("/submit_score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(scores),
    });
    if (!response.ok) throw new Error();
    const result = await response.json();
    details.textContent = "Right eye  " + scores.right_eye + "/8 (" + result.right_eye_acuity + ")\n" +
      "Left eye  " + scores.left_eye + "/8 (" + result.left_eye_acuity + ")";
    feedback.textContent = "Results saved.";
  } catch {
    feedback.textContent = "Couldn’t confirm the save. Check your test history.";
  }
  document.querySelector("#actions").hidden = false;
}

async function pollPhone() {
  try {
    const waiting = question.hidden;
    const path = waiting ? "/check_ready/" + token : "/get_direction?token=" + token;
    const response = await fetch(path);
    if (!response.ok) throw new Error();
    const data = await response.json();
    feedback.textContent = "";
    if (waiting && data.ready) return startRound();
    if (!waiting && data.direction) return answer(data.direction);
  } catch {
    feedback.textContent = "Connection lost. Retrying…";
  }
  setTimeout(pollPhone, 500);
}

if (paired) {
  pollPhone();
} else {
  question.onclick = (event) => {
    const button = event.target.closest("button");
    if (button) answer(button.dataset.direction);
  };
  startRound();
}
