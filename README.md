# LearnHub --- Backend Planning

> Backend architecture and implementation blueprint for LearnHub, a
> learning management system (LMS).

## 1. Project Overview

LearnHub connects **students**, **teachers**, and **administrators**.
Students discover courses, purchase/enroll via Stripe, learn from
lessons and lectures, and track progress. Admin-approved teachers create
and manage courses, sections, lessons, and lectures. Admins manage
users, approve teacher accounts and courses, and oversee platform
activity and payments.

> **Current MVP Scope Note:** Quizzes, quiz attempts, assignments,
> assignment submissions, grading, free lessons/courses, video/media
> uploads, course Q&A, discussions/discussion replies, announcements,
> notifications, reports, and audit logs are intentionally excluded from
> this phase and planned for a future full-stack upgrade.

### Backend technology stack

-   Runtime: Node.js
-   Framework: Express.js
-   Language: TypeScript
-   Database: MongoDB Native Driver
-   Authentication: Better Auth
-   Payments: Stripe
-   Validation: Zod
-   API style: REST
<!-- -   API prefix: `/api/v1`
-   Authentication prefix: `/api/auth` -->

## 2. Main Requirements

### Authentication and accounts

-   Student and teacher registration; admin accounts are
    created/assigned securely by an existing admin.
-   Sign in, sign out, session management, and current-user endpoint.
-   Role-based authorization.
-   Teacher application and admin approval workflow: a teacher account
    must be approved by an admin before the teacher can create courses
    or post lessons and lectures.
-   Account activation, suspension, and profile management.

### Course management

-   Approved teachers create, edit, submit, publish (subject to approval
    policy), archive, and delete their own courses.
-   Admins review and approve/reject courses.
-   Students browse, search, filter, sort, and view course details.
-   Course metadata: title, description, thumbnail, category, level,
    language, price, requirements, learning outcomes, and teacher.

### Learning content (lessons and lectures)

-   Courses contain sections/modules; sections contain ordered lessons
    and lectures.
-   Lessons and lectures store structured metadata and notes (`title`,
    `type`, `description`/`notes`, `duration`, `order`) without video
    URLs, media storage, downloadable resources, or free preview
    lessons.
-   Students access course lessons and lectures only after paid
    enrollment.
-   Only admin-approved teachers can post and manage lessons and
    lectures for courses they own.

### Payments (Stripe) and enrollment

-   Courses are paid using **Stripe** (no free courses or free preview
    lessons).
-   Students create a Stripe Checkout session for a published course and
    are enrolled once Stripe confirms payment (via webhook / server-side
    verification).
-   Store payment records (`orders` / `payments`) with Stripe session and
    payment intent references, amount, currency, and payment status.
-   Students view enrolled courses and continue learning.
-   Track lesson completion and course progress.
-   Save/bookmark courses.

### Reviews and platform operations

-   Enrolled students can leave course reviews and ratings.
-   Admin, approved teacher, and student dashboards.

## 3. Roles and Permissions

  Capability                               Student       Teacher                   Admin
  -------------------------------- --------------- ----------------------- -------------
  Manage own profile                           Yes           Yes                     Yes
  Browse published courses                     Yes           Yes                     Yes
  Purchase & enroll in courses (Stripe)        Yes            No        Optional/support
  Access enrolled course lessons/lectures      Yes   Approved own courses            Yes
  Track own learning progress                  Yes            No                    View
  Apply for teacher approval                   Yes       Pending                     N/A
  Approve teacher accounts                      No            No                     Yes
  Create/manage courses                         No   Approved (own)                  All
  Post/manage lessons & lectures                No   Approved (own)                  All
  Approve/reject courses                        No            No                     Yes
  Manage users and roles                        No            No                     Yes
  Suspend/reactivate accounts                   No            No                     Yes
  View payments & platform analytics   Own payments    Own courses         Platform-wide

**Authorization rules**
- Authentication proves who the user is; authorization checks what that
  user may do.
- A teacher account must be **approved by an admin** before creating
  courses or posting lessons and lectures.
- A teacher may modify only courses, sections, lessons, and lectures
  they own.
- A student may access course lessons and lectures only with a valid
  paid enrollment.
- Students may update only their own progress and reviews.
- Admin-only operations must be protected by an admin-role middleware.
- Never trust a role, approval status, owner ID, price, payment status,
  or enrollment status sent by the client without server-side
  verification.

