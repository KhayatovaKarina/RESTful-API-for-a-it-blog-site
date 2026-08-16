"use client";

import { useState } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Endpoint {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  description: string;
  auth: boolean;
  category: string;
  body?: string;
  queryParams?: string;
  response?: string;
}

const METHOD_COLORS: Record<string, string> = {
  GET: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
  POST: "bg-blue-500/20 text-blue-300 border border-blue-500/30",
  PATCH: "bg-amber-500/20 text-amber-300 border border-amber-500/30",
  DELETE: "bg-red-500/20 text-red-300 border border-red-500/30",
};

const ENDPOINTS: Endpoint[] = [
  // Auth
  {
    method: "POST", path: "/api/auth/register", category: "Auth",
    description: "Register a new user account and receive JWT tokens",
    auth: false,
    body: `{\n  "username": "johndoe",\n  "email": "john@example.com",\n  "password": "Secret123",\n  "bio": "Hello world"\n}`,
    response: `{\n  "success": true,\n  "data": {\n    "user": { "id": 1, "username": "johndoe", ... },\n    "access_token": "eyJ...",\n    "refresh_token": "eyJ...",\n    "token_type": "Bearer"\n  }\n}`,
  },
  {
    method: "POST", path: "/api/auth/login", category: "Auth",
    description: "Authenticate and receive access + refresh tokens",
    auth: false,
    body: `{\n  "email": "john@example.com",\n  "password": "Secret123"\n}`,
    response: `{\n  "success": true,\n  "data": {\n    "access_token": "eyJ...",\n    "refresh_token": "eyJ...",\n    "token_type": "Bearer"\n  }\n}`,
  },
  {
    method: "POST", path: "/api/auth/refresh", category: "Auth",
    description: "Rotate refresh token and get a new access token",
    auth: false,
    body: `{\n  "refresh_token": "eyJ..."\n}`,
  },
  {
    method: "POST", path: "/api/auth/logout", category: "Auth",
    description: "Revoke refresh token and invalidate session",
    auth: true,
    body: `{\n  "refresh_token": "eyJ..."\n}`,
  },
  // Posts
  {
    method: "GET", path: "/api/posts", category: "Posts",
    description: "List published posts with pagination, search, filters and sorting",
    auth: false,
    queryParams: "page=1&limit=10&search=hello&category=tech&tag=js&author=john&sort=newest",
    response: `{\n  "success": true,\n  "data": {\n    "items": [...],\n    "pagination": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 }\n  }\n}`,
  },
  {
    method: "POST", path: "/api/posts", category: "Posts",
    description: "Create a new blog post (requires auth)",
    auth: true,
    body: `{\n  "title": "My First Post",\n  "content": "Post content here...",\n  "excerpt": "Short summary",\n  "published": true,\n  "category_id": 1,\n  "tags": ["javascript", "nextjs"]\n}`,
  },
  {
    method: "GET", path: "/api/posts/:id", category: "Posts",
    description: "Get a single post by ID (increments view count)",
    auth: false,
  },
  {
    method: "PATCH", path: "/api/posts/:id", category: "Posts",
    description: "Update a post (author only)",
    auth: true,
    body: `{\n  "title": "Updated Title",\n  "published": true,\n  "tags": ["updated", "tags"]\n}`,
  },
  {
    method: "DELETE", path: "/api/posts/:id", category: "Posts",
    description: "Delete a post (author only)",
    auth: true,
  },
  // Comments
  {
    method: "GET", path: "/api/posts/:id/comments", category: "Comments",
    description: "Get all comments for a post (threaded)",
    auth: false,
  },
  {
    method: "POST", path: "/api/posts/:id/comments", category: "Comments",
    description: "Add a comment to a post (supports replies via parent_id)",
    auth: true,
    body: `{\n  "content": "Great post!",\n  "parent_id": null\n}`,
  },
  {
    method: "PATCH", path: "/api/comments/:id", category: "Comments",
    description: "Edit a comment (author only)",
    auth: true,
    body: `{\n  "content": "Updated comment"\n}`,
  },
  {
    method: "DELETE", path: "/api/comments/:id", category: "Comments",
    description: "Delete a comment (author only)",
    auth: true,
  },
  // Categories
  {
    method: "GET", path: "/api/categories", category: "Categories",
    description: "List all post categories",
    auth: false,
  },
  {
    method: "POST", path: "/api/categories", category: "Categories",
    description: "Create a new category (requires auth)",
    auth: true,
    body: `{\n  "name": "Technology",\n  "description": "Tech articles"\n}`,
  },
  {
    method: "GET", path: "/api/categories/:id", category: "Categories",
    description: "Get a category by ID",
    auth: false,
  },
  {
    method: "PATCH", path: "/api/categories/:id", category: "Categories",
    description: "Update a category (requires auth)",
    auth: true,
    body: `{\n  "name": "New Name"\n}`,
  },
  {
    method: "DELETE", path: "/api/categories/:id", category: "Categories",
    description: "Delete a category (requires auth)",
    auth: true,
  },
  // Tags
  {
    method: "GET", path: "/api/tags", category: "Tags",
    description: "List all tags with post counts",
    auth: false,
  },
  // Profile
  {
    method: "GET", path: "/api/profile", category: "Profile",
    description: "Get the authenticated user's profile",
    auth: true,
  },
  {
    method: "PATCH", path: "/api/profile", category: "Profile",
    description: "Update profile (username, bio, or change password)",
    auth: true,
    body: `{\n  "bio": "New bio text",\n  "currentPassword": "OldPass1",\n  "newPassword": "NewPass1"\n}`,
  },
  // Users
  {
    method: "GET", path: "/api/users/:username", category: "Users",
    description: "Get public profile + recent posts for any user",
    auth: false,
  },
  // Health
  {
    method: "GET", path: "/api/health", category: "Health",
    description: "Service health check — includes DB connectivity status",
    auth: false,
    response: `{\n  "status": "ok",\n  "timestamp": "2025-01-01T00:00:00.000Z",\n  "database": "connected",\n  "version": "1.0.0"\n}`,
  },
];

