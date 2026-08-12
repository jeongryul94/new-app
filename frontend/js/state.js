/** @type {{ finance: object|null, expenses: array, reminders: array, lastSimulation: object|null, accessToken: string|null }} */
export const appState = {
  finance: null,
  expenses: [],
  reminders: [],
  lastSimulation: null,
  accessToken: null,
};

export function setAccessToken(token) {
  appState.accessToken = token;
}

export function resetAppState() {
  appState.finance = null;
  appState.expenses = [];
  appState.reminders = [];
  appState.lastSimulation = null;
}