## 4. MongoDB Collections

Use MongoDB `ObjectId` references. Add `createdAt` and `updatedAt` to
mutable documents. Create indexes for frequently queried fields and
unique constraints where appropriate.

  -----------------------------------------------------------------------
  Collection                          Main fields / purpose
  ----------------------------------- -----------------------------------
  `user`                              Better Auth-managed user identity:
                                      name, email, image, role, status,
                                      teacherApprovalStatus, timestamps

  `session`                           Better Auth sessions

  `account`                           Better Auth linked accounts /
                                      credentials

  `verification`                      Better Auth verification records

  `teacherApplications`               userId, biography, expertise,
                                      qualifications, status, reviewedBy,
                                      reviewedAt, rejectionReason

  `categories`                        name, slug, description, image,
                                      status

  `courses`                           teacherId, categoryId, title, slug,
                                      description, thumbnail, level,
                                      language, price, currency,
                                      learningOutcomes, requirements,
                                      status, publishedAt

  `sections`                          courseId, title, description, order

  `lessons`                           courseId, sectionId, title, type
                                      (lesson/lecture), description/notes,
                                      duration, order

  `orders`                            studentId, courseId, amount,
                                      currency, status,
                                      stripeCheckoutSessionId, createdAt

  `payments`                          orderId, studentId, courseId,
                                      stripePaymentIntentId,
                                      stripeCheckoutSessionId, amount,
                                      currency, status, paidAt

  `enrollments`                       studentId, courseId, paymentId,
                                      status, enrolledAt,
                                      completionPercentage; unique
                                      studentId + courseId

  `lessonProgress`                    studentId, courseId, lessonId,
                                      isCompleted, completedAt,
                                      lastPosition

  `reviews`                           courseId, studentId, rating,
                                      comment, status; one review per
                                      student/course

  `wishlists`                         studentId, courseIds or one
                                      document per saved course
  -----------------------------------------------------------------------

### Important data-model notes

-   Better Auth owns its authentication collections. Do not create a
    second password or session system.
-   Keep course curriculum in `sections` and `lessons` (storing both
    lessons and lectures) so large courses do not create oversized
    course documents.
-   Do not store video URLs, video files, downloadable resources, or free
    preview flags (`isPreview`) in `lessons`.
-   Use a unique compound index on `enrollments(studentId, courseId)`
    and `reviews(studentId, courseId)`.
-   Use indexes such as `courses(status, categoryId)`,
    `courses(teacherId, status)`, `lessons(courseId, sectionId, order)`,
    `lessonProgress(studentId, courseId)`, `payments(studentId, courseId)`,
    and a unique index on `payments(stripeCheckoutSessionId)`.

## 5. API Endpoint Planning

All endpoints below are relative to `/api/v1`, except Better Auth
routes. Use consistent JSON responses and pagination for list endpoints.

### Health

  Method   Endpoint    Access   Purpose
  -------- ----------- -------- -------------------------
  GET      `/health`   Public   API and database health

### Users and profiles

  ----------------------------------------------------------------------------------------
  Method            Endpoint                        Access            Purpose
  ----------------- ------------------------------- ----------------- --------------------
  GET               `/users/me`                     Authenticated     Current user profile

  PATCH             `/users/me`                     Authenticated     Update own profile

  GET               `/users/:userId`                Admin             View user

  GET               `/admin/users`                  Admin             Search/list users

  PATCH             `/admin/users/:userId/status`   Admin             Suspend/reactivate

  PATCH             `/admin/users/:userId/role`     Admin             Change role with
                                                                      safeguards
  ----------------------------------------------------------------------------------------

### Teacher applications and approval

  ------------------------------------------------------------------------------------------------
  Method            Endpoint                                   Access            Purpose
  ----------------- ------------------------------------------ ----------------- -----------------
  POST              `/teacher-applications`                    Authenticated     Apply for teacher
                                                               user              account approval

  GET               `/teacher-applications/me`                 Authenticated     View own
                                                               applicant         application

  GET               `/admin/teacher-applications`              Admin             List pending
                                                                                 applications

  PATCH             `/admin/teacher-applications/:id/review`   Admin             Approve/reject
                                                                                 teacher account
  ------------------------------------------------------------------------------------------------

