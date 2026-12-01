# Alif IT Center & Online Point — Firebase + GitHub Pages Project

এটি একটি responsive public website, Student Portal এবং Always-Dark Admin Panel-এর সমন্বিত starter project। Public site-এর visual theme Navy Blue + Gold; Admin Panel আলাদা Deep Black / Charcoal + Neon Blue/Purple।

> **গুরুত্বপূর্ণ:** এই ZIP-এ source code, Firebase rules ও Cloud Functions আছে। Firebase Project, Auth, Firestore, Storage, Cloud Functions deploy এবং প্রথম Super Admin সেটআপ না করা পর্যন্ত live data/secure admin workflow চালু হবে না। Firebase Config-এর placeholder নিজে পূরণ করতে হবে। কোনো Password, Service Account JSON বা Private Key ওয়েবসাইটে বা GitHub-এ আপলোড করবেন না।

## 1. Project-এ যা আছে

### Public Website
- Home, About, Services, Courses, Course Details, Online Admission
- Notice Board, Certificate Verification, Application Verification
- Contact, FAQ, Privacy Policy, Terms & Conditions
- WhatsApp contact link এবং responsive layout
- Bangla default; language preference toggle (বর্তমানে navigation-এর English labels এবং কিছু core label বদলায়; সব static content-এর পূর্ণ ইংরেজি অনুবাদ এখনো সম্পূর্ণ নয়)
- SEO meta, sitemap.xml, robots.txt এবং optional Firebase Analytics setup point
- Photo/Video Gallery ও Student Reviews/Ratings রাখা হয়নি

### Admission & Student Portal
- Email/Password registration, login এবং Firebase password-reset email
- 5-step admission form: SSC, personal, course, payment plan, documents
- Auto Application ID, document upload (5 MB/file), application status
- Application PDF print/save এবং public Application ID verification
- Admission approve হলে Cloud Function Student ID তৈরি করে
- Student Dashboard, Profile, admission status, fee/discount, payment history, invoice, exam, results, certificates, notices ও support ticket
- Student password plain text-এ সংরক্ষণ করা হয় না; Firebase Authentication handle করে

### Always-Dark Admin Panel
- Overview dashboard, student listing, admission, course, fee/discount, payment, invoice
- MCQ exam setup, result review & publish, certificate, notice, support, reports, staff permission, activity log, settings
- প্রথমবার Admin-এর Courses page খুললে পাঁচটি নির্ধারিত default course Firestore-এ seed হবে
- Admission approve/reject, payment verify/reject, certificate issue/revoke—server-side callable functions দিয়ে
- Staff custom claims/permissions-এর ভিত্তিতে access
- Mobile, tablet ও desktop responsive layout

### Payment & Certificate
- bKash Personal / Nagad Personal / Rocket Personal: একই নম্বর **01609189836**
- Cash entry / transaction ID submission এবং manual Admin verification
- Verified payment-এ automatic invoice record তৈরি; Print dialog থেকে PDF হিসেবে Save করা যায় (server-side PDF generation নয়)
- Fixed / percentage discount এবং installment fields
- Course Completion ও Merit Certificate, unique ID, QR verification link, print/save PDF
- Certificate public verification-এ minimal information দেখানো হয়

## 2. Firebase Connect করার নিয়ম

1. https://console.firebase.google.com/ এ গিয়ে একটি Project তৈরি করুন।
2. Project Overview থেকে Web App (`</>`) Register করুন।
3. Project settings > Your apps থেকে Firebase Web Config কপি করুন।
4. এই project-এর `firebase-config.js` ফাইল খুলে `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId` এবং Analytics ব্যবহার করলে `measurementId` বসান।
5. Firebase Console > Authentication > Sign-in method থেকে **Email/Password** Enable করুন।
6. Firestore Database তৈরি করুন। শুরুতে Test Mode ব্যবহার করবেন না; নিচের Rules deploy করুন।
7. Storage চালু করুন। Admission upload-এর জন্য Storage Rules-ও deploy করতে হবে।
8. Authentication > Settings > Authorized domains-এ আপনার GitHub Pages domain যোগ করুন, যেমন `YOUR-NAME.github.io`।

Firebase Web Config public হওয়া স্বাভাবিক। নিরাপত্তা Firestore/Storage Rules এবং server-side authorization দিয়ে নিশ্চিত করতে হবে। Web Config-এ কখনো Service Account Key বা private credential দেবেন না।

## 3. GitHub Pages-এ Website Publish

1. GitHub-এ একটি repository তৈরি করুন।
2. ZIP Extract করে project-এর **ভেতরের সব ফাইল** repository-র root-এ upload করুন (ZIP-কে ZIP হিসেবেই রেখে দিলে Website চলবে না)।
3. GitHub repository > Settings > Pages খুলুন।
4. Build and deployment-এ Deploy from a branch নির্বাচন করুন।
5. Branch `main`, folder `/ (root)` নির্বাচন করে Save করুন।
6. GitHub প্রদত্ত `https://username.github.io/repository/` ঠিকানায় Website দেখুন।
7. `sitemap.xml` ও `robots.txt`-এর placeholder URL আপনার আসল GitHub Pages URL দিয়ে বদলে দিন। Custom domain পরে যুক্ত করা যাবে।

**স্থানীয় Preview:** Project folder-এ terminal খুলে Python থাকলে `python -m http.server 8080` চালান; তারপর `http://localhost:8080` খুলুন। `index.html` সরাসরি `file://` দিয়ে খুলবেন না—ES Modules/Firebase import-এর জন্য HTTP server দরকার।

## 4. Firestore ও Storage Security Rules Deploy

