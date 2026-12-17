# LearnHub Backend

> Express + TypeScript + MongoDB + Better Auth + Stripe backend API for **LearnHub**, a learning management system (LMS).

## 1. Project Overview

LearnHub connects **students**, **teachers**, and **administrators**:

- **Students** browse/search/filter published courses, save courses to a wishlist, purchase courses via Stripe Checkout, access enrolled course lessons & lectures, track lesson progress, leave course reviews, and view their student dashboard.
- **Teachers** apply for teacher approval and, once **approved by an admin**, create and publish courses, manage sections, post lessons & lectures, and view their teacher dashboard.
- **Admins** manage users (search, filter, suspend/reactivate), approve/reject teacher applications, manage categories, review pending courses, and view all orders, enrollments, and platform metrics.

> **Scope Note:** Quizzes, quiz attempts, assignments, assignment submissions, grading, free lessons/courses, video/media uploads, course Q&A, discussions/replies, announcements, notifications, reports, and audit logs are excluded from the current MVP and planned for a future full-stack upgrade.

## 2. Tech Stack

- **Runtime:** Node.js (ESM)
- **Framework:** Express.js v5
- **Language:** TypeScript (`NodeNext`)
- **Database:** MongoDB Native Driver (`mongodb`) with automatic startup indexes
- **Authentication:** Better Auth (`@better-auth/mongo-adapter`)
- **Payments:** Stripe Checkout & Webhooks
- **Validation:** Zod v4
- **Security & Middleware:** Helmet, CORS, Morgan

## 3. Getting Started

### Prerequisites

- Node.js 20+
- MongoDB database
- Stripe account / test keys & webhook secret

### Environment Variables

Create a `.env` file in the project root with the following variables (validated at startup by [src/config/env.ts](src/config/env.ts)):

```env
NODE_ENV=development
PORT=5000

FRONTEND_URL=http://localhost:3000
# Optional comma-separated extra frontend origins for production/previews
# ALLOWED_ORIGINS=https://www.yourdomain.com,https://preview.yourdomain.com

MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<options>
DB_NAME=learnhub

BETTER_AUTH_URL=http://localhost:5000
BETTER_AUTH_SECRET=<at-least-32-character-secret>

STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_SUCCESS_URL=http://localhost:3000/payment/success
STRIPE_CANCEL_URL=http://localhost:3000/payment/cancel
STRIPE_CURRENCY=usd
```

### Scripts

- `npm run dev` — Start development server with `tsx watch index.ts`
- `npm run build` — Compile TypeScript to `dist/`
- `npm start` — Run compiled build (`node dist/index.js`)
- `npm run typecheck` — Run `tsc --noEmit`

## 4. Folder Structure