### Categories

  Method   Endpoint                  Access   Purpose
  -------- ------------------------- -------- ------------------------
  GET      `/categories`             Public   List active categories
  GET      `/categories/:slug`       Public   Category details
  POST     `/admin/categories`       Admin    Create category
  PATCH    `/admin/categories/:id`   Admin    Update category
  DELETE   `/admin/categories/:id`   Admin    Archive category

### Courses

  -------------------------------------------------------------------------------------------
  Method            Endpoint                         Access            Purpose
  ----------------- -------------------------------- ----------------- ----------------------
  GET               `/courses`                       Public            Browse/search/filter
                                                                       published courses

  GET               `/courses/:slug`                 Public            Course details

  POST              `/teacher/courses`               Approved teacher  Create course draft

  GET               `/teacher/courses`               Approved teacher  List own courses

  GET               `/teacher/courses/:id`           Approved owner    Get own course

  PATCH             `/teacher/courses/:id`           Approved owner    Update own course

  POST              `/teacher/courses/:id/submit`    Approved owner    Submit for review

  PATCH             `/admin/courses/:id/review`      Admin             Approve/reject

  PATCH             `/teacher/courses/:id/archive`   Approved owner    Archive course

  DELETE            `/admin/courses/:id`             Admin             Remove/archive course
  -------------------------------------------------------------------------------------------

### Curriculum, lessons, and lectures

  --------------------------------------------------------------------------------------------------------
  Method            Endpoint                                          Access            Purpose
  ----------------- ------------------------------------------------- ----------------- ------------------
  GET               `/courses/:courseId/curriculum`                   Public            List course
                                                                                        sections & lesson
                                                                                        titles (outline
                                                                                        only, no free
                                                                                        lessons)

  POST              `/teacher/courses/:courseId/sections`             Approved owner    Create section

  PATCH             `/teacher/sections/:sectionId`                    Approved owner    Update section

  DELETE            `/teacher/sections/:sectionId`                    Approved owner    Delete section

  POST              `/teacher/sections/:sectionId/lessons`            Approved owner    Post lesson or
                                                                                        lecture

  PATCH             `/teacher/lessons/:lessonId`                      Approved owner    Update lesson or
                                                                                        lecture

  DELETE            `/teacher/lessons/:lessonId`                      Approved owner    Delete lesson or
                                                                                        lecture

  GET               `/learning/courses/:courseId/lessons/:lessonId`   Enrolled student  Get lesson or
                                                                      / approved owner  lecture details
                                                                      / admin           
  --------------------------------------------------------------------------------------------------------

### Payments (Stripe)

  --------------------------------------------------------------------------------------------------
  Method   Endpoint                       Access          Purpose
  -------- ------------------------------ --------------- ------------------------------------------
  POST     `/payments/checkout-session`   Student         Create Stripe Checkout session for a
                                                          published course

  POST     `/payments/webhook`            Stripe Webhook  Verify Stripe signature, record payment,
                                                          and create enrollment

  GET      `/payments/me`                 Student         List own payment history

  GET      `/admin/payments`              Admin           List all platform payments/orders
  --------------------------------------------------------------------------------------------------

### Enrollment and learning progress

  ----------------------------------------------------------------------------------------------
  Method            Endpoint                                 Access            Purpose
  ----------------- ---------------------------------------- ----------------- -----------------
  GET               `/enrollments/me`                        Student           My enrolled
                                                                               courses

  GET               `/enrollments/:id`                       Enrolled student  Enrollment
                                                             / admin           details

  GET               `/learning/courses/:courseId/progress`   Enrolled student  Course progress

  PATCH             `/learning/lessons/:lessonId/progress`   Enrolled student  Update lesson
                                                                               progress

  POST              `/learning/lessons/:lessonId/complete`   Enrolled student  Mark lesson
                                                                               complete
  ----------------------------------------------------------------------------------------------

### Reviews and dashboards

  ---------------------------------------------------------------------------------
  Method            Endpoint                    Access            Purpose
  ----------------- --------------------------- ----------------- -----------------
  POST              `/courses/:courseId/reviews` Enrolled student Create review

  GET               `/courses/:courseId/reviews` Public           List approved
                                                                  reviews

  GET               `/admin/dashboard`          Admin             Platform metrics

  GET               `/teacher/dashboard`        Approved teacher  Own teaching
                                                                  metrics

  GET               `/student/dashboard`        Student           Own learning
                                                                  overview
  ---------------------------------------------------------------------------------