Node.js 22 এবং Firebase CLI ইনস্টল করুন:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
```

`firebase use --add` চালিয়ে আপনার Firebase Project নির্বাচন করুন। তারপর project root থেকে:

```bash
firebase deploy --only firestore,storage
```

Firebase Console-এ Authentication, Firestore এবং Storage সক্রিয় আছে নিশ্চিত করুন।

## 5. Cloud Functions Deploy (গুরুত্বপূর্ণ)

Admission approval, payment verification, Student ID creation, certificate issue/revoke, MCQ grading, staff custom claims এবং public application verification-এর মতো privileged operation Cloud Functions-এ রাখা হয়েছে। এগুলো শুধু GitHub Pages দিয়ে করা যায় না।

Cloud Functions deploy করতে Firebase-এর **Blaze (pay-as-you-go)** plan এবং linked Cloud Billing account প্রয়োজন। Functions-এর no-cost monthly usage quota থাকলেও billing account লাগবে এবং quota ছাড়ালে চার্জ হতে পারে। Budget alert ও spend controls সেট করুন। বিস্তারিত: https://firebase.google.com/docs/functions/faq-and-troubleshooting

Project root থেকে চালান:

```bash
cd functions
npm install
cd ..
firebase deploy --only functions
```

Functions `asia-south1` region-এ deploy হবে। Website client-ও একই region-এ callable functions ব্যবহার করে।

## 6. প্রথম Super Admin তৈরি করুন

কোনো account-কে public Register করলেই Admin হয় না। প্রথমে Website-এ আপনার নিজের email দিয়ে Student Account Register করুন। তারপর Firebase Console / Authentication থেকে সেই user-এর UID নয়, **email** নিশ্চিত করুন।

একটি service account key শুধু নিজের নিরাপদ কম্পিউটারে তৈরি করে রাখুন। এটি project folder, GitHub বা ChatGPT-তে upload করবেন না। Local terminal-এ `GOOGLE_APPLICATION_CREDENTIALS` environment variable সেট করে চালান:

```bash
cd functions
FIREBASE_PROJECT_ID=your-project-id \
GOOGLE_APPLICATION_CREDENTIALS=/secure/path/service-account.json \
node set-admin.mjs your-email@example.com
cd ..
```

Windows PowerShell:

```powershell
cd functions
$env:FIREBASE_PROJECT_ID="your-project-id"
$env:GOOGLE_APPLICATION_CREDENTIALS="C:\secure\service-account.json"
node set-admin.mjs your-email@example.com
cd ..
```

তারপর ওই Account থেকে Sign Out করে আবার Sign In করুন এবং `https://your-site/#admin/dashboard` খুলুন। Staff-দের আগে Student Account খুলতে হবে; Super Admin Admin Panel-এর Staff & Roles থেকে UID এবং permission দিতে পারবেন।

## 7. গুরুত্বপূর্ণ Security / Production Notes

- bKash/Nagad/Rocket Personal নম্বরে পাঠানো টাকা Gateway API দিয়ে স্বয়ংক্রিয়ভাবে যাচাই করা হচ্ছে না। Student Transaction ID জমা দেবে; Admin যাচাই করে Paid করবেন।
- Exam answer key `examKeys` collection-এ রাখা হয়; Student Rules দিয়ে ওই collection পড়তে পারবে না। MCQ score Cloud Function-এ হিসাব হয়। Admin ফলাফল Publish করলে Student Portal-এ দেখা যায়। Written/subjective question auto-grade করা হয় না।
- Cloud Function deploy না থাকলে approve, verify, issue certificate, revoke, exam submit এবং staff permission-এর মতো কাজ সফল হবে না।
- PDF generation browser Print dialog ব্যবহার করে: Print > Save as PDF। Browser pop-up block করলে pop-up allow করুন। QR rendering-এর জন্য print window-তে QRCode.js CDN load হয়; নেটওয়ার্ক না থাকলে QR বাদ পড়তে পারে, কিন্তু ID ও verification link লেখা থাকবে।
- SSC result auto-fill/official verification এখানে করা হয়নি। এটি কেবল অনুমোদিত official API/data access বা নিজস্ব lawful dataset থাকলে সংযুক্ত করা যাবে।
- Firebase App Check, email verification, abuse/rate limiting, backup policy, domain/HTTPS, legal privacy review এবং full security test production launch-এর আগে করা উচিত।
- Firebase/Google quotas ও plan সীমা পরিবর্তিত হতে পারে। Usage monitor করুন।
- Google Search Console-এ domain/property verify করে `sitemap.xml` submit করুন। Analytics ব্যবহার করলে Firebase config-এ `measurementId` বসান এবং Google Analytics data collection policy/consent প্রয়োজনীয়তা যাচাই করুন।

## 8. Current Implementation Limits

এই প্রজেক্ট একটি integrated, functional starter implementation; live production deployment নয়। নিচের বিষয়গুলো launch-এর আগে বাস্তব Firebase project-এ end-to-end পরীক্ষা করতে হবে:
- Firestore Rules ও Storage Rules আপনার Firebase Console-এ deploy হয়েছে কি না
- Cloud Functions deploy ও correct region configuration
- Authentication authorized domains
- Mobile device-এ file upload ও print/PDF workflow
- Large dataset-এর জন্য pagination, report aggregation, indexes
- Course edit/delete UI, student account suspend/edit, editable business settings এবং scheduled installment planner এখনো অসম্পূর্ণ
- QR CDN availability এবং custom domain-এর verify URLs
- English translation-এর সব content, institutional fee policy ও certificate eligibility rules

**কোনো live Firebase data বা account এই project-এ আগে থেকে যুক্ত নেই।** প্রথমে test project-এ setup করে sample student, admission, payment, exam এবং certificate দিয়ে পরীক্ষা করুন; এরপর production project ব্যবহার করুন।
