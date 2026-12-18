
const CONFIG = {
  startingBalance: 50,
  currency: "USD",
  mode: "DEMO",
  maxDailyBets: 15,
  maxOpenBets: 2,
  minOdds: 1.50,
  maxStakePercent: 0.01,
  maxDailyLoss: 1.50
};

const STORAGE_KEY = "ai-betting-robot-v11";

function todayKey() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0")
  ].join("-");
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved) {
      const data = JSON.parse(saved);

      if (
        Number.isFinite(data.balance) &&
        data.balance >= 0 &&
        Array.isArray(data.bets) &&
        Array.isArray(data.signals)
      ) {
        return {
          balance: data.balance,
          bets: data.bets,
          signals: data.signals,
          dailyBets: data.dailyDate === todayKey()
            ? Math.max(0, Number(data.dailyBets) || 0)
            : 0,
          dailyDate: todayKey()
        };
      }
    }
  } catch (error) {
    console.error("Storage loading error:", error);
  }

  return {
    balance: CONFIG.startingBalance,
    bets: [],
    signals: [],
    dailyBets: 0,
    dailyDate: todayKey()
  };
}

const state = loadState();

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state)
    );
    return true;
  } catch (error) {
    console.error("Storage saving error:", error);
    return false;
  }
}

function syncDailyCounter() {
  if (state.dailyDate !== todayKey()) {
    state.dailyDate = todayKey();
    state.dailyBets = 0;
    saveState();
  }
}

function money(value) {
  return "$" + Number(value).toFixed(2);
}

function getOpenBets() {
  return state.bets.filter(
    bet => bet.status === "OPEN"
  );
}

function getDailyBets() {
  return state.bets.filter(
    bet => bet.createdAt &&
      bet.createdAt.slice(0, 10) === todayKey()
  );
}

function getDailyLoss() {
  const bets = getDailyBets();

  const losses = bets
    .filter(bet => bet.status === "LOST")
    .reduce((sum, bet) => sum + bet.stake, 0);

  const profits = bets
    .filter(bet => bet.status === "WON")
    .reduce(
      (sum, bet) =>
        sum + (bet.potentialReturn - bet.stake),
      0
    );

  const openExposure = bets
    .filter(bet => bet.status === "OPEN")
    .reduce((sum, bet) => sum + bet.stake, 0);

  return Math.max(0, losses - profits + openExposure);
}

function addSignal(event, odds, probability) {
  if (
    typeof event !== "string" ||
    !event.trim()
  ) {
    return { error: "Invalid event" };
  }

  if (
    !Number.isFinite(odds) ||
    odds < CONFIG.minOdds
  ) {
    return { error: "Odds below minimum" };
  }

  if (
    !Number.isFinite(probability) ||
    probability <= 0 ||
    probability >= 1
  ) {
    return { error: "Invalid probability" };
  }

  const edge = probability * odds - 1;

  const signal = {
    id: Date.now(),
    event: event.trim(),
    odds,
    probability,
    edge,
    recommendation:
      edge > 0.05 ? "VALUE" : "NO VALUE"
  };

  state.signals.unshift(signal);
  saveState();
  renderDashboard();

  return signal;
}

function placeDemoBet(signalId, stake) {
  syncDailyCounter();

  const signal = state.signals.find(
    item => item.id === signalId
  );

  if (!signal) {
    return { error: "Signal not found" };
  }

  if (signal.recommendation !== "VALUE") {
    return { error: "No value detected" };
  }

  if (
    !Number.isFinite(stake) ||
    stake <= 0
  ) {
    return { error: "Invalid stake" };
  }

  if (state.dailyBets >= CONFIG.maxDailyBets) {
    return { error: "Daily bet limit reached" };
  }

  if (getOpenBets().length >= CONFIG.maxOpenBets) {
    return { error: "Open bet limit reached" };
  }

  const maxStake =
    state.balance * CONFIG.maxStakePercent;

  if (
    stake > maxStake + 0.000001 ||
    stake > state.balance
  ) {
    return { error: "Stake exceeds risk limit" };
  }

  if (
    getDailyLoss() + stake >
    CONFIG.maxDailyLoss + 0.000001
  ) {
    return { error: "Daily loss protection activated" };
  }

  const bet = {
    id: Date.now(),
    event: signal.event,
    odds: signal.odds,
    stake,
    potentialReturn: stake * signal.odds,
    status: "OPEN",
    createdAt: new Date().toISOString()
  };

  state.balance = Number(
    (state.balance - stake).toFixed(2)
  );

  state.bets.unshift(bet);
  state.dailyBets++;

  saveState();
  renderDashboard();

  return bet;
}

function settleDemoBet(betId, result) {
  const bet = state.bets.find(
    item => item.id === betId
  );

  if (!bet || bet.status !== "OPEN") {
    return { error: "Bet unavailable" };
  }

  if (!["WON", "LOST", "VOID"].includes(result)) {
    return { error: "Invalid result" };
  }

  if (result === "WON") {
    state.balance += bet.potentialReturn;
  }

  if (result === "VOID") {
    state.balance += bet.stake;
  }

  bet.status = result;
  bet.settledAt = new Date().toISOString();

  state.balance = Number(
    state.balance.toFixed(2)
  );

  saveState();
  renderDashboard();

  return bet;
}

function renderDashboard() {
  syncDailyCounter();

  const balance = document.getElementById("balance");
  const openBets = document.getElementById("open-bets");
  const dailyBets = document.getElementById("daily-bets");
  const history = document.getElementById("history");
  const signals = document.getElementById("signals");
  const dailyLoss = document.getElementById("daily-loss");

  if (balance) {
    balance.textContent = money(state.balance);
  }

  if (openBets) {
    openBets.textContent = getOpenBets().length;
  }

  if (dailyBets) {
    dailyBets.textContent = state.dailyBets;
  }

  if (dailyLoss) {
    dailyLoss.textContent = money(getDailyLoss());
  }

  if (history) {
    history.innerHTML = state.bets.map(bet => `
      <div class="stat">
        <strong>${escapeHTML(bet.event)}</strong>
        <p>${escapeHTML(bet.status)} | ${money(bet.stake)}</p>
      </div>
    `).join("") || "No bets recorded.";
  }

  if (signals) {
    signals.innerHTML = state.signals.map(signal => `
      <div class="stat">
        <strong>${escapeHTML(signal.event)}</strong>
        <p>
          Odds: ${Number(signal.odds).toFixed(2)}
          | ${escapeHTML(signal.recommendation)}
        </p>
      </div>
    `).join("") || "No signals available.";
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

window.BettingRobot = {
  config: CONFIG,
  state,
  addSignal,
  placeDemoBet,
  settleDemoBet,
  renderDashboard,
  getDailyLoss,
  saveState
};

renderDashboard();

console.log(
  "AI Betting Robot V1.1 DEMO initialized"
);