### Authentication

-   Better Auth handles sign-up, sign-in, sign-out, and session
    endpoints under `/api/auth`.
-   Keep Better Auth's handler mounted before `express.json()` where
    required by the chosen integration (and keep raw body parsing
    enabled for the Stripe webhook route).
-   Use the Better Auth session to identify the user, then load/verify
    the current role, account status, and teacher approval status for
    protected API requests.


Each module can contain `*.types.ts`, `*.validation.ts`,
`*.controller.ts`, `*.route.ts`, and `*.model.ts` (only if a
model/repository abstraction is useful). Keep business logic in a
separate service layer if the project grows; do not put database logic
in route files.

## 7. Backend Implementation Order

1.  Finalize requirements, roles, permissions, collections, and API
    contracts.
2.  Create the Express + TypeScript project and configure scripts.
3.  Configure environment validation, MongoDB connection, and Stripe SDK.
4.  Initialize Express, CORS, JSON parsing, raw-body handling for Stripe
    webhooks, and API router.
5.  Create `AppError`, global error middleware, not-found middleware,
    and standard response helpers.
6.  Configure Better Auth and connect it to MongoDB.
7.  Implement authentication/session middleware, role authorization, and
    approved-teacher middleware.
8.  Implement user profile and admin teacher-approval modules.
9.  Implement categories and course CRUD/review workflow for approved
    teachers.
10. Implement sections, lessons, and lectures (metadata/notes only) and
    paid enrollment access rules.
11. Implement Stripe Checkout sessions, webhook verification, payment
    records, and automatic enrollment creation.
12. Implement enrollment queries and learning progress tracking.
13. Implement reviews and role-based dashboards.
14. Add pagination, searching, filtering, sorting, indexes, and rate
    limits.
15. Add security checks, API documentation, and integration tests.
16. Test every endpoint with success, validation failure,
    unauthenticated, forbidden, not-found, and database-error cases.

## 8. Security and Business Rules

-   Hashing and session security are handled by Better Auth; never store
    plain-text passwords.
-   Validate request body, params, and query with Zod.
-   Require admin approval of a teacher's account before allowing course
    creation or posting lessons and lectures.
-   Enforce ownership checks in the backend, not only in the frontend.
-   Always look up the authoritative course price on the server when
    creating a Stripe Checkout session; never trust client-supplied
    prices.
-   Verify Stripe webhook signatures (`stripe-signature`) and handle
    checkout events idempotently so duplicate webhooks do not create
    duplicate payments or enrollments.
-   Prevent duplicate enrollments and duplicate reviews with unique
    indexes.
-   Prevent access to lessons and lectures unless valid paid enrollment,
    approved course ownership, or admin access permits it (no free
    preview access).
-   Add rate limiting to authentication and sensitive endpoints.
-   Use soft deletion/archive for courses and categories where history
    must remain.

## 9. Testing Checklist

-   [ ] Student and teacher signup; admin cannot self-register as admin.
-   [ ] Sign-in, sign-out, session persistence, and suspended-account
    rejection.
-   [ ] Teacher application approval/rejection by admin; unapproved
    teacher cannot create courses or post lessons/lectures.
-   [ ] Approved teacher can create courses and post lessons/lectures for
    own courses, but not another teacher's course.
-   [ ] Course review and publication visibility.
-   [ ] Stripe Checkout session uses server-side course price; webhook
    verifies signature and creates payment + enrollment idempotently.
-   [ ] Student cannot access lessons/lectures without a paid
    enrollment (no free lesson access).
-   [ ] Duplicate enrollment is rejected safely.
-   [ ] Progress updates and completion calculations.
-   [ ] Admin-only endpoints reject student and teacher roles.
-   [ ] Pagination, filters, validation errors, and not-found responses
    work.

## 10. Scope Recommendation

**Current MVP:** authentication, profiles, admin teacher approval,
categories, courses, sections, lessons and lectures (without video or
free previews), Stripe payments, enrollment, progress, reviews, and
role-protected dashboards.

**Future Full-Stack Upgrade:** quizzes, quiz attempts, assignments,
assignment submissions, grading, video/media content, free preview
lessons, course Q&A, discussions and replies, announcements,
notifications, reports, audit logs, certificates, and advanced analytics.
