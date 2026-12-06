import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(projectRoot, ".env");
const seedContentPath = path.join(projectRoot, "content.json");
const runtimeContentPath = process.env.VERCEL
    ? path.join(os.tmpdir(), "healthcare-plus-content.json")
    : seedContentPath;

if (fs.existsSync(envPath)) {
    const envFile = fs.readFileSync(envPath, "utf8");
    for (const line of envFile.split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
        if (!match || process.env[match[1]]) continue;
        process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, "$2");
    }
}

const port = Number(process.env.PORT || 3000);
const aiProvider = (
    process.env.AI_PROVIDER ||
    (process.env.GROQ_API_KEY ? "groq" : process.env.OPENAI_API_KEY ? "openai" : "gemini")
).toLowerCase();
const model =
    process.env.AI_MODEL ||
    (aiProvider === "groq"
        ? "openai/gpt-oss-20b"
        : aiProvider === "openai"
        ? "gpt-4o-mini"
        : "gemini-3-flash-preview");

const sessionKeyMaterial =
    process.env.SESSION_SECRET ||
    process.env.ADMIN_PASSWORD ||
    process.env.GEMINI_API_KEY ||
    crypto.randomBytes(32).toString("hex");
const SESSION_SECRET = crypto.createHash("sha256").update(sessionKeyMaterial).digest();

const languageNames = { en: "English", mr: "Marathi", hi: "Hindi" };
const requestCounts = new Map();
const revokedTokens = new Set();

const DEFAULT_CAMPS = [
    {
        id: "check-up",
        title: "Free Health Check-up Camp",
        category: "general",
        icon: "🏥",
        description: "Basic health screening and consultation with qualified healthcare professionals.",
        date: "20 November 2026",
        location: "Community Health Centre",
    },
    {
        id: "women-health",
        title: "Women Health Camp",
        category: "women",
        icon: "🩺",
        description: "Health awareness, basic screening and guidance focused on women's health.",
        date: "25 November 2026",
        location: "Rural Community Centre",
    },
    {
        id: "child-nutrition",
        title: "Child Health & Nutrition Camp",
        category: "child",
        icon: "👨‍👩‍👧",
        description: "Awareness about child nutrition, healthy development and basic health.",
        date: "10 December 2026",
        location: "Local Community Area",
    },
];

const mimeTypes = {
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".ico": "image/x-icon",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
};

function sendJson(response, status, data) {
    response.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
    });
    response.end(JSON.stringify(data));
}

function isRateLimited(request) {
    const now = Date.now();
    const address = request.headers["x-forwarded-for"] || request.socket?.remoteAddress || "local";
    const window = requestCounts.get(address);
    if (!window || now - window.startedAt >= 60_000) {
        requestCounts.set(address, { startedAt: now, count: 1 });
        return false;
    }
    window.count += 1;
    return window.count > 60;
}

function verifyCsrf(request) {
    const xrw = request.headers["x-requested-with"];
    if (xrw === "XMLHttpRequest") return true;
    const origin = request.headers.origin;
    if (!origin) return false;
    try {
        const originHost = new URL(origin).host;
        const expectedHost = request.headers["x-forwarded-host"] || request.headers.host || "";
        return Boolean(expectedHost) && originHost === expectedHost;
    } catch {
        return false;
    }
}

function formatCookie(name, value, maxAgeSeconds) {
    return `${name}=${encodeURIComponent(value)}; HttpOnly; Secure; Path=/; Max-Age=${maxAgeSeconds}; SameSite=None; Partitioned`;
}

function createSignedToken(payload) {
    const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    const sig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
    return `${encoded}.${sig}`;
}

function verifySignedToken(token) {
    if (!token || typeof token !== "string" || revokedTokens.has(token) || !token.includes(".")) {
        return null;
    }
    const [encoded, sig] = token.split(".");
    if (!encoded || !sig) return null;
    const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return null;
    }
    try {
        const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
        if (!payload || typeof payload.exp !== "number" || payload.exp < Date.now()) {
            return null;
        }
        return payload;
    } catch {
        return null;
    }
}

async function readJson(request, maxBytes = 64_000) {
    if (request.body && typeof request.body === "object") {
        return request.body;
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
        size += chunk.length;
        if (size > maxBytes) throw new Error("request_too_large");
        chunks.push(chunk);
    }
    try {
        return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
        throw new Error("invalid_json");
    }
}