const CATEGORIES = ["All", ...Array.from(new Set(ENDPOINTS.map((e) => e.category)))];

// ─── Try It Out Component ─────────────────────────────────────────────────────
function TryItOut({ endpoint }: { endpoint: Endpoint }) {
  const [token, setToken] = useState("");
  const [body, setBody] = useState(endpoint.body ?? "");
  const [pathParam, setPathParam] = useState("1");
  const [response, setResponse] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<number | null>(null);

  const hasPathParam = endpoint.path.includes(":id") || endpoint.path.includes(":username");

  async function handleSend() {
    setLoading(true);
    setResponse("");
    setStatus(null);
    try {
      let url = endpoint.path.replace(":id", pathParam).replace(":username", pathParam);
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const opts: RequestInit = { method: endpoint.method, headers };
      if (endpoint.body && body.trim()) {
        opts.body = body;
      }

      const res = await fetch(url, opts);
      setStatus(res.status);
      const text = await res.text();
      try {
        setResponse(JSON.stringify(JSON.parse(text), null, 2));
      } catch {
        setResponse(text);
      }
    } catch (e) {
      setResponse(String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
      {hasPathParam && (
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            {endpoint.path.includes(":username") ? "Username" : "ID"}
          </label>
          <input
            value={pathParam}
            onChange={(e) => setPathParam(e.target.value)}
            className="w-full bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:ring-1 focus:ring-violet-500"
            placeholder={endpoint.path.includes(":username") ? "johndoe" : "1"}
          />
        </div>
      )}

      {endpoint.auth && (
        <div>
          <label className="block text-xs text-slate-400 mb-1">Bearer Token</label>
          <input
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="w-full bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:ring-1 focus:ring-violet-500"
            placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
          />
        </div>
      )}

      {endpoint.body && (
        <div>
          <label className="block text-xs text-slate-400 mb-1">Request Body (JSON)</label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={6}
            className="w-full bg-slate-800 border border-white/10 rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:ring-1 focus:ring-violet-500 resize-none"
          />
        </div>
      )}

      <button
        onClick={handleSend}
        disabled={loading}
        className="px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:bg-violet-800 text-white text-sm font-medium rounded-lg transition-colors"
      >
        {loading ? "Sending…" : "Send Request"}
      </button>

      {(response || status !== null) && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs text-slate-400">Response</span>
            {status !== null && (
              <span
                className={`text-xs font-mono px-2 py-0.5 rounded-full ${
                  status < 300
                    ? "bg-emerald-500/20 text-emerald-300"
                    : status < 400
                    ? "bg-blue-500/20 text-blue-300"
                    : "bg-red-500/20 text-red-300"
                }`}
              >
                {status}
              </span>
            )}
          </div>
          <pre className="bg-slate-950 border border-white/10 rounded-lg p-3 text-xs text-slate-300 overflow-auto max-h-64 font-mono">
            {response}
          </pre>
        </div>
      )}
    </div>
  );
}

// ─── Endpoint Card ────────────────────────────────────────────────────────────
function EndpointCard({ endpoint }: { endpoint: Endpoint }) {
  const [open, setOpen] = useState(false);
  const [tryOpen, setTryOpen] = useState(false);

  return (
    <div className="bg-slate-800/50 border border-white/10 rounded-xl overflow-hidden hover:border-violet-500/30 transition-colors">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-white/5 transition-colors"
      >
        <span
          className={`shrink-0 text-xs font-bold font-mono px-2 py-1 rounded-md ${METHOD_COLORS[endpoint.method]}`}
        >
          {endpoint.method}
        </span>
        <span className="font-mono text-sm text-white flex-1 truncate">{endpoint.path}</span>
        {endpoint.auth && (
          <span className="shrink-0 text-xs text-amber-400 flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                clipRule="evenodd"
              />
            </svg>
            Auth
          </span>
        )}
        <svg
          className={`shrink-0 w-4 h-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-4">
          <p className="text-slate-400 text-sm">{endpoint.description}</p>

          {endpoint.queryParams && (
            <div>
              <p className="text-xs font-medium text-slate-400 mb-1.5">Query Parameters</p>
              <code className="block bg-slate-900 rounded-lg p-3 text-xs text-violet-300 font-mono break-all">
                ?{endpoint.queryParams}
              </code>
            </div>
          )}

          {endpoint.body && (
            <div>
              <p className="text-xs font-medium text-slate-400 mb-1.5">Request Body</p>
              <pre className="bg-slate-900 rounded-lg p-3 text-xs text-green-300 font-mono overflow-auto">
                {endpoint.body}
              </pre>
            </div>
          )}

          {endpoint.response && (
            <div>
              <p className="text-xs font-medium text-slate-400 mb-1.5">Example Response</p>
              <pre className="bg-slate-900 rounded-lg p-3 text-xs text-sky-300 font-mono overflow-auto">
                {endpoint.response}
              </pre>
            </div>
          )}

          <button
            onClick={() => setTryOpen(!tryOpen)}
            className="text-xs px-3 py-1.5 border border-violet-500/40 text-violet-400 hover:bg-violet-500/10 rounded-lg transition-colors"
          >
            {tryOpen ? "Hide" : "▶ Try it out"}
          </button>

          {tryOpen && <TryItOut endpoint={endpoint} />}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function Home() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");

  const filtered = ENDPOINTS.filter((e) => {
    const matchCat = activeCategory === "All" || e.category === activeCategory;
    const matchSearch =
      !searchTerm ||
      e.path.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.description.toLowerCase().includes(searchTerm.toLowerCase());
    return matchCat && matchSearch;
  });

  const grouped = filtered.reduce<Record<string, Endpoint[]>>((acc, e) => {
    if (!acc[e.category]) acc[e.category] = [];
    acc[e.category].push(e);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      {/* Hero */}
      <div
        className="relative overflow-hidden border-b border-white/10"
        style={{
          background: "linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)",
        }}
      >
        <div className="absolute inset-0 opacity-20"
          style={{ backgroundImage: "url('/blog-api-hero.png')", backgroundSize: "cover", backgroundPosition: "center" }}
        />
        <div className="relative max-w-6xl mx-auto px-6 py-16">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-violet-600 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
              </svg>
            </div>
            <span className="text-xs font-semibold tracking-widest uppercase text-violet-300">
              RESTful API
            </span>
          </div>

          <h1 className="text-4xl md:text-5xl font-bold mb-4">
            Blog API{" "}
            <span className="bg-gradient-to-r from-violet-400 to-pink-400 bg-clip-text text-transparent">
              Documentation
            </span>
          </h1>
          <p className="text-slate-300 text-lg max-w-2xl mb-8">
            Full-featured REST API with JWT authentication, CRUD operations, pagination, tagging,
            comments and more. Built with Next.js App Router &amp; PostgreSQL.
          </p>

          <div className="flex flex-wrap gap-3">
            {[
              { label: "JWT Auth", icon: "🔐" },
              { label: "Pagination", icon: "📄" },
              { label: "Validation", icon: "✅" },
              { label: "PostgreSQL", icon: "🐘" },
              { label: "Drizzle ORM", icon: "💧" },
              { label: "Token Rotation", icon: "🔄" },
            ].map((badge) => (
              <span
                key={badge.label}
                className="flex items-center gap-1.5 bg-white/10 text-sm px-3 py-1.5 rounded-full border border-white/20"
              >
                {badge.icon} {badge.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="border-b border-white/10 bg-slate-800/30">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap gap-6 text-sm">
          {[
            { label: "Total Endpoints", value: ENDPOINTS.length },
            { label: "Auth Required", value: ENDPOINTS.filter((e) => e.auth).length },
            { label: "Public Endpoints", value: ENDPOINTS.filter((e) => !e.auth).length },
            { label: "Resource Groups", value: new Set(ENDPOINTS.map((e) => e.category)).size },
          ].map((stat) => (
            <div key={stat.label} className="flex items-center gap-2">
              <span className="text-2xl font-bold text-violet-400">{stat.value}</span>
              <span className="text-slate-400">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Auth Guide */}
        <div className="mb-8 bg-amber-500/10 border border-amber-500/20 rounded-xl p-5">
          <h2 className="font-semibold text-amber-300 flex items-center gap-2 mb-3">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd"
                d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                clipRule="evenodd" />
            </svg>
            Authentication Guide
          </h2>
          <div className="grid md:grid-cols-3 gap-4 text-sm">
            <div className="bg-slate-900/50 rounded-lg p-3">
              <p className="text-amber-200 font-medium mb-1">1. Register / Login</p>
              <p className="text-slate-400">Call <code className="text-violet-300">/api/auth/register</code> or <code className="text-violet-300">/api/auth/login</code> to get your tokens</p>
            </div>
            <div className="bg-slate-900/50 rounded-lg p-3">
              <p className="text-amber-200 font-medium mb-1">2. Use Access Token</p>
              <p className="text-slate-400">Include in header: <code className="text-green-300">Authorization: Bearer &lt;token&gt;</code></p>
            </div>
            <div className="bg-slate-900/50 rounded-lg p-3">
              <p className="text-amber-200 font-medium mb-1">3. Refresh Tokens</p>
              <p className="text-slate-400">Access tokens expire in <strong className="text-white">15 min</strong>. Use <code className="text-violet-300">/api/auth/refresh</code> to rotate</p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search endpoints…"
              className="w-full bg-slate-800 border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-2 text-sm rounded-xl border transition-colors ${
                  activeCategory === cat
                    ? "bg-violet-600 border-violet-500 text-white"
                    : "bg-slate-800 border-white/10 text-slate-400 hover:text-white hover:border-white/20"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Endpoint Groups */}
        {Object.entries(grouped).map(([group, eps]) => (
          <div key={group} className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-lg font-bold">{group}</h2>
              <span className="text-xs bg-slate-700 text-slate-400 px-2 py-0.5 rounded-full">
                {eps.length} endpoint{eps.length !== 1 ? "s" : ""}
              </span>
            </div>
            <div className="space-y-3">
              {eps.map((ep) => (
                <EndpointCard key={ep.method + ep.path} endpoint={ep} />
              ))}
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="text-center py-16 text-slate-500">
            <svg className="w-12 h-12 mx-auto mb-3 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p>No endpoints match your search</p>
          </div>
        )}

        {/* Error Reference */}
        <div className="mt-12 mb-8">
          <h2 className="text-lg font-bold mb-4">Error Response Reference</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { code: 400, label: "Bad Request", desc: "Validation failed or malformed input" },
              { code: 401, label: "Unauthorized", desc: "Missing, invalid or expired token" },
              { code: 403, label: "Forbidden", desc: "Access denied to this resource" },
              { code: 404, label: "Not Found", desc: "Resource does not exist" },
              { code: 409, label: "Conflict", desc: "Duplicate email, username, etc." },
              { code: 500, label: "Server Error", desc: "Unexpected internal error" },
            ].map((err) => (
              <div key={err.code} className="bg-slate-800/50 border border-white/10 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-red-400 font-bold">{err.code}</span>
                  <span className="text-sm font-medium">{err.label}</span>
                </div>
                <p className="text-xs text-slate-400">{err.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 bg-slate-800/50 border border-white/10 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-400 mb-2">All errors follow this structure:</p>
            <pre className="text-xs font-mono text-red-300">
{`{
  "success": false,
  "error": "Human-readable error message",
  "details": { /* Optional validation details */ }
}`}
            </pre>
          </div>
        </div>

        {/* Pagination Reference */}
        <div className="mb-8">
          <h2 className="text-lg font-bold mb-4">Pagination Response Structure</h2>
          <div className="bg-slate-800/50 border border-white/10 rounded-xl p-4">
            <pre className="text-xs font-mono text-sky-300">
{`{
  "success": true,
  "data": {
    "items": [ ...resources... ],
    "pagination": {
      "page": 1,        // Current page
      "limit": 10,      // Items per page
      "total": 42,      // Total matching items
      "totalPages": 5,  // Total pages
      "hasNext": true,  // Has next page
      "hasPrev": false  // Has previous page
    }
  }
}`}
            </pre>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-white/10 py-8 text-center text-slate-500 text-sm">
        <p>Blog REST API • Next.js App Router • PostgreSQL • Drizzle ORM • JWT Auth</p>
      </footer>
    </div>
  );
}
