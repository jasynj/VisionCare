const token = new URLSearchParams(location.search).get("token");
const start = document.querySelector("#start");
const cancel = document.querySelector("#cancel");
const statusText = document.querySelector("#status");
const STEP_THRESHOLD = 1.5;
const STEP_MIN_INTERVAL = 300;
const AVERAGE_STEP_LENGTH = 0.7;
let tracking = false;
let gravity, samples, stepCount, lastAccMagnitude, lastStepTime, timer;

function stopTracking(message) {
  clearTimeout(timer);
  window.removeEventListener("devicemotion", calibrate);
  window.removeEventListener("devicemotion", handleMotion);
  tracking = false;
  cancel.hidden = true;
  start.disabled = start.hidden = false;
  statusText.textContent = message;
}

start.onclick = async () => {
  if (!window.isSecureContext) return stopTracking("Open VisionCare over HTTPS on both devices to enable motion access.");
  if (!window.DeviceMotionEvent) return stopTracking("Motion sensors are unavailable. Try a different phone.");
  start.disabled = true;
  statusText.textContent = "Waiting for motion access…";
  try {
    if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() !== "granted") {
      return stopTracking("Allow motion access in your browser settings, then try again.");
    }
    start.hidden = true;
    cancel.hidden = false;
    statusText.textContent = "Hold still while your phone calibrates…";
    gravity = { x: 0, y: 0, z: 0 };
    samples = stepCount = lastAccMagnitude = lastStepTime = 0;
    window.addEventListener("devicemotion", calibrate);
    timer = setTimeout(() => stopTracking("No motion detected. Check motion access or try a different phone."), 10000);
  } catch {
    stopTracking("Couldn’t access motion sensors. Check your browser settings and try again.");
  }
};
cancel.onclick = () => stopTracking("Setup canceled.");

function calibrate(event) {
  const acc = event.accelerationIncludingGravity;
  if (!acc || acc.x == null || acc.y == null || acc.z == null) return;
  for (const axis of ["x", "y", "z"]) gravity[axis] += acc[axis];
  if (++samples < 50) return;
  for (const axis of ["x", "y", "z"]) gravity[axis] /= samples;
  clearTimeout(timer);
  window.removeEventListener("devicemotion", calibrate);
  tracking = true;
  statusText.textContent = "Move away from your laptop now. Target distance is 3 meters.";
  window.addEventListener("devicemotion", handleMotion);
}

async function handleMotion(event) {
  if (!tracking) return;

  const acc = event.accelerationIncludingGravity;
  const timestamp = event.timeStamp;

  if (!acc || acc.x === null || acc.y === null || acc.z === null) {
    stopTracking("No motion data. Check your phone settings and try again.");
    return;
  }

  const linearAcc = {
    x: acc.x - gravity.x,
    y: acc.y - gravity.y,
    z: acc.z - gravity.z,
  };

  const accMagnitude = Math.sqrt(
    linearAcc.x ** 2 + linearAcc.y ** 2 + linearAcc.z ** 2
  );

  if (
    Math.abs(accMagnitude - lastAccMagnitude) > STEP_THRESHOLD &&
    timestamp - lastStepTime > STEP_MIN_INTERVAL
  ) {
    stepCount++;
    lastStepTime = timestamp;
  }

  lastAccMagnitude = accMagnitude;

  const totalDistance = stepCount * AVERAGE_STEP_LENGTH;
  if (totalDistance >= 3.0) {
    tracking = false;
    window.removeEventListener("devicemotion", handleMotion);
    cancel.hidden = true;
    statusText.textContent = "Distance reached. Connecting…";

    if (navigator.vibrate) {
      try {
        navigator.vibrate(500);
      } catch (err) {
        console.warn("Vibration not allowed or failed.");
      }
    }

    try {
      const response = await fetch("/mark_ready/" + token, { method: "POST" });
      if (!response.ok) throw new Error();
      location.replace("/controller?token=" + token);
    } catch {
      stopTracking("Couldn’t connect. Return to the laptop and try setup again.");
    }
  } else if (stepCount) {
    statusText.textContent = "Estimated distance " + totalDistance.toFixed(1) + " of 3 meters";
  }
}