```text
learnhub-backend/
├── index.ts
├── package.json
├── tsconfig.json
├── .env
└── src/
    ├── config/
    │   ├── db.ts
    │   ├── env.ts
    │   ├── payment.webhook.ts
    │   └── stripe.ts
    ├── controllers/
    │   ├── admin-user.controller.ts
    │   ├── category.controller.ts
    │   ├── course.controller.ts
    │   ├── dashboard.controller.ts
    │   ├── enrollment.controller.ts
    │   ├── lesson-progress.controller.ts
    │   ├── lessons.controller.ts
    │   ├── order.controller.ts
    │   ├── payment.controller.ts
    │   ├── review.controller.ts
    │   ├── section.controller.ts
    │   ├── teacher-profile.controller.ts
    │   ├── teacher.application.controller.ts
    │   ├── user.controller.ts
    │   └── wishlist.controller.ts
    ├── lib/
    │   └── auth.ts
    ├── middlewares/
    │   ├── approved-teacher.middleware.ts
    │   ├── auth.middleware.ts
    │   ├── global-error.middleware.ts
    │   ├── not-found.middleware.ts
    │   └── role.middleware.ts
    ├── routes/
    │   ├── admin-user.route.ts
    │   ├── category.route.ts
    │   ├── course.route.ts
    │   ├── dashboard.route.ts
    │   ├── enrollment.route.ts
    │   ├── lesson-progress.route.ts
    │   ├── lesson.route.ts
    │   ├── order.route.ts
    │   ├── payment.route.ts
    │   ├── payment.webhook.route.ts
    │   ├── review.route.ts
    │   ├── section.route.ts
    │   ├── teacher-application.route.ts
    │   ├── teacher-profile.route.ts
    │   ├── user.route.ts
    │   └── wishlist.route.ts
    ├── types/
    │   ├── category.type.ts
    │   ├── course.type.ts
    │   ├── dashboard.type.ts
    │   ├── enrollment.type.ts
    │   ├── lesson-progress.type.ts
    │   ├── lesson.type.ts
    │   ├── order.type.ts
    │   ├── payment.type.ts
    │   ├── review.type.ts
    │   ├── section.type.ts
    │   ├── stripe-event.type.ts
    │   ├── teacher-profile.type.ts
    │   ├── teacher.application.type.ts
    │   ├── user.type.ts
    │   └── wishlist.type.ts
    ├── utils/
    │   ├── api-response.ts
    │   ├── app-error.ts
    │   ├── course-lessons.ts
    │   ├── object-id.ts
    │   ├── pagination.ts
    │   ├── payment-settlement.ts
    │   └── regex.ts
    └── validations/
        ├── admin-user.validation.ts
        ├── category.validation.ts
        ├── course-query.validation.ts
        ├── course.validator.ts
        ├── enrollment.validation.ts
        ├── lesson-progress.validation.ts
        ├── lesson.validation.ts
        ├── order.validation.ts
        ├── payment.validation.ts
        ├── review.validation.ts
        ├── section.validation.ts
        ├── teacher-application.validation.ts
        ├── teacher-profile.validation.ts
        ├── user.validation.ts
        └── wishlist.validation.ts
```

## 5. Roles & Authorization Rules

| Capability | Student | Teacher | Admin |
| :--- | :---: | :---: | :---: |
| Update own profile | Yes | Yes | Yes |
| Browse/search/filter published courses & categories | Yes | Yes | Yes |
| Apply for teacher approval | Yes | — | — |
| Approve/reject teacher applications | No | No | Yes |
| Create/manage courses, sections & lessons | No | Approved (own) | — |
| Approve/reject pending courses | No | No | Yes |
| Manage categories & platform users | No | No | Yes |
| Purchase courses (Stripe Checkout) | Yes | No | No |
| Access enrolled lessons, progress, reviews & wishlist | Yes | — | — |
| View role dashboard | Student | Approved Teacher | Admin |

- **Account Status Enforcement:** `authenticate` rejects non-active accounts (`status !== "active"`) with HTTP `403`, Better Auth `databaseHooks` block session creation for suspended/inactive users at sign-in, and suspending a user immediately revokes their active sessions. Admin accounts cannot be suspended.
- **Teacher Approval:** A user must have `status: "active"`, `role: "teacher"`, and `teacherApprovalStatus: "approved"` (enforced by `requireApprovedTeacher`) to create/manage courses, sections, and lessons or access the teacher dashboard. Teacher promotion happens only through admin review of a pending teacher application.
- **Course Ownership:** Teachers can only modify courses, sections, and lessons they own (`teacherId === req.user.id`), and sections/lessons can only be modified while the course status is `draft` or `rejected`.
- **Server-Side Pricing & Payment Verification:** Checkout amounts (`Math.round(course.price * 100)`, stored in the smallest currency unit) are computed server-side from `course.price`, never from the client. Orders, payments, and enrollments are updated atomically via MongoDB transactions (`withTransaction` in [src/config/db.ts](src/config/db.ts)) using shared settlement helpers ([src/utils/payment-settlement.ts](src/utils/payment-settlement.ts)), stale pending checkouts are safely superseded, Stripe webhook events are deduplicated via `stripeEvents(eventId)` after signature verification (`stripe-signature`), and pending checkout sessions are also reconciled against Stripe when students refresh `/enrollments/my`, `/orders/my`, or `/payments/my`.

## 6. MongoDB Collections & Indexes

### Collections

