import { auth, db, storage, functions, firebaseReady } from "./firebase.js";
import {
  onIdTokenChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendPasswordResetEmail, signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";
import { httpsCallable } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-functions.js";

const BUSINESS = {
  name: "Alif IT Center & Online Point",
  phone: "01610003276",
  payment: "01609189836",
  address: "Gobarchapa Bazar, Badalgachhi, Naogaon, Bangladesh",
  whatsapp: "8801610003276",
  email: ""
};
const DEFAULT_COURSES = [
  { id: "office-application", name: "Computer Office Application", duration: "৩ মাস", description: "MS Word, Excel, PowerPoint, বাংলা ও ইংরেজি টাইপিং এবং অফিসের প্রয়োজনীয় কাজ।", status: "active" },
  { id: "graphic-design", name: "Graphic Design", duration: "৪ মাস", description: "Design fundamentals, image editing, social media design ও print-ready artwork।", status: "active" },
  { id: "basic-computer", name: "Basic Computer Training", duration: "২ মাস", description: "কম্পিউটার পরিচিতি, Windows, internet, file management ও প্রয়োজনীয় digital skills।", status: "active" },
  { id: "database-programming", name: "Database Programming", duration: "৪ মাস", description: "Database concepts, SQL, data structures এবং practical database project।", status: "active" },
  { id: "data-analysis", name: "Data Analysis", duration: "৪ মাস", description: "Spreadsheet analysis, data cleaning, charts, reporting ও practical analysis।", status: "active" }
];
const SERVICES = [
  ["⌘", "Online Services", "সরকারি-বেসরকারি অনলাইন আবেদন, ফরম পূরণ, তথ্য সংশোধন ও ডিজিটাল সহায়তা।"],
  ["▣", "Computer Training", "বেসিক কম্পিউটার থেকে Office Application, Graphic Design ও Data Analysis প্রশিক্ষণ।"],
  ["▤", "Printing & Photocopy", "প্রিন্ট, ফটোকপি, স্ক্যান, লেমিনেশন ও প্রয়োজনীয় ডকুমেন্ট সার্ভিস।"],
  ["✦", "Other IT Services", "ডিজিটাল ডকুমেন্ট, অনলাইন সাপোর্ট ও দৈনন্দিন প্রযুক্তি-সংক্রান্ত সেবা।"]
];
const ADMIN_SECTIONS = {
  dashboard: { title: "Overview", subtitle: "আজকের কাজ ও প্রতিষ্ঠানের সারসংক্ষেপ" },
  students: { title: "Student Management", subtitle: "শিক্ষার্থীদের তথ্য ও অ্যাকাউন্ট ব্যবস্থাপনা", collection: "users", permission: "students" },
  admissions: { title: "Admission Management", subtitle: "নতুন আবেদন যাচাই, অনুমোদন ও প্রত্যাখ্যান", collection: "applications", permission: "admissions" },
  courses: { title: "Course Management", subtitle: "কোর্স, মেয়াদ ও প্রকাশনার তথ্য", collection: "courses", permission: "content" },
  fees: { title: "Fee & Discount Management", subtitle: "কোর্স ফি, ছাড়, কিস্তি ও বকেয়া নির্ধারণ", collection: "fees", permission: "payments" },
  payments: { title: "Payments & Fees", subtitle: "লেনদেন যাচাই এবং বকেয়া ব্যবস্থাপনা", collection: "payments", permission: "payments" },
  exams: { title: "Online Exams", subtitle: "MCQ পরীক্ষা, সময়সীমা ও ফলাফল", collection: "exams", permission: "exams" },
  results: { title: "Exam Results", subtitle: "প্রকাশিত ফলাফল ও নম্বর", collection: "results", permission: "exams" },
  certificates: { title: "Certificates", subtitle: "সার্টিফিকেট ইস্যু, যাচাই ও বাতিল", collection: "certificates", permission: "certificates" },
  invoices: { title: "Invoices", subtitle: "ইনভয়েস ও পেমেন্ট রসিদ", collection: "invoices", permission: "payments" },
  notices: { title: "Notice Board", subtitle: "নোটিশ তৈরি ও প্রকাশ", collection: "notices", permission: "content" },
  support: { title: "Student Support", subtitle: "শিক্ষার্থীদের সহায়তা টিকিট", collection: "tickets", permission: "support" },
  reports: { title: "Advanced Reports", subtitle: "ভর্তি, আয়, বকেয়া ও পরীক্ষার রিপোর্ট" },
  staff: { title: "Staff & Permissions", subtitle: "স্টাফ অ্যাক্সেস ও অনুমতি ব্যবস্থাপনা", collection: "users", permission: "staff" },
  activity: { title: "Activity Log", subtitle: "Admin activity ও গুরুত্বপূর্ণ পরিবর্তন", collection: "activityLogs", permission: "logs" },
  settings: { title: "Settings", subtitle: "প্রতিষ্ঠানের তথ্য ও সিস্টেম সেটিংস" }
};

let currentUser = null;
let currentProfile = null;
let currentClaims = {};
let currentLang = localStorage.getItem("alif-lang") || "bn";
let renderVersion = 0;
let admissionStep = 1;
let cachedExam = null;
let examTimer = null;
let currentFees = [];
const appRoot = document.getElementById("app");
const toastRoot = document.getElementById("toast-region");

function esc(value = "") {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}
function dateText(value) {
  if (!value) return "—";
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("bn-BD", { year: "numeric", month: "short", day: "numeric" });
}
function money(value) {
  return `৳${Number(value || 0).toLocaleString("en-IN")}`;
}
function raw(html) { return { __html: String(html) }; }
function tableCellHtml(cell) { return cell && typeof cell === "object" && Object.prototype.hasOwnProperty.call(cell, "__html") ? cell.__html : esc(cell); }
function statusBadge(status) {
  const safe = String(status || "pending").toLowerCase();
  return `<span class="status ${esc(safe)}">${esc(statusLabel(status))}</span>`;
}
function statusLabel(status) {
  const labels = { pending: "Pending", approved: "Approved", rejected: "Rejected", paid: "Paid", verified: "Verified", valid: "Valid", invalid: "Invalid", revoked: "Revoked", completed: "Completed", published: "Published", active: "Active", draft: "Draft", open: "Open", closed: "Closed", certified: "Certified" };
  return labels[String(status || "pending").toLowerCase()] || String(status || "Pending");
}
function toast(message, type = "info") {
  if (!toastRoot) return;
  const item = document.createElement("div");
  item.className = `toast toast-${type}`;
  item.textContent = message;
  item.style.cssText = `position:fixed;right:18px;bottom:18px;z-index:9999;padding:13px 17px;border-radius:12px;background:${type === "error" ? "#8c2639" : type === "success" ? "#11664f" : "#183455"};color:#fff;box-shadow:0 12px 35px #0003;font-size:13px;max-width:min(420px,calc(100vw - 36px));`;
  toastRoot.appendChild(item);
  setTimeout(() => item.remove(), 4200);
}
function routeParts() {
  const hashBody = location.hash.replace(/^#\/?/, "") || "home";
  const raw = hashBody.split("?")[0];
  const [section, ...rest] = raw.split("/");
  return { section: section || "home", sub: rest.join("/") || "dashboard" };
}
function hashParam(name) {
  const query = location.hash.includes("?") ? location.hash.split("?").slice(1).join("?") : "";
  return new URLSearchParams(query).get(name) || "";
}
function navLink(route, label, active) {
  return `<a href="#${route}" class="${active === route ? "active" : ""}">${label}</a>`;
}
function unavailablePanel() {
  return `<div class="panel"><h3>Firebase এখনো Connect করা হয়নি</h3><p class="muted">ওয়েবসাইটের ডিজাইন দেখা যাবে, কিন্তু Login, Admission submission, Notice database, Student Portal এবং Admin-এর live data চালাতে Firebase Config বসাতে হবে।</p><a class="btn btn-dark" href="./README_BN.md" target="_blank">বাংলা Setup Guide দেখুন</a></div>`;
}
async function callFunction(name, payload) {
  if (!firebaseReady || !functions) throw new Error("Firebase Config সেট করা নেই।");
  const callable = httpsCallable(functions, name);
  const result = await callable(payload);
  return result.data;
}
async function readDoc(collectionName, id) {
  if (!db) return null;
  const snap = await getDoc(doc(db, collectionName, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}
async function readList(collectionName, constraints = []) {
  if (!db) return [];
  try {
    const q = query(collection(db, collectionName), ...constraints, limit(75));
    const snap = await getDocs(q);
    return snap.docs.map((item) => ({ id: item.id, ...item.data() }));
  } catch (error) {
    console.warn(`Could not read ${collectionName}`, error);
    return [];
  }
}
async function safeAdminList(collectionName) {
  const result = await readList(collectionName, [orderBy("createdAt", "desc")]);
  if (result.length) return result;
  return readList(collectionName);
}
async function logActivity(action, detail = "") {
  if (!db || !currentUser || !currentClaims.admin) return;
  try {
    await addDoc(collection(db, "activityLogs"), { uid: currentUser.uid, email: currentUser.email || "", action, detail, createdAt: serverTimestamp() });
  } catch (error) { console.warn("Activity log failed", error); }
}

function publicHeader(active = "home") {
  const routes = currentLang === "en" ? [["home", "Home"], ["about", "About Us"], ["services", "Services"], ["courses", "Courses"], ["notices", "Notices"], ["verify", "Certificate Verify"], ["contact", "Contact"]] : [["home", "হোম"], ["about", "আমাদের সম্পর্কে"], ["services", "সেবাসমূহ"], ["courses", "কোর্স"], ["notices", "নোটিশ"], ["verify", "সার্টিফিকেট যাচাই"], ["contact", "যোগাযোগ"]];
  return `<header class="site-header"><div class="container nav-wrap">
    <a href="#home" class="brand"><div class="brand-mark">A</div><div><div class="brand-name">Alif IT Center</div><div class="brand-tag">& Online Point</div></div></a>
    <button class="menu-toggle" data-action="toggle-menu" aria-label="মেনু">☰</button>
    <nav class="main-nav" id="main-nav">${routes.map(([r, l]) => navLink(r, l, active)).join("")}</nav>
    <div class="nav-actions"><button class="lang-btn" data-action="toggle-language">${currentLang === "bn" ? "EN" : "বাংলা"}</button><a class="nav-login" href="#login">Login / Portal</a></div>
  </div></header>`;
}
function publicFooter() {
  return `<footer class="site-footer"><div class="container"><div class="footer-grid">
    <div><a class="brand" href="#home"><div class="brand-mark">A</div><div><div class="brand-name">Alif IT Center</div><div class="brand-tag">& Online Point</div></div></a><p>Learn, create and get digital services with confidence. দক্ষতা, প্রযুক্তি ও নির্ভরযোগ্য সেবার এক ঠিকানা।</p></div>
    <div><h4>Quick Links</h4><a href="#about">About Us</a><a href="#services">Our Services</a><a href="#courses">Our Courses</a><a href="#admission">Online Admission</a></div>
    <div><h4>Student Zone</h4><a href="#login">Student Login</a><a href="#notices">Notice Board</a><a href="#verify">Certificate Verification</a><a href="#faq">FAQ</a></div>
    <div><h4>Contact</h4><p>${esc(BUSINESS.address)}</p><a href="tel:${BUSINESS.phone}">${BUSINESS.phone}</a><a target="_blank" rel="noopener" href="https://wa.me/${BUSINESS.whatsapp}">WhatsApp Support</a><a href="#terms">Terms & Conditions</a><a href="#privacy">Privacy Policy</a></div>
  </div><div class="footer-bottom"><span>© ${new Date().getFullYear()} Alif IT Center & Online Point. All rights reserved.</span><span>Built for learning & digital services</span></div></div></footer>`;
}
function pageHero(title, desc) { return `<section class="page-hero"><div class="container"><span class="eyebrow">Alif IT Center</span><h1>${title}</h1><p>${desc}</p></div></section>`; }
function publicLayout(active, body) { document.body.className = "public-mode"; return `${publicHeader(active)}${body}${publicFooter()}`; }

async function renderHome(version) {
  const courses = firebaseReady ? await readList("courses", [where("status", "==", "active")]) : [];
  const notices = firebaseReady ? await readList("notices", [where("status", "==", "published"), orderBy("createdAt", "desc")]) : [];
  if (version !== renderVersion) return "";
  const courseData = courses.length ? courses.slice(0, 3) : DEFAULT_COURSES.slice(0, 3);
  const noticeData = notices.slice(0, 3);
  return publicLayout("home", `<main>
    <section class="hero"><div class="container hero-grid"><div class="hero-copy"><span class="eyebrow">Technology • Learning • Digital Service</span><h1>দক্ষতা গড়ুন,<br><span>ডিজিটাল ভবিষ্যৎ</span> তৈরি করুন</h1><p>Computer Training, Online Services এবং Printing & Photocopy—সবকিছু এক জায়গায়, যত্ন ও পেশাদারিত্বের সঙ্গে।</p><div class="hero-actions"><a class="btn btn-gold" href="#admission">অনলাইনে ভর্তি হোন ↗</a><a class="btn btn-outline" href="#courses">কোর্স দেখুন</a></div></div>
    <div class="hero-visual"><div class="orb"></div><div class="glass-cube"><div class="cube-face cube-front">A</div><div class="cube-face cube-back">IT</div><div class="cube-face cube-right">01</div><div class="cube-face cube-left">✦</div><div class="cube-face cube-top">+</div><div class="cube-face cube-bottom">⌘</div></div><div class="float-card one"><b>Smart Learning</b><span>Practical skill development</span></div><div class="float-card two"><b>Digital Services</b><span>Reliable & convenient</span></div><div class="float-card three"><b>Career Focused</b><span>Learn • Practice • Grow</span></div></div></div></section>
    <div class="container stats-strip"><div class="stat-item"><strong>০৫</strong><span>প্রশিক্ষণ কোর্স</span></div><div class="stat-item"><strong>০৪</strong><span>সেবা বিভাগ</span></div><div class="stat-item"><strong>০২</strong><span>ভাষা: বাংলা ও English</span></div><div class="stat-item"><strong>০১</strong><span>সমন্বিত Student Portal</span></div></div>
    <section class="section"><div class="container"><div class="section-head"><span class="eyebrow">What We Do</span><h2>এক জায়গায় প্রয়োজনীয় ডিজিটাল সেবা</h2><p>প্রশিক্ষণ থেকে অনলাইন কাজ—আপনার প্রয়োজন বুঝে সহজ ও নির্ভরযোগ্য সেবা দেওয়াই আমাদের লক্ষ্য।</p></div><div class="cards">${SERVICES.map(([icon, name, desc]) => `<article class="feature-card"><div class="feature-icon">${icon}</div><h3>${name}</h3><p>${desc}</p></article>`).join("")}</div></div></section>
    <section class="section" style="background:#eef2f7"><div class="container split-section"><div class="about-visual"><div class="gold-line"></div><span class="eyebrow">Learn With Confidence</span><h3>প্রযুক্তিকে দক্ষতায় রূপ দিন</h3><p style="color:#b8c8d9;font-size:12px;line-height:1.8">শেখা, অনুশীলন এবং বাস্তব প্রয়োগের সমন্বয়ে এগিয়ে চলুন।</p></div><div class="split-copy"><span class="eyebrow">About Alif IT Center</span><h2>শেখা ও ডিজিটাল সেবার বিশ্বস্ত ঠিকানা</h2><p>Alif IT Center & Online Point-এ আমরা ব্যবহারিক কম্পিউটার প্রশিক্ষণ এবং দৈনন্দিন ডিজিটাল সেবা সহজলভ্য করতে কাজ করি। প্রতিটি শিক্ষার্থীর অগ্রগতি ও প্রতিটি গ্রাহকের সন্তুষ্টিকে গুরুত্ব দেওয়া হয়।</p><ul class="check-list"><li>প্র্যাকটিক্যালভিত্তিক কম্পিউটার প্রশিক্ষণ</li><li>সহজ অনলাইন ভর্তি ও শিক্ষার্থী পোর্টাল</li><li>স্বচ্ছ ফি, পেমেন্ট হিস্ট্রি ও ইনভয়েস</li><li>QR-সহ অনলাইন সার্টিফিকেট যাচাই ব্যবস্থা</li></ul><a class="btn btn-dark" href="#about">আরও জানুন →</a></div></div></section>
    <section class="section"><div class="container"><div class="section-head"><span class="eyebrow">Our Courses</span><h2>আপনার শেখা শুরু হোক এখান থেকে</h2><p>দক্ষতা ও আগ্রহ অনুযায়ী কোর্স বেছে নিন।</p></div><div class="cards">${courseData.map(courseCard).join("")}</div><div style="text-align:center;margin-top:28px"><a class="btn btn-dark" href="#courses">সব কোর্স দেখুন →</a></div></div></section>
    <section class="section" style="background:#eef2f7"><div class="container"><div class="section-head"><span class="eyebrow">Latest Updates</span><h2>নোটিশ বোর্ড</h2><p>প্রতিষ্ঠানের সর্বশেষ ঘোষণা ও আপডেট।</p></div>${noticeData.length ? `<div class="notice-grid">${noticeData.map(noticeCard).join("")}</div>` : `<div class="panel empty-state"><div class="empty-icon">▤</div>নতুন নোটিশ প্রকাশিত হলে এখানে দেখা যাবে।</div>`}<div style="text-align:center;margin-top:24px"><a class="btn btn-soft" href="#notices">সব নোটিশ দেখুন</a></div></div></section>
    <section class="section"><div class="container"><div class="cta-band"><div><h2>আপনার শেখার যাত্রা শুরু করুন</h2><p>অনলাইনে আবেদন করুন, প্রয়োজনীয় তথ্য দিন, তারপর Admin যাচাই করবে।</p></div><a class="btn btn-gold" href="#admission">Apply for Admission ↗</a></div></div></section>
  </main>`);
}
function courseCard(course) { return `<article class="course-card"><div class="feature-icon">▣</div><h3>${esc(course.name || course.title || "Course")}</h3><p>${esc(course.description || "প্র্যাকটিক্যালভিত্তিক প্রশিক্ষণ ও প্রয়োজনীয় সহায়তা।")}</p><span class="course-tag">সময়কাল: ${esc(course.duration || "বিস্তারিত জানতে যোগাযোগ করুন")}</span><div style="margin-top:17px"><a class="btn btn-soft" href="#admission">ভর্তি আবেদন →</a></div></article>`; }
function noticeCard(n) { return `<article class="notice-card"><small>${dateText(n.createdAt || n.date)}</small><h3>${esc(n.title || "নোটিশ")}</h3><p>${esc(n.body || n.message || "")}</p></article>`; }

async function renderPublicPage(section, version) {
  if (section === "home") return renderHome(version);
  if (section === "about") return publicLayout(section, `${pageHero("আমাদের সম্পর্কে", "Alif IT Center & Online Point সম্পর্কে জানুন") }<main class="content-wrap"><div class="container split-section"><div class="about-visual"><div class="gold-line"></div><span class="eyebrow">Our Purpose</span><h3>Practical Skills. Trusted Services.</h3></div><div class="split-copy"><span class="eyebrow">Who We Are</span><h2>প্রযুক্তি শেখা ও ব্যবহারকে সহজ করা</h2><p>আমাদের লক্ষ্য হলো শিক্ষার্থী ও স্থানীয় মানুষের জন্য মানসম্মত কম্পিউটার প্রশিক্ষণ, অনলাইন সহায়তা এবং প্রয়োজনীয় প্রিন্টিং সেবা সহজলভ্য করা।</p><ul class="check-list"><li>স্বচ্ছ ভর্তি ও ফি ব্যবস্থাপনা</li><li>প্র্যাকটিক্যাল কোর্স ও মূল্যায়ন</li><li>অনলাইন নোটিশ, ফলাফল ও সার্টিফিকেট যাচাই</li><li>প্রয়োজন অনুযায়ী শিক্ষার্থী সহায়তা</li></ul></div></div></main>`);
  if (section === "services") return publicLayout(section, `${pageHero("আমাদের সেবাসমূহ", "দৈনন্দিন প্রয়োজনীয় ডিজিটাল সেবা ও প্রশিক্ষণ") }<main class="content-wrap"><div class="container cards">${SERVICES.map(([icon, name, desc]) => `<article class="feature-card"><div class="feature-icon">${icon}</div><h3>${name}</h3><p>${desc}</p></article>`).join("")}</div></main>`);
  if (section === "course") {
    const id=routeParts().sub;
    const dynamic=firebaseReady?await readDoc("courses",id):null;
    const course=dynamic || DEFAULT_COURSES.find(c=>c.id===id);
    if(version!==renderVersion)return "";
    return publicLayout("courses", `${pageHero(course?esc(course.name):"Course Details", "কোর্সের বিস্তারিত তথ্য ও ভর্তি নির্দেশনা") }<main class="content-wrap"><div class="container" style="max-width:850px"><div class="panel"><span class="course-tag">সময়কাল: ${esc(course?.duration||"বিস্তারিত জানতে যোগাযোগ করুন")}</span><h2>${esc(course?.name||"কোর্স পাওয়া যায়নি")}</h2><p class="muted">${esc(course?.description||"এই কোর্সটি পাওয়া যায়নি বা বর্তমানে প্রকাশিত নয়।")}</p>${course?.fee!=null?`<p><b>প্রকাশিত ফি:</b> ${money(course.fee)}</p>`:""}<div class="form-actions"><a class="btn btn-gold" href="#admission">এই কোর্সে ভর্তি আবেদন →</a><a class="btn btn-soft" href="#courses">সব কোর্স</a></div></div></div></main>`);
  }
  if (section === "courses") {
    const courses = firebaseReady ? await readList("courses", [where("status", "==", "active")]) : [];
    if (version !== renderVersion) return "";
    const list = courses.length ? courses : DEFAULT_COURSES;
    return publicLayout(section, `${pageHero("আমাদের কোর্সসমূহ", "নিজের দক্ষতা ও আগ্রহ অনুযায়ী কোর্স বেছে নিন") }<main class="content-wrap"><div class="container cards">${list.map(courseCard).join("")}</div></main>`);
  }
  if (section === "notices") {
    const notices = firebaseReady ? await readList("notices", [where("status", "==", "published"), orderBy("createdAt", "desc")]) : [];
    if (version !== renderVersion) return "";
    return publicLayout(section, `${pageHero("Notice Board", "প্রতিষ্ঠানের গুরুত্বপূর্ণ ঘোষণা ও আপডেট") }<main class="content-wrap"><div class="container">${notices.length ? `<div class="notice-list">${notices.map((n) => `<article class="notice-row"><small class="muted">${dateText(n.createdAt)}</small><h3>${esc(n.title)}</h3><p>${esc(n.body)}</p></article>`).join("")}</div>` : `<div class="panel empty-state">${firebaseReady ? "এখনো কোনো প্রকাশিত নোটিশ নেই।" : "Firebase Connect করলে এখানে নোটিশ দেখা যাবে।"}</div>`}</div></main>`);
  }
  if (section === "admission") {
    const activeCourses = firebaseReady ? await readList("courses", [where("status", "==", "active")]) : [];
    if (version !== renderVersion) return "";
    return publicLayout(section, `${pageHero("Online Admission", "অনলাইনে আবেদন করুন—প্রয়োজনীয় তথ্য ও ডকুমেন্ট জমা দিন") }<main class="content-wrap"><div class="container">${!firebaseReady ? unavailablePanel() : !currentUser ? `<div class="panel"><h2>ভর্তির আগে Login প্রয়োজন</h2><p class="muted">প্রথমে Student Account তৈরি করুন বা Login করুন। এরপর আবেদন ফর্ম জমা দিতে পারবেন।</p><a class="btn btn-dark" href="#register">Student Account তৈরি করুন</a> <a class="btn btn-soft" href="#login">Login</a></div>` : admissionForm(activeCourses.length ? activeCourses : DEFAULT_COURSES)}</div></main>`);
  }
  if (section === "verify") return publicLayout(section, `${pageHero("Certificate Verification", "Certificate ID দিয়ে সার্টিফিকেটের সত্যতা যাচাই করুন") }<main class="content-wrap"><div class="container" style="max-width:720px"><form class="panel" data-form="verify-certificate"><h2>Verify Certificate</h2><p class="muted">সার্টিফিকেটে থাকা Unique Certificate ID লিখুন। যাচাইয়ের জন্য শুধুমাত্র প্রয়োজনীয় তথ্য দেখানো হবে।</p><div class="field"><label>Certificate ID</label><input name="certificateId" value="${esc(hashParam("id"))}" placeholder="যেমন: ALIF-CERT-2026-ABCD1234" required></div><div class="form-actions"><button class="btn btn-dark">Verify Now</button></div><div id="certificate-result" aria-live="polite"></div></form></div></main>`);
  if (section === "application-verify") return publicLayout(section, `${pageHero("Application Verification", "Application ID দিয়ে ভর্তি আবেদনের অবস্থা যাচাই করুন") }<main class="content-wrap"><div class="container" style="max-width:720px"><form class="panel" data-form="verify-application"><h2>Verify Application</h2><p class="muted">আবেদনের PDF/QR-এ থাকা Application ID লিখুন। গোপন তথ্য দেখানো হবে না।</p><div class="field"><label>Application ID</label><input name="applicationId" value="${esc(hashParam("id"))}" required></div><div class="form-actions"><button class="btn btn-dark">Verify Application</button></div><div id="application-result" aria-live="polite"></div></form></div></main>`);
  if (section === "contact") return publicLayout(section, `${pageHero("যোগাযোগ করুন", "প্রশিক্ষণ, ভর্তি বা ডিজিটাল সেবা সম্পর্কে জানতে যোগাযোগ করুন") }<main class="content-wrap"><div class="container split-section"><div class="panel"><h2>Contact Information</h2><p><b>Phone:</b> <a href="tel:${BUSINESS.phone}">${BUSINESS.phone}</a></p><p><b>Address:</b> ${esc(BUSINESS.address)}</p><p><b>Payment Number:</b> ${BUSINESS.payment} (Personal bKash / Nagad / Rocket)</p><a class="btn btn-success" href="https://wa.me/${BUSINESS.whatsapp}" target="_blank" rel="noopener">WhatsApp-এ যোগাযোগ</a></div><form class="panel" data-form="contact"><h2>Send a Message</h2><div class="form-grid"><div class="field"><label>আপনার নাম</label><input name="name" required></div><div class="field"><label>মোবাইল নম্বর</label><input name="phone" required></div><div class="field full"><label>বার্তা</label><textarea name="message" required></textarea></div></div><div class="form-actions"><button class="btn btn-dark">বার্তা পাঠান</button></div></form></div></main>`);
  if (section === "faq") return publicLayout(section, `${pageHero("Frequently Asked Questions", "ভর্তি, পেমেন্ট ও সার্টিফিকেট সম্পর্কে সাধারণ প্রশ্ন") }<main class="content-wrap"><div class="container" style="max-width:850px">${[["কীভাবে ভর্তি হব?","Student Account তৈরি করে Online Admission ফর্ম পূরণ করুন। আবেদন জমা হলে Admin যাচাই করবেন।"],["কীভাবে ফি পরিশোধ করব?","bKash, Nagad, Rocket (একই Personal নম্বর), অথবা প্রতিষ্ঠানে Cash Payment করা যাবে। অনলাইন পেমেন্টে Transaction ID দিতে হবে।"],["পেমেন্ট কি স্বয়ংক্রিয়ভাবে যাচাই হয়?","না। Personal account-এ পাঠানো পেমেন্ট Admin Transaction ID যাচাই করে অনুমোদন করবেন।"],["সার্টিফিকেট কীভাবে যাচাই করব?","Certificate ID দিয়ে Verification পেজে যাচাই করুন। Valid, Invalid বা Revoked স্ট্যাটাস দেখানো হবে।"],["কোর্স শেষ হলে কি সার্টিফিকেট পাব?","কোর্স সম্পন্ন ও প্রতিষ্ঠানের নির্ধারিত শর্ত পূরণ হলে Course Completion Certificate বিবেচনা করা হবে।"]].map(([q,a])=>`<article class="faq-item"><h3>${q}</h3><p>${a}</p></article>`).join("")}</div></main>`);
  if (section === "privacy") return publicLayout(section, `${pageHero("Privacy Policy", "আপনার তথ্য কীভাবে ব্যবহৃত ও সুরক্ষিত হয়") }<main class="content-wrap"><div class="container panel"><h2>Privacy & Data Use</h2><p class="muted">ভর্তি, শিক্ষার্থী সেবা, পেমেন্ট যাচাই, পরীক্ষা ও সার্টিফিকেট পরিচালনার প্রয়োজনীয় তথ্য সংগ্রহ করা হয়। ডকুমেন্ট কেবল অনুমোদিত ব্যবস্থাপনা কাজে ব্যবহার করা হবে। শিক্ষার্থীর পাসওয়ার্ড কখনো plain text হিসেবে সংরক্ষণ করা হয় না; Firebase Authentication তা পরিচালনা করে। Certificate verification-এ সর্বনিম্ন প্রয়োজনীয় তথ্য প্রকাশ করা হয়। নিরাপত্তা বা আইনগত প্রয়োজন ছাড়া তথ্য অন্যত্র প্রকাশ করা হবে না।</p><p class="muted">অনলাইন সেবা ব্যবহারের সময় Firebase/Google অবকাঠামোর নিজস্ব নীতিমালাও প্রযোজ্য।</p></div></main>`);
  if (section === "terms") return publicLayout(section, `${pageHero("Terms & Conditions", "ওয়েবসাইট ও শিক্ষার্থী পোর্টাল ব্যবহারের শর্ত") }<main class="content-wrap"><div class="container panel"><h2>Terms of Use</h2><p class="muted">আবেদনকারীকে সঠিক তথ্য ও বৈধ ডকুমেন্ট দিতে হবে। ভর্তি চূড়ান্ত হবে Admin অনুমোদনের পর। Transaction ID জমা দিলেই পেমেন্ট সম্পন্ন বলে গণ্য হবে না; Admin যাচাইয়ের পর Paid status দেওয়া হবে। পরীক্ষা ও সার্টিফিকেটের ক্ষেত্রে প্রতিষ্ঠানের নির্ধারিত নিয়ম, ফলাফল ও যোগ্যতা প্রযোজ্য। সন্দেহজনক বা ভুল তথ্য পাওয়া গেলে আবেদন/সার্টিফিকেট স্থগিত বা বাতিল করা হতে পারে।</p></div></main>`);
  if (section === "login" || section === "register" || section === "forgot-password") return renderAuthPage(section);
  if (section === "student") return renderStudentPage(version, routeParts().sub);
  if (section === "admin") return renderAdminPage(version, routeParts().sub);
  return publicLayout("home", `${pageHero("পৃষ্ঠা পাওয়া যায়নি", "আপনি যে পৃষ্ঠাটি খুঁজছেন সেটি পাওয়া যায়নি") }<main class="content-wrap"><div class="container"><a class="btn btn-dark" href="#home">হোমে ফিরে যান</a></div></main>`);
}

function admissionForm(courseOptions = DEFAULT_COURSES) {
  const steps = ["SSC তথ্য", "ব্যক্তিগত তথ্য", "কোর্স", "পেমেন্ট", "ডকুমেন্ট"];
  return `<div class="panel"><div class="stepper">${steps.map((s, i) => `<span class="step ${admissionStep === i + 1 ? "active" : admissionStep > i + 1 ? "done" : ""}">${i + 1}. ${s}</span>`).join("")}</div>
    <form data-form="admission" id="admission-form" novalidate><div class="form-step ${admissionStep === 1 ? "" : "hidden"}" data-step="1"><h2>SSC / সমমানের তথ্য</h2><div class="form-grid"><div class="field"><label>Board</label><select name="board" required><option value="">নির্বাচন করুন</option>${["Dhaka","Rajshahi","Cumilla","Jashore","Chattogram","Barishal","Sylhet","Dinajpur","Mymensingh","Madrasah","Technical","Other"].map(x=>`<option>${x}</option>`).join("")}</select></div><div class="field"><label>Roll</label><input name="sscRoll" required></div><div class="field"><label>Registration</label><input name="sscRegistration" required></div><div class="field"><label>Passing Year</label><input name="passingYear" type="number" min="1990" max="2100" required></div></div></div>
    <div class="form-step ${admissionStep === 2 ? "" : "hidden"}" data-step="2"><h2>ব্যক্তিগত তথ্য</h2><div class="form-grid"><div class="field"><label>শিক্ষার্থীর পূর্ণ নাম</label><input name="studentName" required></div><div class="field"><label>জন্ম তারিখ</label><input name="dateOfBirth" type="date" required></div><div class="field"><label>পিতার নাম</label><input name="fatherName" required></div><div class="field"><label>মাতার নাম</label><input name="motherName" required></div><div class="field"><label>মোবাইল নম্বর</label><input name="phone" type="tel" required></div><div class="field"><label>লিঙ্গ</label><select name="gender" required><option value="">নির্বাচন করুন</option><option>Male</option><option>Female</option><option>Other</option></select></div><div class="field full"><label>সম্পূর্ণ ঠিকানা</label><textarea name="address" required></textarea></div></div></div>
    <div class="form-step ${admissionStep === 3 ? "" : "hidden"}" data-step="3"><h2>কোর্স নির্বাচন</h2><div class="form-grid"><div class="field full"><label>কোর্স</label><select name="courseId" required>${courseOptions.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select></div><div class="field"><label>শিফট</label><select name="shift"><option>সকাল</option><option>দুপুর</option><option>বিকাল</option><option>সন্ধ্যা</option></select></div></div></div>
    <div class="form-step ${admissionStep === 4 ? "" : "hidden"}" data-step="4"><h2>পেমেন্ট পরিকল্পনা</h2><p class="muted">ফি ও ছাড় Admin নিশ্চিত করবেন। Payment এখনই না দিলেও আবেদন জমা দিতে পারবেন।</p><div class="form-grid"><div class="field"><label>পেমেন্ট পদ্ধতি</label><select name="paymentMethod"><option value="not-paid">এখনো পেমেন্ট করিনি</option><option value="bkash">bKash Personal</option><option value="nagad">Nagad Personal</option><option value="rocket">Rocket Personal</option><option value="cash">Cash</option></select></div><div class="field"><label>পেমেন্ট ধরন</label><select name="installmentPlan"><option value="full">Full Payment</option><option value="monthly">Monthly Installment</option><option value="custom">Custom Installment (Admin নির্ধারিত)</option></select></div><div class="field full"><label>Transaction ID (পেমেন্ট করে থাকলে)</label><input name="transactionId" placeholder="পেমেন্ট না করলে খালি রাখুন"></div></div><div class="qr-note">Payment Number: <b>${BUSINESS.payment}</b><br>Personal bKash / Nagad / Rocket—তিনটির জন্য একই নম্বর। Transaction ID Admin ম্যানুয়ালি যাচাই করবেন।</div></div>
    <div class="form-step ${admissionStep === 5 ? "" : "hidden"}" data-step="5"><h2>ছবি ও ডকুমেন্ট</h2><div class="form-grid"><div class="field"><label>শিক্ষার্থীর ছবি</label><input name="photo" type="file" accept="image/*" required></div><div class="field"><label>SSC Marksheet / Certificate</label><input name="marksheet" type="file" accept="image/*,.pdf" required></div><div class="field full"><label>অতিরিক্ত ডকুমেন্ট (ঐচ্ছিক)</label><input name="extraDocs" type="file" accept="image/*,.pdf" multiple></div></div><p class="help-text">প্রতিটি ফাইল সর্বোচ্চ 5 MB। সঠিক ও পরিষ্কার ডকুমেন্ট দিন।</p></div>
    <div class="form-actions"><button class="btn btn-soft ${admissionStep === 1 ? "hidden" : ""}" type="button" data-action="admission-prev">← আগের ধাপ</button>${admissionStep < 5 ? `<button class="btn btn-dark" type="button" data-action="admission-next">পরের ধাপ →</button>` : `<button class="btn btn-gold" type="submit">আবেদন জমা দিন</button>`}</div></form></div>`;
}

function renderAuthPage(section) {
  const isRegister = section === "register";
  const isForgot = section === "forgot-password";
  document.body.className = "public-mode";
  if (isForgot) return `${publicHeader()}<main class="auth-shell"><form class="auth-card" data-form="forgot"><h1>পাসওয়ার্ড রিসেট</h1><p>আপনার Account-এর ইমেইল দিন। Firebase password reset link পাঠাবে।</p><div class="field"><label>Email</label><input type="email" name="email" required></div><div class="form-actions"><button class="btn btn-dark">Reset Link পাঠান</button></div><div class="auth-links"><a href="#login">Login-এ ফিরে যান</a></div></form></main>${publicFooter()}`;
  return `${publicHeader()}<main class="auth-shell"><form class="auth-card" data-form="${isRegister ? "register" : "login"}"><span class="eyebrow">Student Portal</span><h1>${isRegister ? "Student Account তৈরি করুন" : "Welcome Back"}</h1><p>${isRegister ? "ভর্তি আবেদন ও Student Portal ব্যবহারের জন্য Account তৈরি করুন।" : "আপনার Student Account দিয়ে প্রবেশ করুন।"}</p>${isRegister ? `<div class="form-grid"><div class="field"><label>পূর্ণ নাম</label><input name="name" required></div><div class="field"><label>মোবাইল</label><input name="phone" required></div><div class="field full"><label>Email</label><input name="email" type="email" required></div><div class="field full"><label>Password (কমপক্ষে ৮ অক্ষর)</label><input name="password" type="password" minlength="8" required></div></div>` : `<div class="form-grid"><div class="field"><label>Email</label><input name="email" type="email" required></div><div class="field"><label>Password</label><input name="password" type="password" required></div></div>`}<div class="form-actions"><button class="btn btn-dark">${isRegister ? "Create Account" : "Login"}</button></div><div class="auth-links"><a href="#${isRegister ? "login" : "register"}">${isRegister ? "আগে Account আছে? Login" : "নতুন শিক্ষার্থী? Account তৈরি করুন"}</a>${isRegister ? "" : `<a href="#forgot-password">পাসওয়ার্ড ভুলে গেছেন?</a>`}</div></form></main>${publicFooter()}`;
}

async function renderStudentPage(version, sub = "dashboard") {
  document.body.className = "portal-mode";
  if (!currentUser) return `${publicHeader()}<main class="auth-shell"><div class="auth-card"><h1>Student Login প্রয়োজন</h1><p>Student Portal দেখতে Login করুন।</p><a href="#login" class="btn btn-dark">Login</a></div></main>${publicFooter()}`;
  if (sub.startsWith("exam/")) return renderExamTaking(sub.split("/")[1], version);
  const [applications, payments, invoices, certificates, notices, exams, results, tickets, fees] = await Promise.all([
    readList("applications", [where("uid", "==", currentUser.uid)]),
    readList("payments", [where("uid", "==", currentUser.uid)]),
    readList("invoices", [where("uid", "==", currentUser.uid)]),
    readList("certificates", [where("uid", "==", currentUser.uid)]),
    readList("notices", [where("status", "==", "published"), orderBy("createdAt", "desc")]),
    readList("exams", [where("status", "==", "published")]),
    readList("results", [where("uid", "==", currentUser.uid), where("status", "==", "published")]),
    readList("tickets", [where("uid", "==", currentUser.uid)]),
    readList("fees", [where("uid", "==", currentUser.uid)])
  ]);
  currentFees = fees;
  const visibleResults = results.filter(result => result.status === "published");
  if (version !== renderVersion) return "";
  const nav = [["dashboard","Dashboard"],["profile","Profile"],["admission","Admission"],["fees","Fees & Discounts"],["payments","Payments"],["exams","Online Exam"],["results","Results"],["certificates","Certificates"],["notices","Notices"],["support","Support"]];
  let content = "";
  if (sub === "admission") content = `<div class="panel"><h2>আমার ভর্তি আবেদন</h2>${applications.length ? `<div class="table-wrap"><table><thead><tr><th>Application ID</th><th>Course</th><th>Date</th><th>Status</th><th>Document</th></tr></thead><tbody>${applications.map(a=>`<tr><td>${esc(a.id)}</td><td>${esc(a.courseName || a.courseId)}</td><td>${dateText(a.createdAt)}</td><td>${statusBadge(a.status)}</td><td><button class="btn btn-soft" data-action="print-application" data-id="${esc(a.id)}">Print / PDF</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-state">এখনো কোনো আবেদন নেই। <a href="#admission">নতুন আবেদন করুন</a></div>`}</div>`;
  else if (sub === "fees") content = `<div class="panel"><h2>My Fees & Discounts</h2>${fees.length ? `<div class="table-wrap"><table><thead><tr><th>Course</th><th>Base Fee</th><th>Discount</th><th>Payable</th><th>Paid</th><th>Due</th><th>Installment</th></tr></thead><tbody>${fees.map(f=>`<tr><td>${esc(f.courseName||f.courseId)}</td><td>${money(f.baseFee)}</td><td>${money(f.discountAmount||0)}</td><td>${money(f.payableAmount)}</td><td>${money(f.paidAmount)}</td><td>${money(f.dueAmount)}</td><td>${esc(f.installmentCount||"—")} × ${money(f.installmentAmount||0)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-state">আপনার জন্য এখনো কোনো Fee Structure নির্ধারণ করা হয়নি।</div>`}</div>`;
  else if (sub === "profile") content = `<form class="panel" data-form="profile-update"><h2>My Profile</h2><div class="form-grid"><div class="field"><label>Full Name</label><input name="name" value="${esc(currentProfile?.name || currentUser.displayName || "")}" required></div><div class="field"><label>Email (cannot be changed here)</label><input value="${esc(currentUser.email||"")}" disabled></div><div class="field"><label>Phone</label><input name="phone" value="${esc(currentProfile?.phone||"")}" required></div><div class="field"><label>Student ID</label><input value="${esc(currentProfile?.studentId||"Pending Admission Approval")}" disabled></div><div class="field full"><label>Address</label><textarea name="address">${esc(currentProfile?.address||"")}</textarea></div></div><div class="form-actions"><button class="btn btn-dark">Update Profile</button><a class="btn btn-soft" href="#forgot-password">Reset Password</a></div></form>`;
  else if (sub === "notices") content = `<div class="panel"><h2>Notice Board</h2>${notices.length ? notices.map(n=>`<article class="notice-row"><small>${dateText(n.createdAt)}</small><h3>${esc(n.title)}</h3><p>${esc(n.body)}</p></article>`).join("") : `<div class="empty-state">কোনো নোটিশ নেই।</div>`}</div>`;
  else if (sub === "payments") content = `<div class="panel"><div class="admin-card-head"><h3>Payment History</h3><button class="btn btn-dark" data-action="new-payment">+ Add Payment</button></div>${payments.length ? `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Method</th><th>Amount</th><th>Transaction ID</th><th>Status</th></tr></thead><tbody>${payments.map(p=>`<tr><td>${dateText(p.createdAt)}</td><td>${esc(p.method)}</td><td>${money(p.amount)}</td><td>${esc(p.transactionId || "—")}</td><td>${statusBadge(p.status)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-state">কোনো পেমেন্ট রেকর্ড নেই।</div>`}<div class="qr-note" style="margin-top:14px">Personal bKash / Nagad / Rocket: <b>${BUSINESS.payment}</b>. Transaction ID জমা দেওয়ার পর Admin যাচাই করবেন।</div></div><div class="panel" style="margin-top:18px"><h3>Invoices</h3>${invoiceList(invoices)}</div>`;
  else if (sub === "exams") content = `<div class="panel"><h2>Available Exams</h2>${exams.length ? `<div class="cards">${exams.map(e=>`<article class="course-card"><h3>${esc(e.title)}</h3><p>সময়: ${Number(e.durationMinutes || 30)} মিনিট · পূর্ণমান: ${Number(e.totalMarks || 0)}</p><button class="btn btn-dark" data-action="open-exam" data-id="${esc(e.id)}">পরীক্ষা দিন →</button></article>`).join("")}</div>` : `<div class="empty-state">এখনো কোনো প্রকাশিত পরীক্ষা নেই।</div>`}</div>`;
  else if (sub === "results") content = `<div class="panel"><h2>My Exam Results</h2>${visibleResults.length ? `<div class="table-wrap"><table><thead><tr><th>পরীক্ষা</th><th>প্রাপ্ত নম্বর</th><th>পূর্ণমান</th><th>তারিখ</th></tr></thead><tbody>${visibleResults.map(r=>`<tr><td>${esc(r.examTitle || r.examId)}</td><td>${esc(r.score)}</td><td>${esc(r.totalMarks)}</td><td>${dateText(r.createdAt)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-state">Admin ফলাফল প্রকাশ করলে এখানে দেখা যাবে।</div>`}</div>`;
  else if (sub === "certificates") content = `<div class="panel"><h2>My Certificates</h2>${certificates.length ? `<div class="cards">${certificates.map(c=>`<article class="course-card"><span class="course-tag">${statusLabel(c.status)}</span><h3>${esc(c.courseName || c.type)}</h3><p>Certificate ID: ${esc(c.id)}</p><p>Issue Date: ${dateText(c.issuedAt)}</p><button class="btn btn-soft" data-action="print-certificate" data-id="${esc(c.id)}">Print / Save PDF</button></article>`).join("")}</div>` : `<div class="empty-state">কোর্স সম্পন্ন ও Admin অনুমোদনের পর সার্টিফিকেট এখানে দেখাবে।</div>`}</div>`;
  else if (sub === "support") content = `<div class="portal-columns"><form class="panel" data-form="ticket"><h2>নতুন Support Ticket</h2><div class="field"><label>বিষয়</label><input name="subject" required></div><div class="field" style="margin-top:12px"><label>সমস্যার বিবরণ</label><textarea name="message" required></textarea></div><div class="form-actions"><button class="btn btn-dark">টিকিট পাঠান</button></div></form><div class="panel"><h2>My Tickets</h2>${tickets.map(t=>`<div class="portal-list-item"><span>${esc(t.subject)}</span>${statusBadge(t.status)}</div>`).join("") || `<div class="empty-state">কোনো টিকিট নেই।</div>`}</div></div>`;
  else content = `<div class="welcome-card"><div><h1>স্বাগতম, ${esc(currentProfile?.name || currentUser.displayName || "Student")}!</h1><p>Student ID: ${esc(currentProfile?.studentId || "ভর্তি অনুমোদনের পর পাওয়া যাবে")}</p></div><a class="btn btn-gold" href="#admission">নতুন ভর্তি আবেদন</a></div><div class="portal-grid"><div class="portal-tile"><strong>${applications.length}</strong><span>Applications</span></div><div class="portal-tile"><strong>${payments.filter(p=>p.status === "paid").length}</strong><span>Verified Payments</span></div><div class="portal-tile"><strong>${certificates.filter(c=>c.status === "valid").length}</strong><span>Certificates</span></div></div><div class="portal-columns"><div class="panel"><h3>Admission Status</h3>${applications.length ? applications.slice(0,5).map(a=>`<div class="portal-list-item"><span>${esc(a.courseName || a.courseId)}<br><small class="muted">${esc(a.id)}</small></span>${statusBadge(a.status)}</div>`).join("") : `<div class="empty-state">এখনো কোনো আবেদন নেই।</div>`}<div style="margin-top:12px"><a href="#student/admission" class="btn btn-soft">সব আবেদন দেখুন</a></div></div><div class="panel"><h3>Latest Notices</h3>${notices.slice(0,5).map(n=>`<div class="portal-list-item"><span>${esc(n.title)}<br><small class="muted">${dateText(n.createdAt)}</small></span></div>`).join("") || `<div class="empty-state">নতুন নোটিশ নেই।</div>`}</div></div><div class="panel" style="margin-top:18px"><h3>Quick Links</h3><div class="portal-nav">${nav.map(([r,l])=>`<a href="#student/${r}">${l}</a>`).join("")}<a href="#student/payments">Due & Invoices</a></div></div>`;
  return `<header class="portal-top"><a class="portal-brand" href="#student/dashboard"><span>◆</span> ALIF STUDENT PORTAL</a><div style="display:flex;gap:10px;align-items:center"><span class="small">${esc(currentUser.email)}</span><button class="btn btn-soft" data-action="logout">Logout</button></div></header><main class="portal-main"><nav class="portal-nav">${nav.map(([r,l])=>`<a class="${sub===r?"active":""}" href="#student/${r}">${l}</a>`).join("")}</nav>${content}</main>`;
}
function invoiceList(invoices) { return invoices.length ? `<div class="table-wrap"><table><thead><tr><th>Invoice No.</th><th>Amount</th><th>Date</th><th>Action</th></tr></thead><tbody>${invoices.map(i=>`<tr><td>${esc(i.invoiceNo || i.id)}</td><td>${money(i.amount)}</td><td>${dateText(i.createdAt)}</td><td><button class="btn btn-soft" data-action="print-invoice" data-id="${esc(i.id)}">Print PDF</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-state">এখনো কোনো Invoice তৈরি হয়নি।</div>`; }

async function renderExamTaking(examId, version) {
  document.body.className = "portal-mode";
  if (!currentUser) return `<div class="auth-shell"><div class="auth-card"><h2>Login প্রয়োজন</h2><a class="btn btn-dark" href="#login">Login</a></div></div>`;
  try {
    const [exam, paper, attempt] = await Promise.all([readDoc("exams", examId), readDoc("examPapers", examId), callFunction("startExam", { examId })]);
    if (version !== renderVersion) return "";
    if (!exam || !paper || exam.status !== "published") return `<header class="portal-top"><a href="#student/exams">← Student Portal</a></header><main class="portal-main"><div class="panel">এই পরীক্ষা পাওয়া যায়নি অথবা প্রকাশিত নয়।</div></main>`;
    cachedExam = { exam, paper, attempt };
    return `<header class="portal-top"><a href="#student/exams">← Student Portal</a><b>${esc(exam.title)}</b></header><main class="portal-main"><form class="panel" data-form="exam-submit" data-exam-id="${esc(examId)}" data-attempt-id="${esc(attempt.attemptId)}" data-remaining="${Number(attempt.remainingSeconds || 1)}"><div class="qr-note" id="exam-countdown" style="position:sticky;top:10px;z-index:4;background:#fff6df;color:#815e18">সময় বাকি: ${Math.floor(Number(attempt.remainingSeconds||1)/60)}:${String(Number(attempt.remainingSeconds||1)%60).padStart(2,"0")}</div><h1>${esc(exam.title)}</h1><p class="muted">সময়: ${Number(exam.durationMinutes || 30)} মিনিট · পূর্ণমান: ${Number(exam.totalMarks || 0)} · প্রতিটি প্রশ্নের একটি উত্তর নির্বাচন করুন।</p>${(paper.questions || []).map((q, i)=>`<div class="faq-item"><h3>${i+1}. ${esc(q.question)}</h3>${(q.options || []).map((op,j)=>`<label style="display:flex;align-items:center;gap:9px;font-size:13px;padding:7px 0"><input type="radio" name="q_${esc(q.id || i)}" value="${j}"> ${esc(op)}</label>`).join("")}</div>`).join("")}<div class="qr-note">সাবমিট করার পর উত্তর পরিবর্তন করা যাবে না। MCQ মূল্যায়ন সার্ভার-সাইডে হবে।</div><div class="form-actions"><button class="btn btn-dark">পরীক্ষা Submit করুন</button></div></form></main>`;
  } catch (error) { return `<main class="portal-main"><div class="panel">পরীক্ষা লোড করা যায়নি: ${esc(error.message)}</div></main>`; }
}

function adminLoginPage() {
  document.body.className = "admin-mode";
  return `<main class="admin-login-screen"><form class="admin-login-card" data-form="admin-login"><div class="admin-brand"><div class="admin-brand-mark">A</div><div><b>ALIF CONTROL CENTER</b><small>SECURE ADMIN ACCESS</small></div></div><h1>Admin Sign In</h1><p>শুধুমাত্র অনুমোদিত Super Admin ও Staff এই প্যানেলে প্রবেশ করতে পারবেন।</p>${!firebaseReady ? `<div class="admin-note">Firebase Config বসানোর পর Admin Login চালু হবে।</div>` : ""}<div class="field" style="margin-top:20px"><label>Email Address</label><input name="email" type="email" required></div><div class="field" style="margin-top:13px"><label>Password</label><input name="password" type="password" required></div><div class="form-actions"><button class="btn btn-gold" style="width:100%">Secure Login</button></div><p class="admin-note">এটি সাধারণ Student Login থেকে আলাদা। Admin access custom claim দিয়ে যাচাই করা হয়।</p><a class="small" href="#home" style="color:#8e9bb8">← Public Website</a></form></main>`;
}
async function renderAdminPage(version, sub = "dashboard") {
  document.body.className = "admin-mode";
  if (!currentUser) return adminLoginPage();
  if (!currentClaims.admin) return `<main class="admin-login-screen"><div class="admin-login-card"><h1>Access Denied</h1><p>এই Account-এ Admin permission নেই।</p><button class="btn btn-soft" data-action="logout">Logout</button> <a class="btn btn-soft" href="#home">Website</a></div></main>`;
  const section = ADMIN_SECTIONS[sub] ? sub : "dashboard";
  const title = ADMIN_SECTIONS[section].title;
  if (ADMIN_SECTIONS[section].permission && currentClaims.role !== "superadmin" && !(currentClaims.permissions||[]).includes(ADMIN_SECTIONS[section].permission)) return `<main class="admin-login-screen"><div class="admin-login-card"><h1>Permission Required</h1><p>এই Admin Section দেখার অনুমতি আপনার নেই।</p><a class="btn btn-soft" href="#admin/dashboard">Dashboard</a></div></main>`;
  const menuGroups = [
    ["WORKSPACE", [["dashboard","▦","Overview"]]],
    ["ACADEMIC", [["students","♙","Students"],["admissions","▤","Admissions"],["courses","▣","Courses"],["exams","◷","Online Exams"],["results","▥","Results"],["certificates","✧","Certificates"]]],
    ["FINANCE & SUPPORT", [["fees","◈","Fee & Discount"],["payments","৳","Payments"],["invoices","▧","Invoices"],["notices","◉","Notice Board"],["support","✉","Support Tickets"]]],
    ["CONTROL", [["reports","▥","Reports & Analytics"],["staff","♟","Staff & Roles"],["activity","⌁","Activity Log"],["settings","⚙","Settings"]]]
  ];
  const nav = menuGroups.map(([group, items])=>{ const visible=items.filter(([r])=>!ADMIN_SECTIONS[r]?.permission || currentClaims.role === "superadmin" || (currentClaims.permissions||[]).includes(ADMIN_SECTIONS[r].permission)); return visible.length ? `<div class="admin-group">${group}</div><nav class="admin-menu">${visible.map(([r,ico,l])=>`<a href="#admin/${r}" class="${section===r?"active":""}"><span class="menu-ico">${ico}</span>${l}</a>`).join("")}</nav>` : ""; }).join("");
  let content = "";
  if (section === "dashboard") content = await renderAdminDashboard();
  else if (section === "reports") content = await renderReports();
  else if (section === "settings") content = renderSettings();
  else content = await renderAdminCollection(section);
  if (version !== renderVersion) return "";
  const roleName = currentClaims.role === "superadmin" ? "SUPER ADMIN" : "STAFF ADMIN";
  return `<div class="admin-shell"><aside class="admin-sidebar" id="admin-sidebar"><div class="admin-brand"><div class="admin-brand-mark">A</div><div><b>ALIF CONTROL</b><small>ADMIN CONSOLE</small></div></div>${nav}<div class="admin-sidebar-bottom"><div class="admin-side-user">${esc(currentProfile?.name || currentUser.email)}<span>${roleName}</span></div><a class="admin-menu" href="#home" style="padding:10px 12px;color:#8c9ab5;font-size:11px">↗ View Website</a></div></aside><section class="admin-main"><header class="admin-topbar"><div class="admin-top-left"><button class="admin-mobile-menu" data-action="admin-menu">☰</button><div><h1>${title}</h1><p>Alif IT Center & Online Point / ${esc(title)}</p></div></div><div class="admin-top-actions"><span class="admin-pill">● SECURE SESSION</span><div class="admin-avatar">${esc((currentProfile?.name || currentUser.email || "A").slice(0,1).toUpperCase())}</div><button class="btn btn-soft" data-action="logout">Logout</button></div></header><main class="admin-content"><div class="admin-welcome"><div><h2>${section === "dashboard" ? "Good day, Admin" : title}</h2><p>${ADMIN_SECTIONS[section].subtitle}</p></div><span class="admin-pill">${new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})}</span></div>${content}</main></section></div>`;
}
async function renderAdminDashboard() {
  const names = ["users","applications","payments","courses","exams","certificates","tickets"];
  const values = await Promise.all(names.map(n=>safeAdminList(n)));
  const data = Object.fromEntries(names.map((n,i)=>[n,values[i]]));
  const studentCount = data.users.filter(u=>u.role !== "admin" && u.role !== "staff").length;
  const pendingApps = data.applications.filter(a=>a.status === "pending").length;
  const income = data.payments.filter(p=>p.status === "paid" || p.status === "verified").reduce((s,p)=>s+Number(p.amount||0),0);
  const due = data.payments.filter(p=>p.status === "pending").reduce((s,p)=>s+Number(p.amount||0),0);
  const cards = [["Total Students",studentCount,"♙","#5b85ff"],["Pending Admissions",pendingApps,"▤","#edbd5d"],["Verified Income",money(income),"৳","#46c49c"],["Pending Payments",money(due),"◷","#a777f5"]];
  const latest = data.applications.slice(0,6);
  const chartValues = [data.applications.length, data.payments.length, data.exams.length, data.certificates.length, data.tickets.length, data.courses.length];
  const max = Math.max(1,...chartValues);
  return `<div class="admin-stats">${cards.map(([label,value,ico,glow])=>`<div class="admin-stat" style="--glow:${glow}"><div class="admin-stat-head"><span>${label}</span><span class="admin-stat-icon">${ico}</span></div><strong>${value}</strong><small>Live data from Firestore</small></div>`).join("")}</div><div class="admin-grid"><section class="admin-card"><div class="admin-card-head"><h3>System Activity Overview</h3><small>Records snapshot</small></div><div class="admin-chart">${chartValues.map((v,i)=>`<div class="chart-col"><div class="chart-bar" style="height:${Math.max(7,v/max*100)}%"></div><small>${["Apps","Pay","Exams","Certs","Tickets","Courses"][i]}</small></div>`).join("")}</div><p class="admin-note">এটি রেকর্ড সংখ্যার একটি snapshot; পূর্ণ আর্থিক রিপোর্ট Reports পেজে দেখুন।</p></section><section class="admin-card"><div class="admin-card-head"><h3>Quick Actions</h3><small>Common tasks</small></div><div class="portal-nav"><a href="#admin/admissions">Review Admissions</a><a href="#admin/payments">Verify Payments</a><a href="#admin/notices">Publish Notice</a><a href="#admin/exams">Create Exam</a><a href="#admin/certificates">Certificates</a><a href="#admin/reports">View Reports</a></div><p class="admin-note">সংবেদনশীল কাজগুলো সার্ভার-সাইড Cloud Functions দ্বারা যাচাই করা হয়।</p></section></div><section class="admin-card" style="margin-top:14px"><div class="admin-card-head"><h3>Recent Admission Applications</h3><a href="#admin/admissions" class="admin-pill">View All →</a></div>${latest.length ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Application ID</th><th>Student</th><th>Course</th><th>Submitted</th><th>Status</th></tr></thead><tbody>${latest.map(a=>`<tr><td>${esc(a.id)}</td><td>${esc(a.studentName || a.name)}</td><td>${esc(a.courseName || a.courseId)}</td><td>${dateText(a.createdAt)}</td><td>${statusBadge(a.status)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-state">এখনো কোনো ভর্তি আবেদন জমা হয়নি।</div>`}</section>`;
}
async function renderReports() {
  const collections = ["users","applications","payments","invoices","results","certificates"];
  const rows = await Promise.all(collections.map(safeAdminList));
  const map = Object.fromEntries(collections.map((c,i)=>[c,rows[i]]));
  const paid = map.payments.filter(p=>["paid","verified"].includes(p.status)).reduce((s,p)=>s+Number(p.amount||0),0);
  const due = map.payments.filter(p=>p.status === "pending").reduce((s,p)=>s+Number(p.amount||0),0);
  const approved = map.applications.filter(a=>a.status === "approved").length;
  return `<div class="admin-stats"><div class="admin-stat"><div class="admin-stat-head">Total Students</div><strong>${map.users.length}</strong></div><div class="admin-stat"><div class="admin-stat-head">Approved Admissions</div><strong>${approved}</strong></div><div class="admin-stat"><div class="admin-stat-head">Total Verified Income</div><strong>${money(paid)}</strong></div><div class="admin-stat"><div class="admin-stat-head">Pending Dues</div><strong>${money(due)}</strong></div></div><section class="admin-card"><div class="admin-card-head"><h3>Records Summary</h3><button class="admin-action" onclick="window.print()">Print / Save Report</button></div><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Category</th><th>Records</th><th>Notes</th></tr></thead><tbody>${[["Students",map.users.length,"Registered accounts"],["Applications",map.applications.length,"All admission requests"],["Payments",map.payments.length,"All payment submissions"],["Invoices",map.invoices.length,"Generated receipts"],["Exam Results",map.results.length,"Submitted MCQ results"],["Certificates",map.certificates.length,"Issued / revoked records"]].map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("")}</tbody></table></div><p class="admin-note">এই রিপোর্ট Firestore-এর সর্বশেষ ৭৫টি রেকর্ডের ভিত্তিতে তৈরি হতে পারে। বড় ডেটাসেটে আলাদা pagination/reporting function প্রয়োজন।</p></section>`;
}
function renderSettings() {
  return `<section class="admin-card"><div class="admin-card-head"><h3>Business Profile</h3><small>Project defaults</small></div><div class="admin-form-grid"><div class="field"><label>Business Name</label><input value="${esc(BUSINESS.name)}" readonly></div><div class="field"><label>Phone</label><input value="${BUSINESS.phone}" readonly></div><div class="field"><label>Payment Number</label><input value="${BUSINESS.payment}" readonly></div><div class="field"><label>Address</label><input value="${esc(BUSINESS.address)}" readonly></div></div><p class="admin-note" style="margin-top:14px">ব্যবসার তথ্য বর্তমানে src/app.js-এর BUSINESS অবজেক্টে রাখা হয়েছে। প্রয়োজন হলে ফাইল সম্পাদনা করুন। এখানে প্রদর্শিত নম্বর ও ঠিকানা স্থির।</p></section><section class="admin-card" style="margin-top:14px"><div class="admin-card-head"><h3>Security Checklist</h3></div><ul class="check-list"><li>Firebase Authentication Email/Password চালু রাখুন।</li><li>Firestore এবং Storage Rules ডেপ্লয় করার আগে Project ID যাচাই করুন।</li><li>প্রথম Super Admin custom claim script দিয়ে সেট করুন।</li><li>Cloud Functions deploy না হওয়া পর্যন্ত approve / verify / grading operations কাজ করবে না।</li><li>নিয়মিত Firestore export ও account security review করুন।</li></ul></section>`;
}

async function seedDefaultCourses() {
  const existing = await Promise.all(DEFAULT_COURSES.map(course => readDoc("courses", course.id)));
  const missing = DEFAULT_COURSES.filter((course, index) => !existing[index]);
  if (!missing.length) return;
  await Promise.all(missing.map(course => setDoc(doc(db, "courses", course.id), {
    ...course,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: currentUser.uid
  }, { merge: true })));
}

async function renderAdminCollection(section) {
  const config = ADMIN_SECTIONS[section];
  if (!config?.collection) return `<section class="admin-card"><div class="empty-state">এই পেজের কনফিগারেশন পাওয়া যায়নি।</div></section>`;
  if (section === "courses" && db) await seedDefaultCourses();
  const items = await safeAdminList(config.collection);
  const createForm = section === "courses" ? courseCreateForm() : section === "fees" ? feeCreateForm() : section === "notices" ? noticeCreateForm() : section === "exams" ? examCreateForm() : section === "certificates" ? certificateCreateForm() : section === "staff" ? staffCreateForm() : section === "payments" ? paymentCreateForm() : "";
  let headers = [], rows = [];
  if (section === "students") { headers = ["Student", "Email", "Phone", "Student ID", "Created"]; rows = items.filter(x=>x.role !== "staff").map(x=>[x.name || x.displayName || "—",x.email || "—",x.phone || "—",x.studentId || "Pending",dateText(x.createdAt)]); }
  if (section === "admissions") {
    headers = ["Application ID", "Student", "Course", "Date", "Status", "Action"];
    rows = items.map((x) => {
      const actionButtons = [
        `<button class="admin-action" data-action="print-application" data-id="${esc(x.id)}">Print</button>`,
        `<button class="admin-action" data-action="application-docs" data-id="${esc(x.id)}">Documents</button>`
      ];
      if (x.status === "pending") {
        actionButtons.push(
          `<button class="admin-action" data-action="decide-application" data-id="${esc(x.id)}" data-decision="approve">Approve</button>`,
          `<button class="admin-action danger" data-action="decide-application" data-id="${esc(x.id)}" data-decision="reject">Reject</button>`
        );
      }
      return [
        x.id,
        x.studentName || "—",
        x.courseName || x.courseId || "—",
        dateText(x.createdAt),
        raw(statusBadge(x.status)),
        raw(actionButtons.join(""))
      ];
    });
  }
  if (section === "courses") { headers = ["Course", "Duration", "Fee", "Status", "Action"]; rows = items.map(x=>[x.name || x.title,x.duration || "—",x.fee==null?"—":money(x.fee),raw(statusBadge(x.status)),raw(`<button class="admin-action danger" data-action="toggle-record" data-collection="courses" data-id="${esc(x.id)}" data-status="${x.status === "active" ? "inactive" : "active"}">${x.status === "active" ? "Disable" : "Activate"}</button>`)]); }
  if (section === "fees") { headers = ["Student UID", "Course", "Base Fee", "Discount", "Payable", "Paid", "Due", "Status"]; rows = items.map(x=>[x.uid,x.courseName || x.courseId,money(x.baseFee),money(x.discountAmount),money(x.payableAmount),money(x.paidAmount),money(x.dueAmount),raw(statusBadge(x.status))]); }
  if (section === "payments") { headers = ["Student UID", "Method", "Amount", "Txn ID", "Date", "Status", "Action"]; rows = items.map(x=>[x.uid,x.method,money(x.amount),x.transactionId || "—",dateText(x.createdAt),raw(statusBadge(x.status)),raw(x.status === "pending" ? `<button class="admin-action" data-action="review-payment" data-id="${esc(x.id)}" data-decision="verified">Verify</button><button class="admin-action danger" data-action="review-payment" data-id="${esc(x.id)}" data-decision="rejected">Reject</button>` : "—")]); }
  if (section === "exams") { headers = ["Exam", "Duration", "Marks", "Status", "Created"]; rows = items.map(x=>[x.title,`${x.durationMinutes || 30} min`,x.totalMarks,raw(statusBadge(x.status)),dateText(x.createdAt)]); }
  if (section === "results") { headers = ["Exam", "Student UID", "Score", "Total", "Date", "Status", "Action"]; rows = items.map(x=>[x.examTitle || x.examId,x.uid,x.score,x.totalMarks,dateText(x.createdAt),raw(statusBadge(x.status || "pending_review")),raw(x.status === "published" ? "Published" : `<button class="admin-action" data-action="publish-result" data-id="${esc(x.id)}">Publish Result</button>`)]); }
  if (section === "certificates") { headers = ["Certificate ID", "Student", "Course", "Issue Date", "Status", "Action"]; rows = items.map(x=>[x.id,x.studentName || x.uid,x.courseName || "—",dateText(x.issuedAt),raw(statusBadge(x.status)),raw(x.status === "valid" ? `<button class="admin-action danger" data-action="revoke-certificate" data-id="${esc(x.id)}">Revoke</button>` : "—")]); }
  if (section === "invoices") { headers = ["Invoice No.", "Student UID", "Amount", "Date", "Status", "Action"]; rows = items.map(x=>[x.invoiceNo || x.id,x.uid,money(x.amount),dateText(x.createdAt),raw(statusBadge(x.status || "paid")),raw(`<button class="admin-action" data-action="print-invoice" data-id="${esc(x.id)}">Print</button>`)]); }
  if (section === "notices") { headers = ["Title", "Date", "Status", "Action"]; rows = items.map(x=>[x.title,dateText(x.createdAt),raw(statusBadge(x.status)),raw(`<button class="admin-action danger" data-action="delete-record" data-collection="notices" data-id="${esc(x.id)}">Delete</button>`)]); }
  if (section === "support") { headers = ["Student UID", "Subject", "Date", "Status", "Action"]; rows = items.map(x=>[x.uid,x.subject,dateText(x.createdAt),raw(statusBadge(x.status)),raw(`<button class="admin-action" data-action="close-ticket" data-id="${esc(x.id)}">Close</button>`)]); }
  if (section === "staff") { headers = ["Name", "Email", "Role", "Permissions"]; rows = items.filter(x=>x.role === "staff" || x.role === "admin").map(x=>[x.name || "—",x.email || "—",x.role,x.permissions?.join(", ") || "—"]); }
  if (section === "activity") { headers = ["Admin", "Action", "Detail", "Date"]; rows = items.map(x=>[x.email,x.action,x.detail,dateText(x.createdAt)]); }
  const table = rows.length ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${tableCellHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : `<div class="empty-state">এখনো কোনো রেকর্ড নেই। ${createForm ? "নিচের ফর্ম দিয়ে প্রথম রেকর্ড তৈরি করুন।" : "ডেটা জমা হলে এখানে দেখাবে।"}</div>`;
  return `${createForm ? `<section class="admin-card" style="margin-bottom:14px">${createForm}</section>` : ""}<section class="admin-card"><div class="admin-card-head"><h3>${config.title} Records</h3><small>${items.length} records loaded</small></div>${table}</section>`;
}
function courseCreateForm() { return `<div class="admin-card-head"><h3>+ Add New Course</h3><small>Course information</small></div><form data-form="admin-course"><div class="admin-form-grid"><div class="field"><label>Course Name</label><input name="name" required></div><div class="field"><label>Duration</label><input name="duration" placeholder="৩ মাস" required></div><div class="field"><label>Course Fee (৳)</label><input name="fee" type="number" min="0" required></div><div class="field"><label>Status</label><select name="status"><option value="active">Active</option><option value="draft">Draft</option></select></div><div class="field" style="grid-column:1/-1"><label>Description</label><textarea name="description"></textarea></div></div><div class="form-actions"><button class="btn btn-gold">Save Course</button></div></form>`; }
function noticeCreateForm() { return `<div class="admin-card-head"><h3>+ Publish Notice</h3><small>Public website & student portal</small></div><form data-form="admin-notice"><div class="admin-form-grid"><div class="field"><label>Notice Title</label><input name="title" required></div><div class="field"><label>Status</label><select name="status"><option value="published">Publish Now</option><option value="draft">Save Draft</option></select></div><div class="field" style="grid-column:1/-1"><label>Notice Body</label><textarea name="body" required></textarea></div></div><div class="form-actions"><button class="btn btn-gold">Save Notice</button></div></form>`; }
function examCreateForm() { return `<div class="admin-card-head"><h3>+ Create MCQ Exam</h3><small>Answer key is stored privately</small></div><form data-form="admin-exam"><div class="admin-form-grid"><div class="field"><label>Exam Title</label><input name="title" required></div><div class="field"><label>Duration (minutes)</label><input name="durationMinutes" type="number" min="1" value="30" required></div><div class="field"><label>Total Marks</label><input name="totalMarks" type="number" min="1" value="20" required></div><div class="field"><label>Status</label><select name="status"><option value="draft">Draft</option><option value="published">Publish</option></select></div><div class="field" style="grid-column:1/-1"><label>Questions JSON</label><textarea name="questionsJson" rows="8" required placeholder='[{"id":"q1","question":"বাংলাদেশের রাজধানী?","options":["ঢাকা","খুলনা","রাজশাহী","সিলেট"],"answer":0,"marks":1}]'></textarea></div></div><p class="admin-note">প্রতিটি প্রশ্নে id, question, options array, answer (0 থেকে শুরু), marks দিন। Answer key examKeys collection-এ থাকবে, শিক্ষার্থীরা সেটি পড়তে পারবে না।</p><div class="form-actions"><button class="btn btn-gold">Create Exam</button></div></form>`; }
function certificateCreateForm() { return `<div class="admin-card-head"><h3>+ Issue Certificate</h3><small>Course completion / merit certificate</small></div><form data-form="admin-certificate"><div class="admin-form-grid"><div class="field"><label>Student UID</label><input name="uid" required></div><div class="field"><label>Course Name</label><input name="courseName" required></div><div class="field"><label>Certificate Type</label><select name="type"><option value="course-completion">Course Completion</option><option value="merit">Merit Certificate</option></select></div><div class="field"><label>Student Name (optional)</label><input name="studentName"></div></div><div class="form-actions"><button class="btn btn-gold">Issue Certificate</button></div></form>`; }
function feeCreateForm() { return `<div class="admin-card-head"><h3>+ Assign Course Fee</h3><small>Fixed / percentage discount and installment plan</small></div><form data-form="admin-fee"><div class="admin-form-grid"><div class="field"><label>Student UID</label><input name="uid" required></div><div class="field"><label>Course Name</label><input name="courseName" required></div><div class="field"><label>Base Fee (৳)</label><input name="baseFee" type="number" min="0" required></div><div class="field"><label>Discount Type</label><select name="discountType"><option value="none">No Discount</option><option value="fixed">Fixed Amount</option><option value="percent">Percentage</option></select></div><div class="field"><label>Discount Value</label><input name="discountValue" type="number" min="0" value="0"></div><div class="field"><label>Installment Count</label><input name="installmentCount" type="number" min="1" value="1"></div><div class="field"><label>Installment Amount (৳)</label><input name="installmentAmount" type="number" min="0" value="0"></div><div class="field"><label>Due Date</label><input name="dueDate" type="date"></div></div><p class="admin-note">Payable = Base Fee − Discount. Fixed / Percentage discount server rules দিয়ে সীমিত নয়; তথ্য দেওয়ার আগে হিসাব যাচাই করুন।</p><div class="form-actions"><button class="btn btn-gold">Assign Fee</button></div></form>`; }
function paymentCreateForm() { return `<div class="admin-card-head"><h3>Payment Verification Notes</h3></div><p class="admin-note">শুধু শিক্ষার্থীর জমা দেওয়া Transaction ID ও পরিমাণ যাচাই করে Verify করুন। এই সিস্টেম Personal bKash / Nagad / Rocket Payment-কে স্বয়ংক্রিয় Gateway Payment বলে দাবি করে না। অনুমোদিত পেমেন্টের জন্য backend স্বয়ংক্রিয় Invoice তৈরি করবে।</p>`; }
function staffCreateForm() { return `<div class="admin-card-head"><h3>+ Give Staff Access</h3><small>Super Admin only</small></div><form data-form="admin-staff"><div class="admin-form-grid"><div class="field"><label>Staff User UID</label><input name="uid" required></div><div class="field"><label>Permissions (comma separated)</label><input name="permissions" placeholder="students, admissions, payments" required></div></div><div class="form-actions"><button class="btn btn-gold">Save Staff Permissions</button></div></form><p class="admin-note">কেবল Super Admin এই permission পরিবর্তন করতে পারবেন। Staff-কে প্রথমে Student Registration/Login করতে হবে।</p>`; }

async function render() {
  const version = ++renderVersion;
  const { section, sub } = routeParts();
  if (!(section === "student" && sub.startsWith("exam/")) && examTimer) { clearInterval(examTimer); examTimer=null; }
  try {
    const markup = await renderPublicPage(section, version);
    if (version === renderVersion && markup) { appRoot.innerHTML = markup; if (routeParts().section === "student" && routeParts().sub.startsWith("exam/")) startExamTimer(); }
  } catch (error) {
    console.error(error);
    if (version === renderVersion) appRoot.innerHTML = publicLayout("home", `${pageHero("একটি সমস্যা হয়েছে", "পেজ লোড করা যায়নি") }<main class="content-wrap"><div class="container panel">${esc(error.message)}<div style="margin-top:15px"><a class="btn btn-dark" href="#home">হোমে ফিরুন</a></div></div></main>`);
  }
}

async function requireFirebase() {
  if (!firebaseReady || !auth || !db) throw new Error("Firebase Config এখনো সম্পূর্ণ করা হয়নি। README_BN.md অনুসরণ করুন।");
}
async function handleSubmit(event) {
  const form = event.target.closest("form[data-form]");
  if (!form) return;
  event.preventDefault();
  const action = form.dataset.form;
  const data = new FormData(form);
  const btn = form.querySelector("button[type='submit'],button:not([type])");
  if (btn) { btn.disabled = true; btn.dataset.originalText = btn.textContent; btn.textContent = "Processing…"; }
  try {
    await requireFirebase();
    if (action === "login" || action === "admin-login") {
      const credential = await signInWithEmailAndPassword(auth, data.get("email"), data.get("password"));
      // Force-refresh the ID token so newly assigned Firebase custom claims are included.
      const token = await credential.user.getIdTokenResult(true);
      currentUser = credential.user;
      currentClaims = token.claims || {};
      currentProfile = null;
      if (action === "admin-login" && currentClaims.admin !== true) {
        await signOut(auth);
        currentUser = null;
        currentClaims = {};
        throw new Error("এই Account-এ Admin Permission নেই। Firebase custom claims যাচাই করুন।");
      }
      // A profile read failure must not erase valid Admin custom claims or block Admin entry.
      try { currentProfile = await readDoc("users", credential.user.uid); }
      catch (profileError) { console.warn("Profile load failed; Admin claims remain available.", profileError); }
      toast("Login সফল হয়েছে।", "success");
      location.hash = currentClaims.admin === true ? "#admin/dashboard" : "#student/dashboard";
      render();
    } else if (action === "register") {
      const name = String(data.get("name") || "").trim();
      const phone = String(data.get("phone") || "").trim();
      const cred = await createUserWithEmailAndPassword(auth, data.get("email"), data.get("password"));
      await updateProfile(cred.user, { displayName: name });
      await setDoc(doc(db, "users", cred.user.uid), { uid: cred.user.uid, name, email: cred.user.email, phone, role: "student", createdAt: serverTimestamp() });
      toast("Account তৈরি হয়েছে।", "success"); location.hash = "#student/dashboard";
    } else if (action === "forgot") {
      await sendPasswordResetEmail(auth, data.get("email"));
      toast("Password reset link পাঠানো হয়েছে।", "success");
    } else if (action === "admission") {
      if (!currentUser) throw new Error("আবেদন জমা দিতে Login করুন।");
      if (admissionStep !== 5) throw new Error("আবেদনের সব ধাপ পূরণ করুন।");
      const photoFile = data.get("photo");
      const marksheetFile = data.get("marksheet");
      if (!photoFile?.size || !marksheetFile?.size) throw new Error("শিক্ষার্থীর ছবি এবং SSC Marksheet/Certificate—দুটি ফাইলই দিতে হবে।");
      const files = [photoFile, marksheetFile, ...Array.from(data.getAll("extraDocs") || [])].filter((f)=>f && f.size > 0);
      if (files.some(f=>f.size > 5*1024*1024)) throw new Error("প্রতিটি ফাইল সর্বোচ্চ 5 MB হতে হবে।");
      for (const file of files) if (!/^image\//.test(file.type) && file.type !== "application/pdf") throw new Error("শুধু Image অথবা PDF ফাইল গ্রহণযোগ্য।");
      const uploads = {};
      for (let i=0;i<files.length;i++) {
        const file = files[i];
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
        const path = `admissions/${currentUser.uid}/${Date.now()}_${i}_${safeName}`;
        const result = await uploadBytes(ref(storage, path), file, { contentType: file.type });
        uploads[`file${i+1}`] = { path: result.ref.fullPath, name: file.name, type: file.type };
      }
      const course = await readDoc("courses", String(data.get("courseId")||"")) || DEFAULT_COURSES.find(c=>c.id===data.get("courseId"));
      const applicationId = `ALIF-APP-${new Date().getFullYear()}-${crypto.randomUUID().replaceAll("-","").slice(0,20).toUpperCase()}`;
      const record = { uid: currentUser.uid, applicationId, studentName: String(data.get("studentName")||"").trim(), name: String(data.get("studentName")||"").trim(), board:data.get("board"), sscRoll:data.get("sscRoll"), sscRegistration:data.get("sscRegistration"), passingYear:Number(data.get("passingYear")), dateOfBirth:data.get("dateOfBirth"), fatherName:data.get("fatherName"), motherName:data.get("motherName"), phone:data.get("phone"), gender:data.get("gender"), address:data.get("address"), courseId:data.get("courseId"), courseName:course?.name || "", shift:data.get("shift"), paymentMethod:data.get("paymentMethod"), installmentPlan:data.get("installmentPlan"), transactionId:String(data.get("transactionId")||"").trim(), uploads, status:"pending", createdAt:serverTimestamp() };
      await setDoc(doc(db,"applications",applicationId),record);
      await logActivity("admission_submitted", applicationId);
      admissionStep=1; toast(`আবেদন জমা হয়েছে। ID: ${applicationId}`,"success"); location.hash="#student/admission";
    } else if (action === "contact") {
      await addDoc(collection(db,"contacts"),{name:data.get("name"),phone:data.get("phone"),message:data.get("message"),status:"new",createdAt:serverTimestamp()});
      toast("আপনার বার্তা পাঠানো হয়েছে।","success"); form.reset();
    } else if (action === "verify-certificate") {
      const id = String(data.get("certificateId")||"").trim();
      const result = await readDoc("publicCertificateVerifications",id);
      const target = document.getElementById("certificate-result");
      if (!target) return;
      target.innerHTML = result ? `<div class="panel" style="margin-top:16px"><h3>${result.status === "valid" ? "✓ Certificate Valid" : result.status === "revoked" ? "Certificate Revoked" : "Certificate Not Valid"}</h3><p><b>Student:</b> ${esc(result.studentNameMasked || "—")}</p><p><b>Course:</b> ${esc(result.courseName || "—")}</p><p><b>Certificate ID:</b> ${esc(result.id)}</p><p><b>Issue Date:</b> ${dateText(result.issuedAt)}</p>${statusBadge(result.status)}</div>` : `<div class="qr-note" style="margin-top:16px">এই Certificate ID পাওয়া যায়নি। ID সঠিকভাবে লিখুন।</div>`;
    } else if (action === "profile-update") {
      const name=String(data.get("name")||"").trim();const phone=String(data.get("phone")||"").trim();const address=String(data.get("address")||"").trim();
      await updateDoc(doc(db,"users",currentUser.uid),{name,phone,address,updatedAt:serverTimestamp()});
      await updateProfile(currentUser,{displayName:name});currentProfile={...(currentProfile||{}),name,phone,address};toast("Profile update হয়েছে।","success");await render();
    } else if (action === "verify-application") {
      const result=await callFunction("verifyApplication",{applicationId:String(data.get("applicationId")||"").trim()});
      const target=document.getElementById("application-result");
      if(target)target.innerHTML=result.found?`<div class="panel" style="margin-top:16px"><h3>Application Found</h3><p><b>Student:</b> ${esc(result.studentName)}</p><p><b>Course:</b> ${esc(result.courseName)}</p><p><b>Application ID:</b> ${esc(result.applicationId)}</p><p><b>Submitted:</b> ${dateText(result.submittedAt)}</p>${statusBadge(result.status)}</div>`:`<div class="qr-note" style="margin-top:16px">${esc(result.message||"Application not found")}</div>`;
    } else if (action === "ticket") {
      await addDoc(collection(db,"tickets"),{uid:currentUser.uid,subject:data.get("subject"),message:data.get("message"),status:"open",createdAt:serverTimestamp()});
      toast("Support ticket পাঠানো হয়েছে।","success"); form.reset(); await render();
    } else if (action === "admin-course") {
      await addDoc(collection(db,"courses"),{name:data.get("name"),duration:data.get("duration"),fee:Number(data.get("fee")),status:data.get("status"),description:data.get("description"),createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
      await logActivity("course_created",data.get("name")); toast("Course তৈরি হয়েছে।","success"); await render();
    } else if (action === "admin-fee") {
      const baseFee=Number(data.get("baseFee"));const discountValue=Number(data.get("discountValue")||0);const discountType=data.get("discountType");
      if(baseFee<0||discountValue<0)throw new Error("Fee ও discount সঠিকভাবে দিন।");
      let discountAmount=discountType==="fixed"?discountValue:discountType==="percent"?baseFee*discountValue/100:0;
      discountAmount=Math.min(baseFee,Math.max(0,discountAmount));
      const payableAmount=Math.max(0,baseFee-discountAmount);const installmentCount=Math.max(1,Number(data.get("installmentCount")||1));
      const installmentAmount=Number(data.get("installmentAmount")||0)||Math.ceil(payableAmount/installmentCount);
      await addDoc(collection(db,"fees"),{uid:String(data.get("uid")).trim(),courseName:String(data.get("courseName")).trim(),baseFee,discountType,discountValue,discountAmount,payableAmount,paidAmount:0,dueAmount:payableAmount,installmentCount,installmentAmount,dueDate:data.get("dueDate")||"",status:"active",createdAt:serverTimestamp(),createdBy:currentUser.uid});
      await logActivity("fee_assigned",data.get("uid"));toast("Fee structure assign হয়েছে।","success");await render();
    } else if (action === "admin-notice") {
      await addDoc(collection(db,"notices"),{title:data.get("title"),body:data.get("body"),status:data.get("status"),createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
      await logActivity("notice_created",data.get("title")); toast("Notice save হয়েছে।","success"); await render();
    } else if (action === "admin-exam") {
      let questions;
      try { questions=JSON.parse(String(data.get("questionsJson")||"")); } catch { throw new Error("Questions JSON সঠিক নয়।"); }
      if (!Array.isArray(questions) || !questions.length) throw new Error("কমপক্ষে একটি MCQ প্রশ্ন দিতে হবে।");
      const normalized=questions.map((q,i)=>({id:String(q.id||`q${i+1}`).trim(),question:String(q.question||"").trim(),options:Array.isArray(q.options)?q.options.map(v=>String(v).trim()):[],marks:Number(q.marks||1),answer:Number(q.answer)}));
      const ids=normalized.map(q=>q.id);
      if (normalized.some(q=>!q.id||!q.question||q.options.length<2||q.options.some(v=>!v)||!Number.isInteger(q.answer)||q.answer<0||q.answer>=q.options.length||!Number.isInteger(q.marks)||q.marks<1) || new Set(ids).size!==ids.length) throw new Error("প্রতিটি প্রশ্নে আলাদা ID, Question, 2+ Options, valid answer index ও পূর্ণসংখ্যা Marks দিন।");
      const questionTotal=normalized.reduce((sum,q)=>sum+q.marks,0);
      const enteredTotal=Number(data.get("totalMarks"));
      if (!Number.isInteger(enteredTotal) || enteredTotal !== questionTotal) throw new Error(`পূর্ণমান ${questionTotal} হওয়া উচিত (প্রশ্নগুলোর Marks-এর যোগফল)।`);
      const durationMinutes=Number(data.get("durationMinutes"));
      if (!Number.isInteger(durationMinutes) || durationMinutes<1 || durationMinutes>360) throw new Error("পরীক্ষার সময় ১ থেকে ৩৬০ মিনিটের মধ্যে দিন।");
      const examRef=await addDoc(collection(db,"exams"),{title:String(data.get("title")||"").trim(),durationMinutes,totalMarks:questionTotal,status:data.get("status"),createdBy:currentUser.uid,createdAt:serverTimestamp()});
      await setDoc(doc(db,"examPapers",examRef.id),{questions:normalized.map(({answer,...q})=>q)});
      await setDoc(doc(db,"examKeys",examRef.id),{answers:Object.fromEntries(normalized.map(q=>[q.id,{answer:q.answer,marks:q.marks}]))});
      await logActivity("exam_created",examRef.id); toast("Exam তৈরি হয়েছে।","success"); await render();
    } else if (action === "admin-certificate") {
      const result=await callFunction("issueCertificate",{uid:data.get("uid"),courseName:data.get("courseName"),type:data.get("type"),studentName:data.get("studentName")||""});
      await logActivity("certificate_issued",result.certificateId); toast(`Certificate issue হয়েছে: ${result.certificateId}`,"success"); await render();
    } else if (action === "admin-staff") {
      if (currentClaims.role !== "superadmin") throw new Error("শুধু Super Admin Staff permission দিতে পারবেন।");
      const permissions=String(data.get("permissions")||"").split(",").map(s=>s.trim()).filter(Boolean);
      const result=await callFunction("setStaffAccess",{uid:data.get("uid"),permissions});
      await logActivity("staff_permissions_updated",data.get("uid")); toast(result.message || "Staff Permission Updated", "success"); await render();
    } else if (action === "exam-submit") {
      const examId=form.dataset.examId;
      const attemptId=form.dataset.attemptId;
      const answers={};
      for (const [key,value] of data.entries()) if (String(key).startsWith("q_")) answers[String(key).slice(2)]=Number(value);
      const result=await callFunction("submitExam",{examId,attemptId,answers});
      toast(`পরীক্ষা জমা হয়েছে। Score: ${result.score}/${result.totalMarks}`,"success"); location.hash="#student/results";
    } else if (action === "student-payment") {
      const amount=Number(data.get("amount"));
      if (!Number.isFinite(amount)||amount<=0) throw new Error("সঠিক Amount দিন।");
      await addDoc(collection(db,"payments"),{uid:currentUser.uid,feeId:String(data.get("feeId")||""),amount,method:data.get("method"),transactionId:String(data.get("transactionId")||"").trim(),note:String(data.get("note")||""),status:"pending",createdAt:serverTimestamp()});
      toast("Payment submission জমা হয়েছে। Admin যাচাই করবেন।","success"); location.hash="#student/payments";
    }
  } catch (error) {
    console.error(error);
    toast(friendlyError(error),"error");
  } finally {
    if (btn && btn.isConnected) { btn.disabled=false; btn.textContent=btn.dataset.originalText || "Submit"; }
  }
}
function friendlyError(error) {
  const code=error?.code || "";
  const messages={"auth/email-already-in-use":"এই Email দিয়ে Account আগে থেকেই আছে।","auth/invalid-credential":"Email অথবা Password সঠিক নয়।","auth/weak-password":"আরও শক্তিশালী Password দিন।","auth/too-many-requests":"অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর চেষ্টা করুন।","permission-denied":"এই কাজের অনুমতি নেই। Firebase Rules / Admin Permission যাচাই করুন।","storage/unauthorized":"ডকুমেন্ট Upload করার Storage Permission নেই।"};
  return messages[code] || error?.message || "একটি অজানা সমস্যা হয়েছে।";
}

async function handleClick(event) {
  const control=event.target.closest("[data-action]");
  if (!control) return;
  const action=control.dataset.action;
  try {
    if (action === "toggle-menu") document.getElementById("main-nav")?.classList.toggle("open");
    else if (action === "toggle-language") { currentLang=currentLang === "bn" ? "en" : "bn"; localStorage.setItem("alif-lang",currentLang); await render(); toast(currentLang === "en" ? "English navigation selected. Some detailed content is still Bangla." : "ভাষা বাংলা নির্বাচন করা হয়েছে।"); }
    else if (action === "logout") { await signOut(auth); currentUser=null;currentProfile=null;currentClaims={};location.hash="#home";toast("Logout হয়েছে।","success"); }
    else if (action === "admin-menu") document.getElementById("admin-sidebar")?.classList.toggle("open");
    else if (action === "admission-next") {
      const form=document.getElementById("admission-form");
      const current=form?.querySelector(`[data-step="${admissionStep}"]`);
      const fields=[...current.querySelectorAll("input,select,textarea")];
      const invalid=fields.find(f=>!f.checkValidity());
      if(invalid){invalid.reportValidity();return;}
      admissionStep=Math.min(5,admissionStep+1);
      updateAdmissionStep();
    } else if (action === "admission-prev") { admissionStep=Math.max(1,admissionStep-1);updateAdmissionStep(); }
    else if (action === "new-payment") {
      appRoot.querySelector(".portal-main")?.insertAdjacentHTML("beforeend",`<div class="panel" id="payment-form-panel" style="margin-top:16px"><form data-form="student-payment"><h3>Submit Payment</h3><div class="form-grid"><div class="field"><label>Fee / Course</label><select name="feeId"><option value="">Select Fee (optional)</option>${currentFees.map(f=>`<option value="${esc(f.id)}">${esc(f.courseName||f.courseId)} — Due ${money(f.dueAmount)}</option>`).join("")}</select></div><div class="field"><label>Amount (৳)</label><input name="amount" type="number" min="1" required></div><div class="field"><label>Method</label><select name="method"><option value="bkash">bKash Personal</option><option value="nagad">Nagad Personal</option><option value="rocket">Rocket Personal</option><option value="cash">Cash</option></select></div><div class="field"><label>Transaction ID</label><input name="transactionId" placeholder="Cash হলে খালি রাখুন"></div><div class="field"><label>Note</label><input name="note"></div></div><div class="qr-note">Personal payment number: <b>${BUSINESS.payment}</b>. Manual verification applies.</div><div class="form-actions"><button class="btn btn-dark">Submit Payment</button></div></form></div>`);
      document.getElementById("payment-form-panel")?.scrollIntoView({behavior:"smooth"});
    } else if (action === "open-exam") location.hash=`#student/exam/${control.dataset.id}`;
    else if (action === "decide-application") {
      const decision=control.dataset.decision;
      const result=await callFunction("decideApplication",{applicationId:control.dataset.id,decision});
      await logActivity(`application_${decision}`,control.dataset.id);toast(result.message || "Application updated","success");await render();
    } else if (action === "review-payment") {
      const result=await callFunction("reviewPayment",{paymentId:control.dataset.id,decision:control.dataset.decision});
      await logActivity("payment_reviewed",control.dataset.id);toast(result.message || "Payment updated","success");await render();
    } else if (action === "publish-result") {
      await updateDoc(doc(db,"results",control.dataset.id),{status:"published",publishedBy:currentUser.uid,publishedAt:serverTimestamp()});
      await logActivity("result_published",control.dataset.id);toast("পরীক্ষার ফলাফল প্রকাশ করা হয়েছে।","success");await render();
    } else if (action === "revoke-certificate") {
      const reason=prompt("Revocation reason লিখুন:");if(!reason)return;
      await callFunction("revokeCertificate",{certificateId:control.dataset.id,reason});await logActivity("certificate_revoked",control.dataset.id);toast("Certificate revoke করা হয়েছে।","success");await render();
    } else if (action === "toggle-record") {
      await updateDoc(doc(db,control.dataset.collection,control.dataset.id),{status:control.dataset.status,updatedAt:serverTimestamp()});await logActivity("record_status_changed",`${control.dataset.collection}/${control.dataset.id}`);toast("Status updated","success");await render();
    } else if (action === "delete-record") {
      if(!confirm("এই রেকর্ডটি Delete করতে চান?"))return;
      await deleteDoc(doc(db,control.dataset.collection,control.dataset.id));await logActivity("record_deleted",`${control.dataset.collection}/${control.dataset.id}`);toast("Record deleted","success");await render();
    } else if (action === "close-ticket") {
      await updateDoc(doc(db,"tickets",control.dataset.id),{status:"closed",updatedAt:serverTimestamp()});toast("Ticket closed","success");await render();
    } else if (action === "application-docs") {
      const application=await readDoc("applications",control.dataset.id);
      if(!application)throw new Error("Application not found.");
      const files=Object.values(application.uploads||{});
      const links=await Promise.all(files.map(async f=>({name:f.name,url:await getDownloadURL(ref(storage,f.path))})));
      const win=window.open("","_blank","width=700,height=600");
      if(!win)throw new Error("Pop-up blocked. Allow pop-ups and retry.");
      win.document.write(`<h2>Application Documents</h2>${links.length?links.map(f=>`<p><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.name)} — Open / Download</a></p>`).join(""):"<p>No files uploaded.</p>"}`);win.document.close();
    } else if (action === "print-application") {
      const application=await readDoc("applications",control.dataset.id);if(application)printDocument("Admission Application",applicationHtml(application));
    } else if (action === "print-invoice") {
      const invoice=await readDoc("invoices",control.dataset.id);if(invoice)printDocument("Invoice",invoiceHtml(invoice));
    } else if (action === "print-certificate") {
      const cert=await readDoc("certificates",control.dataset.id);if(cert)printDocument("Certificate",certificateHtml(cert));
    }
  } catch(error){console.error(error);toast(friendlyError(error),"error");}
}
function updateAdmissionStep() {
  const form=document.getElementById("admission-form");
  if(!form)return;
  form.querySelectorAll(".form-step").forEach(el=>el.classList.toggle("hidden",Number(el.dataset.step)!==admissionStep));
  form.querySelectorAll(".stepper .step").forEach((el,index)=>{
    el.classList.toggle("active",index+1===admissionStep);
    el.classList.toggle("done",index+1<admissionStep);
  });
  const actions=form.querySelector(".form-actions");
  if(actions){
    const prev=actions.querySelector('[data-action="admission-prev"]');
    if(prev)prev.classList.toggle("hidden",admissionStep===1);
    let next=actions.querySelector('[data-action="admission-next"]');
    let submit=actions.querySelector('button[type="submit"]');
    if(admissionStep===5){if(next)next.remove();if(!submit){submit=document.createElement("button");submit.type="submit";submit.className="btn btn-gold";submit.textContent="আবেদন জমা দিন";actions.appendChild(submit);}}
    else {if(submit)submit.remove();if(!next){next=document.createElement("button");next.type="button";next.className="btn btn-dark";next.dataset.action="admission-next";next.textContent="পরের ধাপ →";actions.appendChild(next);}}
  }
  form.querySelector(`[data-step="${admissionStep}"] input, [data-step="${admissionStep}"] select`)?.focus();
}
function startExamTimer() {
  if(examTimer)clearInterval(examTimer);
  const form=document.querySelector('form[data-form="exam-submit"]');
  if(!form)return;
  let seconds=Math.max(1,Number(form.dataset.remaining||Number(form.dataset.duration||30)*60));
  const output=document.getElementById("exam-countdown");
  const tick=()=>{
    if(!output)return;
    const mm=String(Math.floor(seconds/60)).padStart(2,"0");
    const ss=String(seconds%60).padStart(2,"0");
    output.textContent=`সময় বাকি: ${mm}:${ss}`;
    if(seconds<=0){clearInterval(examTimer);toast("সময় শেষ। পরীক্ষা Submit করা হচ্ছে।","info");form.requestSubmit();return;}
    seconds-=1;
  };
  tick();examTimer=setInterval(tick,1000);
}
function invoiceHtml(i) { return `<div class="print-area"><div style="text-align:center"><h1>${esc(BUSINESS.name)}</h1><p>${esc(BUSINESS.address)} · ${BUSINESS.phone}</p><h2>PAYMENT INVOICE</h2></div><hr><p><b>Invoice No:</b> ${esc(i.invoiceNo||i.id)}</p><p><b>Student UID:</b> ${esc(i.uid)}</p><p><b>Date:</b> ${dateText(i.createdAt)}</p><hr><h2>Amount: ${money(i.amount)}</h2><p>Status: ${esc(i.status||"Paid")}</p><p style="margin-top:60px">Authorized Signature __________________</p></div>`; }
function applicationHtml(a) { const link=`${location.origin}${location.pathname}#application-verify?id=${encodeURIComponent(a.id)}`; const approved=a.status==="approved"; return `<div class="print-area"><div style="text-align:center"><h1>${esc(BUSINESS.name)}</h1><p>${esc(BUSINESS.address)} · ${BUSINESS.phone}</p><h2>${approved?"ADMISSION CONFIRMATION":"ADMISSION APPLICATION"}</h2></div><hr><p><b>Application ID:</b> ${esc(a.id)}</p><p><b>Student Name:</b> ${esc(a.studentName||a.name)}</p>${approved?`<p><b>Student ID:</b> ${esc(a.studentId||"Assigned by Admin")}</p>`:""}<p><b>Course:</b> ${esc(a.courseName||a.courseId)}</p><p><b>SSC Board / Roll:</b> ${esc(a.board)} / ${esc(a.sscRoll)}</p><p><b>Registration / Passing Year:</b> ${esc(a.sscRegistration)} / ${esc(a.passingYear)}</p><p><b>Phone:</b> ${esc(a.phone)}</p><p><b>Address:</b> ${esc(a.address)}</p><p><b>Submitted:</b> ${dateText(a.createdAt)}</p><p><b>Status:</b> ${esc(statusLabel(a.status))}</p><div id="qr-code" data-qr="${esc(link)}" style="margin:25px auto;width:130px;height:130px"></div><p style="text-align:center;font-size:11px">Scan QR or visit Application Verification page.</p><p style="text-align:center;font-size:10px">${esc(link)}</p></div>`; }
function certificateHtml(c) { const link=`${location.origin}${location.pathname}#verify?id=${encodeURIComponent(c.id)}`; return `<div class="print-area" style="text-align:center;border:10px double #b9964e;padding:45px;min-height:600px"><p style="letter-spacing:5px;color:#a17d36">ALIF IT CENTER & ONLINE POINT</p><h1 style="font-size:42px;color:#102d4d">CERTIFICATE</h1><p>This is to certify that</p><h2 style="font-size:30px">${esc(c.studentName||"Student")}</h2><p>has successfully completed</p><h2>${esc(c.courseName||c.type)}</h2><p>Certificate ID: ${esc(c.id)}</p><p>Issue Date: ${dateText(c.issuedAt)}</p><div id="qr-code" data-qr="${esc(link)}" style="margin:25px auto;width:130px;height:130px"></div><p style="font-size:10px">Scan QR for online verification · ${esc(link)}</p><p style="margin-top:45px">Authorized Signature</p></div>`; }
function printDocument(title, html) {
  const win=window.open("","_blank","width=900,height=700");
  if(!win){toast("Pop-up blocked. Browser pop-up allow করে আবার চেষ্টা করুন।","error");return;}
  win.document.write(`<!doctype html><html><head><title>${esc(title)}</title><style>body{font-family:Arial,sans-serif;padding:35px;color:#18283d}h1,h2{text-align:inherit}p{line-height:1.7}@media print{body{padding:15px}}</style><script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"><\/script></head><body>${html}<script>window.onload=()=>{const node=document.getElementById('qr-code');if(node&&window.QRCode){const link=node.dataset.qr||location.href;new QRCode(node,{text:link,width:130,height:130});}setTimeout(()=>window.print(),600)};<\/script></body></html>`);win.document.close();
}

appRoot.addEventListener("submit",handleSubmit);
appRoot.addEventListener("click",handleClick);
window.addEventListener("hashchange",()=>{admissionStep=1;render();});

if (firebaseReady && auth) {
  // Listen to token changes (not only sign-in state changes) so refreshed custom claims are applied.
  onIdTokenChanged(auth, async (user) => {
    currentUser = user;
    currentProfile = null;
    currentClaims = {};
    if (user) {
      try {
        const token = await user.getIdTokenResult();
        currentClaims = token.claims || {};
      } catch (error) {
        console.warn("Could not read Firebase ID token claims", error);
      }
      try {
        currentProfile = await readDoc("users", user.uid);
      } catch (error) {
        // Keep authentication and verified custom claims even if the optional profile document is unavailable.
        console.warn("Profile load failed; auth session remains available.", error);
      }
    }
    render();
  });
} else {
  render();
}
