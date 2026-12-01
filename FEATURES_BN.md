# Alif IT Center & Online Point — agreed feature checklist

- [x] Luxury public website layout: Navy Blue + Gold
- [x] Distinct Admin Panel: Always Dark / Neon accent
- [x] Responsive public site, student portal and admin layout
- [x] Home, About, Services, Courses, Course Details, Admission, Notices, Certificate Verify, Contact, FAQ, Privacy, Terms
- [x] WhatsApp contact link
- [x] Student registration, login, password reset
- [x] 5-step admission with SSC, personal, course, payment plan and uploads
- [x] Application ID, PDF/print and online application verification function
- [x] Student Portal: profile, admission, fees, payments, invoices, exams, results, certificates, notices, support
- [x] Admin: dashboard, students, admissions, courses, fees/discounts, payments, invoices, exams, results, certificates, notices, support, reports, staff, activity log
- [x] Manual transaction ID verification for personal bKash/Nagad/Rocket and cash records
- [x] Server-side admission decisions, Student ID, payment approval, invoice creation, MCQ grading; Admin-published results and certificate issuance/revocation
- [x] Role/permission-aware Firestore and Storage security rules
- [x] Optional Analytics setup point, sitemap and robots.txt
- [ ] Full English translation of every page and label
- [ ] Production QA after Firebase config and deployment
- [ ] Institution's exact fee policy, installment dates and certificate eligibility criteria confirmation

Not included by design: Photo & Video Gallery, Student Reviews & Ratings, Attendance, Class Routine, Online Classes.

## Launch-এর আগে পরবর্তী উন্নয়ন

- [ ] Student account-এর edit / suspend / deactivate workflow
- [ ] Course edit ও সম্পূর্ণ CRUD UI
- [ ] Business Settings-এর editable Admin form (এখন `src/app.js`-এ স্থির তথ্য)
- [ ] বড় ডেটাসেটের pagination এবং পূর্ণাঙ্গ financial report aggregation (বর্তমানে সর্বশেষ ৭৫টি রেকর্ডভিত্তিক snapshot)
- [ ] কিস্তির আলাদা schedule, একাধিক due date ও reminder
- [ ] PDF server-side generation (বর্তমানে Browser Print > Save as PDF)
- [ ] SSC official API integration (অনুমোদিত API/data access পাওয়া সাপেক্ষে)
- [ ] Firebase App Check, emulator / end-to-end tests এবং security audit
