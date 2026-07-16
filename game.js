// `RHYMES` is defined by rhymes.js, loaded before this script in index.html.
const rhymes = RHYMES;

const ROUND_SECONDS = 60;
const SWIPE_THRESHOLD = 90; // px of horizontal travel needed to commit a swipe

// --- Screens ---
const startScreen = document.getElementById("start-screen");
const playScreen = document.getElementById("play-screen");
const resultsScreen = document.getElementById("results-screen");

// --- Play elements ---
const card = document.getElementById("card");
const cardText = document.getElementById("card-text");
const timerEl = document.getElementById("timer");
const liveCorrectEl = document.getElementById("live-correct");
const livePassEl = document.getElementById("live-pass");

// --- Countdown elements ---
const countdownEl = document.getElementById("countdown");
const countdownNumEl = document.getElementById("countdown-num");

// --- Results elements ---
const finalCorrectEl = document.getElementById("final-correct");
const finalPassEl = document.getElementById("final-pass");
const correctListEl = document.getElementById("correct-list");
const passListEl = document.getElementById("pass-list");

// --- Buttons ---
document.getElementById("go-btn").addEventListener("click", startGame);
document.getElementById("restart-btn").addEventListener("click", startGame);
document.getElementById("correct-btn").addEventListener("click", () => resolveCard(true));
document.getElementById("pass-btn").addEventListener("click", () => resolveCard(false));

// --- Round state ---
let deck = [];
let current = null;
let correct = [];
let passed = [];
let timeLeft = ROUND_SECONDS;
let timerId = null;
let countdownId = null; // pending countdown step timeout
let locked = false; // ignore input while a card animates out

function showScreen(screen) {
  [startScreen, playScreen, resultsScreen].forEach((s) => s.classList.add("hidden"));
  screen.classList.remove("hidden");
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function nextCard() {
  if (deck.length === 0) deck = shuffle(rhymes); // reshuffle once pool is exhausted
  current = deck.pop();
  cardText.textContent = current;
  resetCardPosition();
}

function resetCardPosition() {
  card.style.transition = "none";
  card.style.transform = "translateX(0) rotate(0deg)";
  card.style.opacity = "1";
  updateSwipeLabels(0);
  // force reflow so the next transition applies cleanly
  void card.offsetWidth;
  card.style.transition = "";
  locked = false;
}

function startGame() {
  deck = shuffle(rhymes);
  correct = [];
  passed = [];
  timeLeft = ROUND_SECONDS;
  locked = true; // block input until the countdown finishes
  liveCorrectEl.textContent = "0";
  livePassEl.textContent = "0";
  timerEl.textContent = String(timeLeft);
  timerEl.classList.remove("low");
  cardText.textContent = ""; // hide any leftover card behind the overlay

  clearInterval(timerId);
  timerId = null;
  clearTimeout(countdownId);

  showScreen(playScreen);
  runCountdown(beginRound);
}

// Show 3...2...1...Go! over the play screen, then invoke `done`.
function runCountdown(done) {
  const steps = ["3", "2", "1", "Go!"];
  let i = 0;
  countdownEl.classList.remove("hidden");

  const step = () => {
    countdownNumEl.textContent = steps[i];
    // restart the pop animation for each step
    countdownNumEl.classList.remove("pop");
    void countdownNumEl.offsetWidth;
    countdownNumEl.classList.add("pop");

    i += 1;
    const last = i >= steps.length;
    countdownId = setTimeout(last ? finish : step, last ? 400 : 800);
  };

  const finish = () => {
    countdownEl.classList.add("hidden");
    done();
  };

  step();
}

function beginRound() {
  nextCard(); // resetCardPosition() clears `locked`
  clearInterval(timerId);
  timerId = setInterval(tick, 1000);
}

function tick() {
  timeLeft -= 1;
  timerEl.textContent = String(Math.max(timeLeft, 0));
  if (timeLeft <= 10) timerEl.classList.add("low");
  if (timeLeft <= 0) endGame();
}

function resolveCard(isCorrect) {
  if (locked || playScreen.classList.contains("hidden")) return;
  locked = true;

  (isCorrect ? correct : passed).push(current);
  liveCorrectEl.textContent = String(correct.length);
  livePassEl.textContent = String(passed.length);

  // fling the card off-screen, then load the next one
  const dir = isCorrect ? 1 : -1;
  card.style.transition = "transform 0.28s ease, opacity 0.28s ease";
  card.style.transform = `translateX(${dir * 120}%) rotate(${dir * 18}deg)`;
  card.style.opacity = "0";

  window.setTimeout(() => {
    if (!playScreen.classList.contains("hidden")) nextCard();
  }, 260);
}

function endGame() {
  clearInterval(timerId);
  timerId = null;

  finalCorrectEl.textContent = String(correct.length);
  finalPassEl.textContent = String(passed.length);
  renderList(correctListEl, correct);
  renderList(passListEl, passed);

  showScreen(resultsScreen);
}

function renderList(listEl, phrases) {
  listEl.innerHTML = "";
  if (phrases.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "None";
    listEl.appendChild(li);
    return;
  }
  for (const phrase of phrases) {
    const li = document.createElement("li");
    li.textContent = phrase;
    listEl.appendChild(li);
  }
}

// --- Drag / swipe handling (Pointer Events cover both touch and mouse) ---
let dragging = false;
let startX = 0;
let dx = 0;

function updateSwipeLabels(offset) {
  const passLabel = card.querySelector(".swipe-label--pass");
  const correctLabel = card.querySelector(".swipe-label--correct");
  const strength = Math.min(Math.abs(offset) / SWIPE_THRESHOLD, 1);
  correctLabel.style.opacity = offset > 0 ? String(strength) : "0";
  passLabel.style.opacity = offset < 0 ? String(strength) : "0";
}

card.addEventListener("pointerdown", (e) => {
  if (locked) return;
  dragging = true;
  startX = e.clientX;
  dx = 0;
  card.style.transition = "none";
  card.setPointerCapture(e.pointerId);
});

card.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  dx = e.clientX - startX;
  const rot = dx / 20;
  card.style.transform = `translateX(${dx}px) rotate(${rot}deg)`;
  updateSwipeLabels(dx);
});

function endDrag() {
  if (!dragging) return;
  dragging = false;
  card.style.transition = "";
  if (Math.abs(dx) >= SWIPE_THRESHOLD) {
    resolveCard(dx > 0);
  } else {
    resetCardPosition();
  }
}

card.addEventListener("pointerup", endDrag);
card.addEventListener("pointercancel", endDrag);