function readCookie(request, name) {
    const cookieHeader = request.headers.cookie || "";
    const pair = cookieHeader
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${name}=`));
    return pair ? decodeURIComponent(pair.slice(name.length + 1)) : "";
}

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString("hex");
    const derived = crypto.scryptSync(password, salt, 64).toString("hex");
    return `${salt}:${derived}`;
}

function verifyPasswordHash(password, storedHash) {
    if (!storedHash || typeof storedHash !== "string" || !storedHash.includes(":")) return false;
    const [salt, keyHex] = storedHash.split(":");
    if (!salt || !keyHex) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, "hex");
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
}

function constantTimeMatch(candidate, expected) {
    const candidateHash = crypto.createHash("sha256").update(candidate).digest();
    const expectedHash = crypto.createHash("sha256").update(expected).digest();
    return crypto.timingSafeEqual(candidateHash, expectedHash);
}

async function readStore() {
    let parsed = {};
    try {
        if (fs.existsSync(runtimeContentPath)) {
            parsed = JSON.parse(await fs.promises.readFile(runtimeContentPath, "utf8"));
        } else if (fs.existsSync(seedContentPath)) {
            parsed = JSON.parse(await fs.promises.readFile(seedContentPath, "utf8"));
        }
    } catch {
        parsed = {};
    }
    if (!parsed || typeof parsed !== "object") parsed = {};
    if (!parsed.learning || typeof parsed.learning !== "object") parsed.learning = {};
    if (!parsed.hygiene || typeof parsed.hygiene !== "object") parsed.hygiene = {};
    if (!Array.isArray(parsed.users)) parsed.users = [];
    if (!Array.isArray(parsed.camps) || parsed.camps.length === 0) {
        parsed.camps = structuredClone(DEFAULT_CAMPS);
    }
    if (!Array.isArray(parsed.registrations)) parsed.registrations = [];
    if (!parsed.progress || typeof parsed.progress !== "object") parsed.progress = {};
    if (typeof parsed.adminPasswordHash !== "string") parsed.adminPasswordHash = "";
    return parsed;
}

async function writeStore(store) {
    const payload = JSON.stringify(store, null, 2);
    try {
        await fs.promises.writeFile(runtimeContentPath, payload, "utf8");
    } catch {
        const fallback = path.join(os.tmpdir(), "healthcare-plus-content.json");
        await fs.promises.writeFile(fallback, payload, "utf8");
    }
}

function hasAdminSession(request) {
    const authHeader = request.headers.authorization || "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const token = bearer || readCookie(request, "hc_admin");
    const payload = verifySignedToken(token);
    return Boolean(payload && payload.role === "admin");
}

function getAuthenticatedUserId(request) {
    const authHeader = request.headers.authorization || "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const token = bearer || readCookie(request, "hc_session");
    const payload = verifySignedToken(token);
    if (!payload || !payload.sub) return null;
    return payload.sub;
}

function sanitizeUser(user) {
    if (!user) return null;
    return {
        id: user.id,
        role: user.role,
        fullName: user.fullName,
        mobile: user.mobile,
        age: user.age ?? null,
        gender: user.gender ?? "",
        degree: user.degree ?? "",
        specialization: user.specialization ?? "",
        registrationNumber: user.registrationNumber ?? "",
        certificateName: user.certificateName ?? "",
        verified: Boolean(user.verified),
        createdAt: user.createdAt,
    };
}

function isRecord(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function validateHttpsUrl(value, video = false) {
    if (value === "") return true;
    if (typeof value !== "string" || value.length > 2048) return false;
    if (!video && /^(?:[a-z0-9-]+\.html)(?:#[a-z0-9-]+)?$/i.test(value)) return true;
    try {
        const url = new URL(value);
        if (url.protocol !== "https:") return false;
        if (!video) return true;
        const hosts = [
            "youtube.com",
            "www.youtube.com",
            "m.youtube.com",
            "youtu.be",
            "youtube-nocookie.com",
            "www.youtube-nocookie.com",
        ];
        const pathMatch = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/);
        const videoId =
            url.hostname === "youtu.be"
                ? url.pathname.slice(1).split("/")[0]
                : pathMatch?.[1] || url.searchParams.get("v");
        return hosts.includes(url.hostname) && /^[A-Za-z0-9_-]{6,20}$/.test(videoId || "");
    } catch {
        return false;
    }
}

function sanitizeContentGroup(value) {
    if (!isRecord(value) || Object.keys(value).length > 24) return null;
    const safe = {};
    for (const [id, item] of Object.entries(value)) {
        if (!/^[a-z0-9-]{1,80}$/.test(id) || !isRecord(item)) return null;
        if (typeof item.title !== "string" || !item.title.trim() || item.title.length > 160) return null;
        if (typeof (item.summary ?? "") !== "string" || (item.summary ?? "").length > 700) return null;
        if (typeof (item.related ?? "") !== "string" || (item.related ?? "").length > 1800) return null;
        if (
            !Array.isArray(item.steps ?? []) ||
            (item.steps ?? []).length > 40 ||
            (item.steps ?? []).some((step) => typeof step !== "string" || step.length > 500)
        ) {
            return null;
        }
        if (!validateHttpsUrl(item.source ?? "")) return null;
        const videos = item.videos ?? {};
        if (!isRecord(videos) || ["en", "mr", "hi"].some((language) => !validateHttpsUrl(videos[language] ?? "", true))) {
            return null;
        }
        safe[id] = {
            title: item.title.trim(),
            summary: item.summary ?? "",
            related: item.related ?? "",
            steps: item.steps ?? [],
            source: item.source ?? "",
            videos: { en: videos.en ?? "", mr: videos.mr ?? "", hi: videos.hi ?? "" },
        };
    }
    return safe;
}

// ================= CONTENT & ADMIN HANDLERS =================

async function handleContentGet(response) {
    try {
        const store = await readStore();
        return sendJson(response, 200, {
            content: { learning: store.learning, hygiene: store.hygiene },
        });
    } catch {
        return sendJson(response, 500, { error: "Saved content could not be loaded." });
    }
}

async function handleAdminStatus(request, response) {
    const store = await readStore();
    const envPassword = (process.env.ADMIN_PASSWORD || "").trim();
    const needsSetup = !envPassword && !store.adminPasswordHash;
    return sendJson(response, 200, {
        needsSetup,
        authenticated: hasAdminSession(request),
    });
}

async function handleAdminBootstrap(request, response) {
    if (!verifyCsrf(request)) {
        return sendJson(response, 403, { error: "Invalid request origin." });
    }
    const store = await readStore();
    const envPassword = (process.env.ADMIN_PASSWORD || "").trim();
    if (envPassword || store.adminPasswordHash) {
        return sendJson(response, 409, { error: "Admin password has already been configured." });
    }
    let body;
    try {
        body = await readJson(request);
    } catch {
        return sendJson(response, 400, { error: "Send a valid password." });
    }
    const password = typeof body.password === "string" ? body.password.trim() : "";
    if (password.length < 6 || password.length > 120) {
        return sendJson(response, 400, { error: "Choose an admin password with at least 6 characters." });
    }
    store.adminPasswordHash = hashPassword(password);
    await writeStore(store);

    const token = createSignedToken({ role: "admin", exp: Date.now() + 8 * 60 * 60 * 1000 });
    response.setHeader("Set-Cookie", formatCookie("hc_admin", token, 28800));
    return sendJson(response, 200, { ok: true, token });
}

async function handleAdminLogin(request, response) {
    if (!verifyCsrf(request)) {
        return sendJson(response, 403, { error: "Invalid request origin." });
    }
    const store = await readStore();
    const envPassword = (process.env.ADMIN_PASSWORD || "").trim();
    if (!envPassword && !store.adminPasswordHash) {
        return sendJson(response, 503, {
            error: "No admin password claimed yet. Use the initial setup form on this page to claim the admin password.",
            needsSetup: true,
        });
    }
    let body;
    try {
        body = await readJson(request);
    } catch {
        return sendJson(response, 400, { error: "Send a valid password." });
    }
    const candidate = typeof body.password === "string" ? body.password : "";
    const isValid = envPassword
        ? constantTimeMatch(candidate, envPassword)
        : verifyPasswordHash(candidate, store.adminPasswordHash);

    if (!isValid) {
        return sendJson(response, 401, { error: "The password did not match." });
    }
    const token = createSignedToken({ role: "admin", exp: Date.now() + 8 * 60 * 60 * 1000 });
    response.setHeader("Set-Cookie", formatCookie("hc_admin", token, 28800));
    return sendJson(response, 200, { ok: true, token });
}

async function handleAdminLogout(request, response) {
    if (!verifyCsrf(request)) {
        return sendJson(response, 403, { error: "Invalid request origin." });
    }
    const token = readCookie(request, "hc_admin");
    if (token) revokedTokens.add(token);
    response.setHeader("Set-Cookie", formatCookie("hc_admin", "", 0));
    return sendJson(response, 200, { ok: true });
}

async function handleAdminSave(request, response) {
    if (!verifyCsrf(request)) {
        return sendJson(response, 403, { error: "Invalid request origin." });
    }
    if (!hasAdminSession(request)) {
        return sendJson(response, 401, { error: "Sign in as admin before saving content." });
    }
    let body;
    try {
        body = await readJson(request, 128_000);
    } catch {
        return sendJson(response, 400, { error: "Send valid content JSON." });
    }
    const content = body?.content;
    if (!isRecord(content)) return sendJson(response, 400, { error: "Invalid content payload." });
    const learning = sanitizeContentGroup(content.learning ?? {});
    const hygiene = sanitizeContentGroup(content.hygiene ?? {});
    if (!learning || !hygiene) {
        return sendJson(response, 400, {
            error: "Check fields and YouTube links. Only valid HTTPS links and YouTube videos are allowed.",
        });
    }
    const store = await readStore();
    store.learning = learning;
    store.hygiene = hygiene;
    await writeStore(store);
    return sendJson(response, 200, { ok: true, content: { learning, hygiene } });
}

async function handleAdminDashboard(request, response) {
    if (!hasAdminSession(request)) {
        return sendJson(response, 401, { error: "Sign in as admin first." });
    }
    const store = await readStore();
    const doctors = store.users.filter((u) => u.role === "doctor").map(sanitizeUser);
    const patients = store.users.filter((u) => u.role === "patient").map(sanitizeUser);
    return sendJson(response, 200, {
        camps: store.camps,
        doctors,
        patients,
        registrations: store.registrations,
    });
}

async function handleAdminCampUpsert(request, response) {
    if (!verifyCsrf(request)) return sendJson(response, 403, { error: "Invalid request origin." });
    if (!hasAdminSession(request)) return sendJson(response, 401, { error: "Sign in as admin first." });
    let body;
    try {
        body = await readJson(request);
    } catch {
        return sendJson(response, 400, { error: "Invalid camp payload." });
    }
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const category = ["general", "women", "child"].includes(body.category) ? body.category : "general";
    const date = typeof body.date === "string" ? body.date.trim() : "";
    const location = typeof body.location === "string" ? body.location.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const icon = typeof body.icon === "string" && body.icon.trim() ? body.icon.trim().slice(0, 8) : "🏥";

    if (
        !title ||
        title.length > 140 ||
        !date ||
        date.length > 80 ||
        !location ||
        location.length > 140 ||
        !description ||
        description.length > 500
    ) {
        return sendJson(response, 400, { error: "Fill in title, date, location, and description for the camp." });
    }

    const rawId =
        typeof body.id === "string" && /^[a-z0-9-]{2,60}$/.test(body.id)
            ? body.id
            : title
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-|-$/g, "")
                  .slice(0, 48) || `camp-${Date.now()}`;

    const store = await readStore();
    const existingIdx = store.camps.findIndex((c) => c.id === rawId);
    const campObj = { id: rawId, title, category, icon, description, date, location };
    if (existingIdx >= 0) {
        store.camps[existingIdx] = campObj;
    } else {
        store.camps.push(campObj);
    }
    await writeStore(store);
    return sendJson(response, 200, { ok: true, camp: campObj, camps: store.camps });
}

async function handleAdminCampDelete(request, response) {
    if (!verifyCsrf(request)) return sendJson(response, 403, { error: "Invalid request origin." });
    if (!hasAdminSession(request)) return sendJson(response, 401, { error: "Sign in as admin first." });
    let body;
    try {
        body = await readJson(request);
    } catch {
        return sendJson(response, 400, { error: "Invalid request." });
    }
    const id = typeof body.id === "string" ? body.id : "";
    const store = await readStore();
    store.camps = store.camps.filter((c) => c.id !== id);
    store.registrations = store.registrations.filter((r) => r.campId !== id);
    await writeStore(store);
    return sendJson(response, 200, { ok: true, camps: store.camps });
}

async function handleAdminDoctorVerify(request, response) {
    if (!verifyCsrf(request)) return sendJson(response, 403, { error: "Invalid request origin." });
    if (!hasAdminSession(request)) return sendJson(response, 401, { error: "Sign in as admin first." });
    let body;
    try {
        body = await readJson(request);
    } catch {
        return sendJson(response, 400, { error: "Invalid request." });
    }
    const doctorId = typeof body.doctorId === "string" ? body.doctorId : "";
    const verified = Boolean(body.verified);
    const store = await readStore();
    const doc = store.users.find((u) => u.id === doctorId && u.role === "doctor");
    if (!doc) return sendJson(response, 404, { error: "Doctor account not found." });
    doc.verified = verified;
    await writeStore(store);
    return sendJson(response, 200, { ok: true, doctor: sanitizeUser(doc) });
}

// ================= AUTH & USER HANDLERS =================

async function handleAuthRegister(request, response) {
    if (!verifyCsrf(request)) return sendJson(response, 403, { error: "Invalid request origin." });
    let body;
    try {
        body = await readJson(request);
    } catch {
        return sendJson(response, 400, { error: "Send valid registration details." });
    }

    const role = body.role === "doctor" ? "doctor" : "patient";
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    const mobile = typeof body.mobile === "string" ? body.mobile.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!fullName || fullName.length < 2 || fullName.length > 100) {
        return sendJson(response, 400, { error: "Enter your full name (2–100 characters)." });
    }
    if (!/^[0-9]{10}$/.test(mobile)) {
        return sendJson(response, 400, { error: "Enter a valid 10-digit mobile number." });
    }
    if (password.length < 6 || password.length > 120) {
        return sendJson(response, 400, { error: "Password must contain at least 6 characters." });
    }

    const store = await readStore();
    const existing = store.users.find((u) => u.mobile === mobile && u.role === role);
    if (existing) {
        return sendJson(response, 409, {
            error: `An account with this mobile number already exists for ${role}. Please log in.`,
        });
    }

    const userRecord = {
        id: crypto.randomUUID(),
        role,
        fullName,
        mobile,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
    };

    if (role === "patient") {
        const ageNum = Number(body.age);
        const gender = typeof body.gender === "string" ? body.gender.trim() : "";
        if (!Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) {
            return sendJson(response, 400, { error: "Enter a valid age between 1 and 120." });
        }
        if (!["male", "female", "other"].includes(gender)) {
            return sendJson(response, 400, { error: "Select a valid gender option." });
        }
        userRecord.age = ageNum;
        userRecord.gender = gender;
        userRecord.verified = true;
    } else {
        const degree = typeof body.degree === "string" ? body.degree.trim() : "";
        const specialization = typeof body.specialization === "string" ? body.specialization.trim() : "";
        const registrationNumber =
            typeof body.registrationNumber === "string" ? body.registrationNumber.trim() : "";
        const certificateName =
            typeof body.certificateName === "string" ? body.certificateName.trim().slice(0, 140) : "";

        if (!degree || !specialization || !registrationNumber) {
            return sendJson(response, 400, {
                error: "Complete your degree, specialization, and medical registration number.",
            });
        }
        userRecord.degree = degree.slice(0, 80);
        userRecord.specialization = specialization.slice(0, 80);
        userRecord.registrationNumber = registrationNumber.slice(0, 80);
        userRecord.certificateName = certificateName || "certificate.pdf";
        userRecord.verified = false;
    }

    store.users.push(userRecord);
    await writeStore(store);

    const token = createSignedToken({
        sub: userRecord.id,
        role: userRecord.role,
        exp: Date.now() + 24 * 60 * 60 * 1000,
    });
    response.setHeader("Set-Cookie", formatCookie("hc_session", token, 86400));

    return sendJson(response, 201, {
        ok: true,
        user: sanitizeUser(userRecord),
    });
}

async function handleAuthLogin(request, response) {
    if (!verifyCsrf(request)) return sendJson(response, 403, { error: "Invalid request origin." });
    let body;
    try {
        body = await readJson(request);
    } catch {
        return sendJson(response, 400, { error: "Send valid login credentials." });
    }

    const role = body.role === "doctor" ? "doctor" : "patient";
    const mobile = typeof body.mobile === "string" ? body.mobile.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!/^[0-9]{10}$/.test(mobile) || password.length < 6) {
        return sendJson(response, 400, { error: "Enter a valid 10-digit mobile number and password." });
    }

    const store = await readStore();
    const user = store.users.find((u) => u.mobile === mobile && u.role === role);
    if (!user || !verifyPasswordHash(password, user.passwordHash)) {
        return sendJson(response, 401, { error: "Invalid mobile number, role, or password." });
    }

    const token = createSignedToken({
        sub: user.id,
        role: user.role,
        exp: Date.now() + 24 * 60 * 60 * 1000,
    });
    response.setHeader("Set-Cookie", formatCookie("hc_session", token, 86400));

    return sendJson(response, 200, {
        ok: true,
        user: sanitizeUser(user),
    });
}

async function handleAuthLogout(request, response) {
    if (!verifyCsrf(request)) return sendJson(response, 403, { error: "Invalid request origin." });
    const token = readCookie(request, "hc_session");
    if (token) revokedTokens.add(token);
    response.setHeader("Set-Cookie", formatCookie("hc_session", "", 0));
    return sendJson(response, 200, { ok: true });
}

async function handleAuthMe(request, response) {
    const userId = getAuthenticatedUserId(request);
    if (!userId) return sendJson(response, 200, { user: null });
    const store = await readStore();
    const user = store.users.find((u) => u.id === userId);
    return sendJson(response, 200, { user: sanitizeUser(user) });
}

// ================= CAMPS & USER PROGRESS HANDLERS =================

async function handleCampsGet(request, response) {
    const store = await readStore();
    const userId = getAuthenticatedUserId(request);
    const campsWithCounts = store.camps.map((camp) => {
        const count = store.registrations.filter((r) => r.campId === camp.id).length;
        const registered = userId
            ? store.registrations.some((r) => r.campId === camp.id && r.userId === userId)
            : false;
        return { ...camp, registrationsCount: count, registered };
    });
    const myRegistrations = userId
        ? store.registrations.filter((r) => r.userId === userId).map((r) => r.campId)
        : [];
    return sendJson(response, 200, { camps: campsWithCounts, myRegistrations });
}

async function handleCampRegister(request, response) {
    if (!verifyCsrf(request)) return sendJson(response, 403, { error: "Invalid request origin." });
    const userId = getAuthenticatedUserId(request);
    if (!userId) {
        return sendJson(response, 401, {
            error: "Please log in with your patient or doctor account to register for a medical camp.",
        });
    }
    let body;
    try {
        body = await readJson(request);
    } catch {
        return sendJson(response, 400, { error: "Invalid request." });
    }
    const campId = typeof body.campId === "string" ? body.campId.trim() : "";
    const store = await readStore();
    const user = store.users.find((u) => u.id === userId);
    const camp = store.camps.find((c) => c.id === campId);
    if (!user || !camp) {
        return sendJson(response, 404, { error: "Medical camp not found." });
    }

    const existingIdx = store.registrations.findIndex((r) => r.campId === campId && r.userId === userId);
    let registered = false;
    if (existingIdx >= 0) {
        store.registrations.splice(existingIdx, 1);
        registered = false;
    } else {
        store.registrations.push({
            id: crypto.randomUUID(),
            campId,
            campTitle: camp.title,
            userId: user.id,
            userName: user.fullName,
            userMobile: user.mobile,
            userRole: user.role,
            createdAt: new Date().toISOString(),
        });
        registered = true;
    }

    await writeStore(store);
    const count = store.registrations.filter((r) => r.campId === campId).length;
    return sendJson(response, 200, {
        ok: true,
        campId,
        registered,
        registrationsCount: count,
    });
}

async function handleUserProgressGet(request, response) {
    const userId = getAuthenticatedUserId(request);
    if (!userId) {
        return sendJson(response, 200, { authenticated: false, progress: null });
    }
    const store = await readStore();
    const userProgress = store.progress[userId] || {
        learningCompleted: [],
        hygieneDaily: {},
        savedCamps: [],
        quizScore: null,
    };
    return sendJson(response, 200, { authenticated: true, progress: userProgress });
}

async function handleUserProgressPut(request, response) {
    if (!verifyCsrf(request)) return sendJson(response, 403, { error: "Invalid request origin." });
    const userId = getAuthenticatedUserId(request);
    if (!userId) {
        return sendJson(response, 401, { error: "Log in to save progress across devices." });
    }
    let body;
    try {
        body = await readJson(request);
    } catch {
        return sendJson(response, 400, { error: "Invalid progress data." });
    }
    const store = await readStore();
    const current = store.progress[userId] || {
        learningCompleted: [],
        hygieneDaily: {},
        savedCamps: [],
        quizScore: null,
    };

    if (Array.isArray(body.learningCompleted)) {
        current.learningCompleted = body.learningCompleted
            .filter((x) => typeof x === "string" && x.length <= 60)
            .slice(0, 30);
    }
    if (isRecord(body.hygieneDaily)) {
        for (const [dateKey, items] of Object.entries(body.hygieneDaily)) {
            if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && Array.isArray(items)) {
                current.hygieneDaily[dateKey] = items
                    .filter((x) => typeof x === "string" && x.length <= 60)
                    .slice(0, 20);
            }
        }
    }
    if (Array.isArray(body.savedCamps)) {
        current.savedCamps = body.savedCamps
            .filter((x) => typeof x === "string" && x.length <= 60)
            .slice(0, 30);
    }
    if (typeof body.quizScore === "number" && body.quizScore >= 0 && body.quizScore <= 10) {
        current.quizScore = body.quizScore;
    }

    store.progress[userId] = current;
    await writeStore(store);
    return sendJson(response, 200, { ok: true, progress: current });
}

// ================= AI & TRANSLATE HANDLERS =================

async function callAI({ instructions, input, maxOutputTokens = 700 }) {
    if (
        aiProvider === "gemini" ||
        (!process.env.GROQ_API_KEY && !process.env.OPENAI_API_KEY && process.env.GEMINI_API_KEY)
    ) {
        const geminiKey = process.env.GEMINI_API_KEY;
        if (!geminiKey || geminiKey === "MY_GEMINI_API_KEY") {
            throw new Error("ai_not_configured");
        }
        const ai = new GoogleGenAI({ apiKey: geminiKey });
        const contents = input.map((msg) => ({
            role: msg.role === "assistant" ? "model" : "user",
            parts: [{ text: String(msg.content || "") }],
        }));
        const res = await ai.models.generateContent({
            model: model.startsWith("gemini") ? model : "gemini-3-flash-preview",
            contents,
            config: {
                systemInstruction: instructions,
                maxOutputTokens,
            },
        });
        if (!res.text) throw new Error("empty_ai_response");
        return res.text;
    }

    const apiKey = aiProvider === "groq" ? process.env.GROQ_API_KEY : process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("ai_not_configured");

    const endpoint =
        aiProvider === "groq"
            ? "https://api.groq.com/openai/v1/chat/completions"
            : "https://api.openai.com/v1/chat/completions";

    const response = await fetch(endpoint, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model,
            messages: [{ role: "system", content: instructions }, ...input],
            max_tokens: maxOutputTokens,
        }),
    });

    if (response.status === 429) throw new Error("upstream_429");
    if (!response.ok) throw new Error(`upstream_${response.status}`);
    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error("empty_ai_response");
    return text;
}

async function handleChat(request, response) {
    let body;
    try {
        body = await readJson(request);
    } catch {
        return sendJson(response, 400, { error: "Send a valid question." });
    }

    const language = languageNames[body.language] || "English";
    const rawMessages = Array.isArray(body.messages)
        ? body.messages
        : typeof body.question === "string"
        ? [{ role: "user", content: body.question }]
        : [];

    const messages = rawMessages
        .filter(
            (m) =>
                m &&
                (m.role === "user" || m.role === "assistant") &&
                typeof m.content === "string" &&
                m.content.trim().length > 0 &&
                m.content.length <= 1200
        )
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content.trim() }));

    if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
        return sendJson(response, 400, { error: "Please enter a short health or hygiene question." });
    }

    const instructions = [
        "You are the HealthCare+ Health Awareness Assistant for a community health education website.",
        `Reply in ${language}. Keep the tone warm, respectful, calm, and practical. Use plain language suitable for the general public in India.`,
        "Answer the question directly, then give a short explanation and clear next steps when useful. Use headings or numbered steps for longer answers, and ask at most one focused follow-up question when needed.",
        "Use the prior conversation to understand follow-up questions. If a user refers to earlier advice, respond in context and correct misunderstandings clearly.",
        "Share general health education only. Do not diagnose, prescribe or recommend a specific medicine dose, or claim to replace a qualified clinician.",
        "For severe, sudden, or life-threatening symptoms, clearly advise urgent professional care or local emergency services (112 / 108 in India) before general information.",
        "If you are unsure, say so and recommend a qualified healthcare professional or a reliable official health source. Never invent local services, emergency numbers, or medical facts.",
    ].join(" ");

    try {
        const answer = await callAI({ instructions, input: messages, maxOutputTokens: 700 });
        return sendJson(response, 200, { answer, mode: "live" });
    } catch (error) {
        if (error.message === "ai_not_configured") {
            return sendJson(response, 503, {
                error: "Live AI is not configured. The website can use its local demo replies.",
            });
        }
        console.error("Health assistant request failed:", error.message);
        return sendJson(response, 502, { error: "The live AI service is temporarily unavailable." });
    }
}

async function translateViaFallback(texts, language) {
    const results = new Array(texts.length);
    const uncachedIndices = [];

    for (let i = 0; i < texts.length; i++) {
        const text = texts[i].trim();
        const cacheKey = `${language}:${text}`;
        if (translationCache.has(cacheKey)) {
            results[i] = translationCache.get(cacheKey);
        } else {
            uncachedIndices.push(i);
        }
    }

    const concurrency = 6;
    for (let start = 0; start < uncachedIndices.length; start += concurrency) {
        const slice = uncachedIndices.slice(start, start + concurrency);
        await Promise.all(
            slice.map(async (idx) => {
                const original = texts[idx].trim();
                const cacheKey = `${language}:${original}`;
                if (original.length > 480) {
                    results[idx] = original;
                    return;
                }
                try {
                    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
                        original
                    )}&langpair=en|${encodeURIComponent(language)}`;
                    const res = await fetch(url);
                    if (res.ok) {
                        const data = await res.json();
                        const translated = data?.responseData?.translatedText;
                        if (
                            typeof translated === "string" &&
                            translated.trim() &&
                            !translated.includes("MYMEMORY WARNING")
                        ) {
                            translationCache.set(cacheKey, translated.trim());
                            results[idx] = translated.trim();
                            return;
                        }
                    }
                } catch {
                    // Fallback to original on network error
                }
                results[idx] = original;
            })
        );
    }

    return results;
}

