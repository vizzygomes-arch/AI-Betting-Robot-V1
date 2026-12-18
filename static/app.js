
const CONFIG = {
  startingBalance: 50,
  currency: "USD",
  mode: "DEMO",
  maxDailyBets: 15,
  maxOpenBets: 2,
  minOdds: 1.50,
  maxStakePercent: 0.01
};

const state = {
  balance: CONFIG.startingBalance,
  bets: [],
  signals: [],
  dailyBets: 0
};

function money(value) {
  return "$" + Number(value).toFixed(2);
}

function getOpenBets() {
  return state.bets.filter(bet => bet.status === "OPEN");
}

function addSignal(event, odds, probability) {
  if (typeof event !== "string" || !event.trim()) {
    return { error: "Invalid event" };
  }

  if (!Number.isFinite(odds) || odds < CONFIG.minOdds) {
    return { error: "Odds below minimum" };
  }

  if (!Number.isFinite(probability) ||
      probability <= 0 || probability >= 1) {
    return { error: "Invalid probability" };
  }

  const edge = probability * odds - 1;

  const signal = {
    id: Date.now(),
    event,
    odds,
    probability,
    edge,
    recommendation: edge > 0.05 ? "VALUE" : "NO VALUE"
  };

  state.signals.unshift(signal);
  renderDashboard();

  return signal;
}

function placeDemoBet(signalId, stake) {
  const signal = state.signals.find(
    item => item.id === signalId
  );

  if (!signal) return { error: "Signal not found" };

  if (signal.recommendation !== "VALUE") {
    return { error: "No value detected" };
  }

  if (!Number.isFinite(stake) || stake <= 0) {
    return { error: "Invalid stake" };
  }

  if (state.dailyBets >= CONFIG.maxDailyBets) {
    return { error: "Daily bet limit reached" };
  }

  if (getOpenBets().length >= CONFIG.maxOpenBets) {
    return { error: "Open bet limit reached" };
  }

  const maxStake = state.balance *
    CONFIG.maxStakePercent;

  if (stake > maxStake || stake > state.balance) {
    return { error: "Stake exceeds risk limit" };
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

  state.balance -= stake;
  state.bets.unshift(bet);
  state.dailyBets++;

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

  renderDashboard();

  return bet;
}

function renderDashboard() {
  const balance = document.getElementById("balance");
  const openBets = document.getElementById("open-bets");
  const dailyBets = document.getElementById("daily-bets");
  const history = document.getElementById("history");

  if (balance) balance.textContent = money(state.balance);

  if (openBets) {
    openBets.textContent = getOpenBets().length;
  }

  if (dailyBets) {
    dailyBets.textContent = state.dailyBets;
  }

  if (history) {
    history.innerHTML = state.bets.map(bet => `
      <div class="stat">
        <strong>${escapeHTML(bet.event)}</strong>
        <p>${bet.status} | ${money(bet.stake)}</p>
      </div>
    `).join("");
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
  renderDashboard
};

renderDashboard();

console.log("AI Betting Robot V1 DEMO initialized");