| Collection | Main Fields / Purpose |
| :--- | :--- |
| `user` | Better Auth user identity (`name`, `email`, `image`, `phone`) + `role` (`student` \| `teacher` \| `admin`), `status` (`active` \| `suspended`), `teacherApprovalStatus` (`not_applied` \| `pending` \| `approved` \| `rejected`) |
| `session` | Better Auth sessions |
| `account` | Better Auth linked accounts / credentials |
| `verification` | Better Auth verification records |
| `teacherApplications` | `userId`, `bio`, `expertise`, `experienceYears`, `qualifications`, `status`, `reviewedBy`, `reviewedAt`, `rejectionReason`, timestamps |
| `teacherProfiles` | `userId`, `headline`, `bio`, `expertise`, `experienceYears`, `qualifications`, `socialLinks`, `status` (`draft` \| `pending` \| `approved` \| `rejected`), `rejectionReason`, `reviewedBy`, `reviewedAt`, timestamps |
| `categories` | `name`, `slug`, `description`, `status` (`active` \| `inactive`), `isDeleted`, timestamps |
| `courses` | `teacherId`, `categoryId`, `title`, `slug`, `subtitle`, `description`, `thumbnail`, `language`, `level`, `requirements`, `learningOutcomes`, `price`, `currency`, `duration`, `status`, `rejectionReason`, `reviewedBy`, `reviewedAt`, `publishedAt`, `isDeleted`, timestamps |
| `sections` | `courseId`, `teacherId`, `title`, `description`, `order`, `isDeleted`, timestamps |
| `lessons` | `courseId`, `sectionId`, `teacherId`, `title`, `type` (`lesson` \| `lecture`), `description`, `content`, `duration`, `order`, `isDeleted`, timestamps |
| `orders` | `studentId`, `courseId`, `amount`, `currency`, `status` (`pending` \| `completed` \| `failed` \| `refunded`), timestamps |
| `payments` | `orderId`, `studentId`, `courseId`, `amount`, `currency`, `provider` (`stripe`), `status` (`pending` \| `succeeded` \| `failed` \| `refunded`), `stripeCheckoutSessionId`, `stripePaymentIntentId`, `failureReason`, `refundedAt`, timestamps |
| `stripeEvents` | `eventId`, `type`, `status` (`processing` \| `processed` \| `failed` \| `ignored`), `failureReason`, `processedAt`, timestamps |
| `enrollments` | `studentId`, `courseId`, `orderId`, `paymentId`, `status` (`active` \| `refunded`), `enrolledAt`, timestamps |
| `lessonProgress` | `studentId`, `courseId`, `sectionId`, `lessonId`, `isCompleted`, `completedAt`, timestamps |
| `reviews` | `studentId`, `courseId`, `rating`, `comment`, `isDeleted`, timestamps |
| `wishlists` | `studentId`, `courseId`, `createdAt` |

### Startup Indexes ([src/config/db.ts](src/config/db.ts))

- Unique indexes: `teacherProfiles(userId)`, `reviews(studentId, courseId)`, `wishlists(studentId, courseId)`, `lessonProgress(studentId, lessonId)`, `stripeEvents(eventId)`
- Partial unique indexes: `courses(slug)` and `categories(slug)` where `slug` is a string; `enrollments(studentId, courseId)` where `studentId` is a string; `teacherApplications(userId)` where `status: "pending"`; `orders(studentId, courseId)` and `payments(studentId, courseId)` where `status: "pending"`; and `payments(stripeCheckoutSessionId)` where `stripeCheckoutSessionId` is a string
- Query indexes: `user(role, status, createdAt)`, `user(status, createdAt)`, `teacherApplications(status, createdAt)`, `teacherProfiles(status, createdAt)`, `categories(isDeleted, status, createdAt)`, `courses(status, isDeleted, createdAt)`, `courses(status, isDeleted, categoryId, createdAt)`, `courses(status, isDeleted, price)`, `courses(teacherId, isDeleted, status, createdAt)`, `courses(isDeleted, createdAt)`, `sections(courseId, isDeleted, order)`, `lessons(courseId, sectionId, isDeleted, order)`, `orders(studentId, status, createdAt)`, `orders(status, createdAt)`, `payments(studentId, status, createdAt)`, `payments(status, createdAt)`, `enrollments(studentId, status, enrolledAt)`, `enrollments(courseId, status)`, `reviews(courseId, isDeleted, createdAt)`, `reviews(courseId, isDeleted, rating, createdAt)`, `wishlists(studentId, createdAt)`, `lessonProgress(studentId, courseId, isCompleted)`

## 7. Implemented API Endpoints