async function handleTranslate(request, response) {
    let body;
    try {
        body = await readJson(request);
    } catch (error) {
        return sendJson(response, error.message === "request_too_large" ? 413 : 400, {
            error: error.message === "request_too_large" ? "The translation batch is too large." : "Send valid JSON.",
        });
    }

    const language = body.language;
    const texts = body.texts;
    if (
        !languageNames[language] ||
        !Array.isArray(texts) ||
        texts.length < 1 ||
        texts.length > 80 ||
        texts.some((text) => typeof text !== "string" || text.length > 1200) ||
        texts.reduce((total, text) => total + text.length, 0) > 18_000
    ) {
        return sendJson(response, 400, {
            error: "Send up to 80 short text items for a supported language.",
        });
    }

    if (language === "en") {
        return sendJson(response, 200, { translations: texts });
    }

    const instructions = [
        `Translate each item into ${languageNames[language]}.`,
        "Return only a valid JSON array of strings, with exactly one translation per input item and in the same order.",
        "Preserve names, numbers, emergency phone numbers, punctuation, and the original health meaning.",
        "Use natural, clear language for the general public. Do not add advice or explanations.",
    ].join(" ");

    try {
        const inputChars = texts.reduce((total, text) => total + text.length, 0);
        const translationBudget = Math.max(1_600, Math.min(2_200, Math.ceil(inputChars * 0.95)));
        const result = await callAI({
            instructions,
            input: [{ role: "user", content: JSON.stringify(texts) }],
            maxOutputTokens: translationBudget,
        });
        const jsonText = result
            .trim()
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/, "");
        const parsed = JSON.parse(jsonText);
        const candidate = Array.isArray(parsed) ? parsed : parsed?.translations || parsed?.items;
        const translations = Array.isArray(candidate)
            ? candidate.map((item) =>
                  typeof item === "string" ? item : item?.translation || item?.translated || item?.text
              )
            : candidate;

        if (
            !Array.isArray(translations) ||
            translations.length !== texts.length ||
            translations.some((translation) => typeof translation !== "string" || !translation.trim())
        ) {
            throw new Error("invalid_translation_shape");
        }
        return sendJson(response, 200, { translations });
    } catch {
        const fallbackTranslations = await translateViaFallback(texts, language);
        return sendJson(response, 200, { translations: fallbackTranslations, mode: "fallback" });
    }
}

