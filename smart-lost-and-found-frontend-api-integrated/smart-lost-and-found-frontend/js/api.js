/* SmartFind API client — wired to Veronicah's documented Flask routes. */
const API_BASE_URL = "http://127.0.0.1:5000";
const AUTH_TOKEN_KEY = "smartfind_auth_token";
const USER_KEY = "smartfind_user";

function readJSON(key, fallback = null) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function saveSession(token, user) {
  if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}
function clearSession() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}
function unwrap(payload) {
  if (payload && typeof payload === "object" && "data" in payload) return payload.data;
  return payload;
}
function asArray(payload, preferredKeys = []) {
  const value = unwrap(payload);
  if (Array.isArray(value)) return value;
  for (const key of preferredKeys) if (Array.isArray(value?.[key])) return value[key];
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
}
function normalizeItem(raw, type) {
  const item = raw || {};
  return {
    ...item,
    id: item.id ?? item.item_id,
    type: item.type || type,
    name: item.name || item.title || "Untitled item",
    description: item.description || "",
    category: item.category || "Other",
    location: item.location || item.location_lost || item.location_found || "Not specified",
    date: item.date || item.date_lost || item.date_found || (item.created_at ? String(item.created_at).slice(0, 10) : "—"),
    status: item.status || (type === "lost" ? "Lost" : "Found"),
    reporter: item.reporter || item.user_name || "A campus user"
  };
}
function normalizeClaim(raw) {
  const c = raw || {};
  return {
    ...c,
    id: c.id ?? c.claim_id,
    itemName: c.itemName || c.item_title || c.found_item?.title || `Found item #${c.found_item_id ?? ""}`,
    claimant: c.claimant || c.user_name || c.name || "Student",
    email: c.email || c.user_email || "",
    explanation: c.explanation || c.proof_description || "",
    status: String(c.status || c.decision || "Pending").replace(/^approved$/i, "Approved").replace(/^rejected$/i, "Rejected").replace(/^pending$/i, "Pending")
  };
}

const HttpAPI = {
  async request(path, options = {}) {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    const headers = { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) };
    let response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
    } catch (error) {
      throw new Error(`Cannot reach the backend at ${API_BASE_URL}. Make sure Veronicah's Flask server is running and CORS allows this frontend origin.`);
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || body.error || body.msg || `Request failed (${response.status}).`);
    return body;
  },
  async register(data) {
    return this.request("/api/auth/register", { method: "POST", body: JSON.stringify(data) });
  },
  async login(credentials) {
    const payload = await this.request("/api/auth/login", { method: "POST", body: JSON.stringify(credentials) });
    const result = unwrap(payload) || {};
    const token = result.token || result.access_token || payload.token || payload.access_token;
    if (!token) throw new Error("Login response did not contain a token. Ask the backend developer to confirm the login response format.");
    const rawUser = result.user || result.account || payload.user || {};
    const user = {
      id: rawUser.id ?? rawUser.user_id,
      name: rawUser.name || rawUser.full_name || credentials.email.split("@")[0],
      email: rawUser.email || credentials.email,
      role: rawUser.role || (rawUser.is_admin ? "admin" : "student")
    };
    saveSession(token, user);
    return user;
  },
  async logout() { clearSession(); return true; },
  async currentUser() {
    if (!localStorage.getItem(AUTH_TOKEN_KEY)) return null;
    return readJSON(USER_KEY, null);
  },
  async getLostItems(params = {}) {
    const query = new URLSearchParams();
    if (params.query) query.set("search", params.query);
    if (params.category && params.category !== "all") query.set("category", params.category);
    const suffix = query.toString() ? `?${query}` : "";
    return asArray(await this.request(`/api/lost-items${suffix}`), ["lost_items", "items"]).map(x => normalizeItem(x, "lost"));
  },
  async getFoundItems(params = {}) {
    const query = new URLSearchParams();
    if (params.query) query.set("search", params.query);
    if (params.category && params.category !== "all") query.set("category", params.category);
    const suffix = query.toString() ? `?${query}` : "";
    return asArray(await this.request(`/api/found-items${suffix}`), ["found_items", "items"]).map(x => normalizeItem(x, "found"));
  },
  async getItems(params = {}) {
    const [lost, found] = await Promise.all([
      params.type === "found" ? Promise.resolve([]) : this.getLostItems(params),
      params.type === "lost" ? Promise.resolve([]) : this.getFoundItems(params)
    ]);
    let items = [...lost, ...found];
    if (params.query) {
      const q = params.query.toLowerCase();
      items = items.filter(i => [i.name, i.description, i.location, i.category].join(" ").toLowerCase().includes(q));
    }
    return items;
  },
  async getItem(id) {
    const items = await this.getItems({});
    const found = items.find(item => String(item.id) === String(id));
    if (!found) throw new Error("Item report not found. It may have been removed or the API did not return its ID.");
    return found;
  },
  async createItem(data) {
    const isLost = data.type === "lost";
    const payload = {
      title: data.name,
      description: data.description,
      category: data.category,
      [isLost ? "location_lost" : "location_found"]: data.location
    };
    const response = await this.request(isLost ? "/api/lost-items" : "/api/found-items", { method: "POST", body: JSON.stringify(payload) });
    return normalizeItem(unwrap(response)?.item || unwrap(response), data.type);
  },
  async getMyItems() {
    const user = await this.currentUser();
    const items = await this.getItems({});
    return items.filter(i => String(i.user_id ?? i.userId ?? i.reporter_email ?? "") === String(user?.id ?? user?.email ?? ""));
  },
  async getMyClaims() { return []; /* No personal-claims GET route was included in the API contract. */ },
  async createClaim(itemId, explanation) {
    return this.request("/api/claims", { method: "POST", body: JSON.stringify({ found_item_id: Number(itemId), proof_description: explanation }) });
  },
  async adminItems() { return this.getItems({}); },
  async adminClaims() {
    return asArray(await this.request("/api/admin/claims"), ["claims"]).map(normalizeClaim);
  },
  async decideClaim(id, decision) {
    const normalizedDecision = String(decision).toLowerCase().startsWith("approve") ? "approve" : "reject";
    return this.request(`/api/admin/claims/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ decision: normalizedDecision }) });
  },
  async updateItemStatus() {
    throw new Error("The supplied backend API does not include an item-status update endpoint.");
  },
  async stats() {
    const items = await this.getItems({});
    return { total: items.length, found: items.filter(i => i.type === "found").length, returned: items.filter(i => /returned|approved/i.test(i.status)).length };
  }
};
const API = HttpAPI;