Base API prefix: `/api/v1` (Better Auth runs under `/api/auth`).

> **Pagination & Query Defaults:** Paginated endpoints accept `page` (default `1`) and `limit` (default `10`, max `100`), treat empty strings or `"all"` filter values as unset, ignore unknown query parameters, and return `pagination: { total, page, limit, totalPages, hasNextPage, hasPreviousPage }`.

### Authentication (`/api/auth`)

- Handled by Better Auth via `app.all("/api/auth/*splat", toNodeHandler(auth))` mounted before `express.json()`.
- Express sets `app.set("trust proxy", 1)` for reverse-proxy HTTPS deployments, and Better Auth configures cross-site cookies (`sameSite: "none"`, `secure: true`) when `NODE_ENV=production` and `BETTER_AUTH_URL` uses `https://` (`sameSite: "lax"` locally).

### Users (`/api/v1/users`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `PATCH` | `/users/me` | Authenticated | Update current user's `name`, `image`, or `phone` |

### Admin Users (`/api/v1/admin/users`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/admin/users` | Admin | Search, filter (`role`, `status`), and paginate users |
| `GET` | `/admin/users/:userId` | Admin | Get user details |
| `PATCH` | `/admin/users/:userId/status` | Admin | Suspend or reactivate user |

### Teacher Applications (`/api/v1/teacher-applications`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/teacher-applications` | Authenticated student | Submit teacher application |
| `GET` | `/teacher-applications` | Admin | Filter (`status`) and paginate teacher applications |
| `PATCH` | `/teacher-applications/:applicationId/review` | Admin | Approve or reject application |

### Teacher Profiles (`/api/v1/teacher-profiles`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/teacher-profiles/me` | Approved teacher | Get own teacher profile |
| `POST` | `/teacher-profiles/me` | Approved teacher | Create own draft teacher profile |
| `PATCH` | `/teacher-profiles/me` | Approved teacher | Update own teacher profile |
| `PATCH` | `/teacher-profiles/me/submit` | Approved teacher | Submit teacher profile for admin approval |
| `GET` | `/teacher-profiles/admin/all` | Admin | Search, filter (`status`), and paginate all teacher profiles |
| `GET` | `/teacher-profiles/admin/:identifier` | Admin | View any teacher profile by profile ID or user ID |
| `PATCH` | `/teacher-profiles/:profileId/review` | Admin | Approve or reject pending teacher profile |
| `GET` | `/teacher-profiles` | Public / Student | Search and paginate approved teacher profiles |
| `GET` | `/teacher-profiles/:identifier` | Public / Student | Visit an approved teacher profile and their published courses |

### Categories (`/api/v1/categories`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/categories` | Public | Filter (`status`: `active` \| `inactive` \| `all`) and paginate categories |
| `POST` | `/categories` | Admin | Create category |
| `PATCH` | `/categories/:categoryId` | Admin | Update category |
| `PATCH` | `/categories/:categoryId/status` | Admin | Activate/deactivate category |
| `PATCH` | `/categories/:categoryId/restore` | Admin | Restore soft-deleted category |
| `DELETE` | `/categories/:categoryId` | Admin | Soft-delete category |

### Courses (`/api/v1/courses`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/courses` | Public | Search, filter (`categoryId`, `level`, `minPrice`, `maxPrice`), sort, and paginate published courses |
| `GET` | `/courses/my` | Approved teacher | Search, filter (`status`, `categoryId`), sort, and paginate own courses |
| `GET` | `/courses/admin/pending` | Admin | Paginate pending courses for review |
| `GET` | `/courses/admin/all` | Admin | Search, filter (`status`, `categoryId`), sort, and paginate all courses |
| `GET` | `/courses/:slug` | Public | Get published course by slug |
| `POST` | `/courses` | Approved teacher | Create draft course |
| `PATCH` | `/courses/:courseId` | Approved owner | Update draft/rejected course |
| `PATCH` | `/courses/:courseId/submit` | Approved owner | Submit course for admin review |
| `PATCH` | `/courses/:courseId/review` | Admin | Approve or reject pending course |
| `PATCH` | `/courses/:courseId/publish` | Approved owner | Publish approved course |
| `PATCH` | `/courses/:courseId/archive` | Approved owner | Archive published course |
| `DELETE` | `/courses/:courseId` | Approved owner | Soft-delete draft/rejected/archived course |
| `PATCH` | `/courses/:courseId/restore` | Approved owner | Restore soft-deleted course |