async function serveStatic(request, response, pathname) {
    let decodedPath;
    try {
        decodedPath = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
    } catch {
        response.writeHead(400);
        return response.end("Bad request");
    }

    const filePath = path.resolve(projectRoot, `.${decodedPath}`);
    if (filePath !== projectRoot && !filePath.startsWith(`${projectRoot}${path.sep}`)) {
        response.writeHead(403);
        return response.end("Forbidden");
    }

    const relativePath = path.relative(projectRoot, filePath);
    const pathParts = relativePath.split(path.sep);
    const extension = path.extname(filePath).toLowerCase();
    const allowedExtensions = new Set([
        ".html",
        ".css",
        ".js",
        ".ico",
        ".png",
        ".svg",
        ".jpg",
        ".jpeg",
        ".webp",
        ".gif",
        ".woff",
        ".woff2",
    ]);

    if (pathParts.some((part) => part.startsWith(".")) || !allowedExtensions.has(extension)) {
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        return response.end("Page not found");
    }

    try {
        const data = await fs.promises.readFile(filePath);
        response.writeHead(200, {
            "Content-Type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream",
            "Content-Length": data.length,
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "strict-origin-when-cross-origin",
        });
        response.end(request.method === "HEAD" ? undefined : data);
    } catch {
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Page not found");
    }
}

export async function handleRequest(request, response) {
    const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
    const pathname = url.pathname;
    const method = request.method || "GET";

    if (pathname.startsWith("/api/")) {
        if (["POST", "PUT", "DELETE"].includes(method) && isRateLimited(request)) {
            return sendJson(response, 429, { error: "Please wait before sending another request." });
        }

        // Content & Admin APIs
        if (pathname === "/api/content" && method === "GET") return handleContentGet(response);
        if (pathname === "/api/admin/status" && method === "GET") return handleAdminStatus(request, response);
        if (pathname === "/api/admin/bootstrap" && method === "POST") return handleAdminBootstrap(request, response);
        if (pathname === "/api/admin/login" && method === "POST") return handleAdminLogin(request, response);
        if (pathname === "/api/admin/logout" && method === "POST") return handleAdminLogout(request, response);
        if (pathname === "/api/admin/content" && method === "PUT") return handleAdminSave(request, response);
        if (pathname === "/api/admin/dashboard" && method === "GET") return handleAdminDashboard(request, response);
        if (pathname === "/api/admin/camps" && method === "POST") return handleAdminCampUpsert(request, response);
        if (pathname === "/api/admin/camps" && method === "DELETE") return handleAdminCampDelete(request, response);
        if (pathname === "/api/admin/doctors/verify" && method === "POST") return handleAdminDoctorVerify(request, response);

        // Auth & User APIs
        if (pathname === "/api/auth/register" && method === "POST") return handleAuthRegister(request, response);
        if (pathname === "/api/auth/login" && method === "POST") return handleAuthLogin(request, response);
        if (pathname === "/api/auth/logout" && method === "POST") return handleAuthLogout(request, response);
        if (pathname === "/api/auth/me" && method === "GET") return handleAuthMe(request, response);

        // Camps & Progress APIs
        if (pathname === "/api/camps" && method === "GET") return handleCampsGet(request, response);
        if (pathname === "/api/camps/register" && method === "POST") return handleCampRegister(request, response);
        if (pathname === "/api/user/progress" && method === "GET") return handleUserProgressGet(request, response);
        if (pathname === "/api/user/progress" && method === "PUT") return handleUserProgressPut(request, response);

        // AI & Translation APIs
        if (pathname === "/api/chat" && method === "POST") return handleChat(request, response);
        if (pathname === "/api/translate" && method === "POST") return handleTranslate(request, response);

        return sendJson(response, 404, { error: "API route not found." });
    }

    if (method !== "GET" && method !== "HEAD") {
        response.writeHead(405, { Allow: "GET, HEAD, POST, PUT, DELETE" });
        return response.end("Method not allowed");
    }
    return serveStatic(request, response, pathname);
}

export default handleRequest;

if (!process.env.VERCEL) {
    const server = http.createServer(handleRequest);
    server.listen(port, "0.0.0.0", () => {
        console.log(`HealthCare+ is available at http://0.0.0.0:${port}`);
    });
}