### Sections (`/api/v1/sections`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/sections/course/:courseId` | Public | List sections for a published course |
| `POST` | `/sections/:courseId` | Approved owner | Create section in draft/rejected course |
| `PATCH` | `/sections/:sectionId` | Approved owner | Update section |
| `DELETE` | `/sections/:sectionId` | Approved owner | Soft-delete section |
| `PATCH` | `/sections/:sectionId/restore` | Approved owner | Restore soft-deleted section |

### Lessons & Lectures (`/api/v1/lessons`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/lessons/section/:sectionId` | Approved owner | Post lesson or lecture in draft/rejected course |
| `GET` | `/lessons/section/:sectionId` | Approved owner | List section lessons/lectures while editing |
| `GET` | `/lessons/course/:courseId` | Enrolled student | Get all sections and lessons/lectures for an enrolled course |
| `GET` | `/lessons/learning/section/:sectionId` | Enrolled student / owner / admin | Get lessons/lectures in a section |
| `GET` | `/lessons/learning/:lessonId` | Enrolled student / owner / admin | Get single lesson/lecture details |
| `PATCH` | `/lessons/:lessonId` | Approved owner | Update lesson or lecture |
| `DELETE` | `/lessons/:lessonId` | Approved owner | Soft-delete lesson or lecture |
| `PATCH` | `/lessons/:lessonId/restore` | Approved owner | Restore soft-deleted lesson or lecture |

### Orders (`/api/v1/orders`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/orders/my` | Student | Filter (`status`) and paginate own orders |
| `GET` | `/orders/admin/all` | Admin | Filter (`status`) and paginate all orders |

### Payments & Stripe Webhook (`/api/v1/payments`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/payments/checkout` | Student | Create Stripe Checkout session for a published course |
| `GET` | `/payments/my` | Student | Filter (`status`) and paginate own payment history |
| `GET` | `/payments/admin/all` | Admin | Filter (`status`) and paginate all payments |
| `POST` | `/payments/stripe/webhook` | Stripe Webhook | Verify signature, update payment/order, and enroll student |

### Enrollments (`/api/v1/enrollments`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/enrollments/my` | Student | Filter (`status`) and paginate own enrollments |
| `GET` | `/enrollments/admin/all` | Admin | Filter (`status`) and paginate all enrollments |

### Lesson Progress (`/api/v1/lesson-progress`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `PATCH` | `/lesson-progress/:lessonId` | Student | Mark a lesson completed or incomplete |
| `GET` | `/lesson-progress/course/:courseId` | Student | Get completion percentage and completed lesson IDs |

### Reviews (`/api/v1/reviews`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/reviews/course/:courseId` | Public | Sort (`newest`, `oldest`, `highest-rating`, `lowest-rating`) and paginate course reviews |
| `POST` | `/reviews/course/:courseId` | Enrolled student | Create a course review |
| `PATCH` | `/reviews/:reviewId` | Student (owner) | Update own review |
| `DELETE` | `/reviews/:reviewId` | Student (owner) | Soft-delete own review |

### Wishlists (`/api/v1/wishlists`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/wishlists` | Student | Add published course to wishlist |
| `GET` | `/wishlists/my` | Student | Paginate own active wishlist items |
| `DELETE` | `/wishlists/:courseId` | Student | Remove course from wishlist |

### Dashboards (`/api/v1/dashboard`)

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/dashboard/student` | Student | Enrollment, completed courses, wishlist, and review counts |
| `GET` | `/dashboard/teacher` | Approved teacher | Course status counts and unique enrolled students |
| `GET` | `/dashboard/admin` | Admin | User, course, pending review, order, and revenue metrics (cents) |

## 8. Roadmap & Upcoming Work

- **Next MVP additions:** `/health` check endpoint, rate limiting on auth/payment endpoints, and integration tests.
- **Future Full-Stack Upgrade:** quizzes, quiz attempts, assignments, assignment submissions, grading, video/media uploads, course Q&A, discussions and replies, announcements, notifications, reports, audit logs, certificates, and advanced analytics.
