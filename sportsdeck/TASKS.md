# SportsDeck Part 2: Detailed Task List & Architecture

This document outlines the granular tasks, components, and pages required to complete Part 2 of the SportsDeck project.

---

## 1. Project Structure & URLs

### Pages (Routes)
| URL | Description | Access |
| :--- | :--- | :--- |
| `/` | Landing Page: Hero section, top discussions, match highlights, and summary standings. | Visitor |
| `/login` | User login (Email/Password & Google). | Visitor |
| `/signup` | User registration with avatar and favorite team selection. | Visitor |
| `/dashboard` | Personalized Feed: Updates from followed users, favorite team matches/threads, and replies. | User |
| `/standings` | Full League Table/Standings. | Visitor |
| `/matches` | Match Schedule: Browse by matchday/stage, view scores and upcoming fixtures. | Visitor |
| `/forums` | Directory of forums: General League forum and all Team-specific forums. | Visitor |
| `/forums/[forumId]` | Specific Team or General Forum: List of threads, search, and "Create Thread" option. | Visitor |
| `/threads/[threadId]` | Discussion Thread: Main post, recursive comments, polls, sentiment analysis, and translation. | Visitor |
| `/profile/[userId]` | User Profile: Bio, favorite team, follow stats, activity chart, and post history. | Visitor |
| `/profile/edit` | Account Settings: Update username, avatar, password, and favorite team. | User |
| `/admin/reports` | Moderation Queue: Flagged content sorted by AI verdict and report count. | Admin |
| `/admin/users` | User Management: Ban/Unban users and review appeals. | Admin |

### Core Components
- **Layout:** `Navbar`, `Footer`, `Sidebar` (Navigation/Trending), `ThemeToggle`.
- **Feed/Listings:** `ThreadCard`, `MatchCard`, `StandingTable`, `UserCard`.
- **Thread Specific:** `CommentNode` (Recursive), `PollCard`, `SentimentGauge`, `PostEditor` (Rich text/Markdown), `VersionHistoryModal`.
- **Data Viz:** `ActivityChart` (Heatmap), `SentimentBar`.
- **Feedback:** `ToastNotification`, `LoadingSkeleton`, `ReportModal`, `ConfirmationDialog`.

---

## 2. Updated Task List

### Phase 1: Infrastructure & Data Refactoring
- [ ] **1.1 PostgreSQL Migration:** Update Prisma schema and `PrismaService` to support Postgres.
- [ ] **1.2 Full TS Migration:** Convert remaining `.js` files to `.ts` and fix all `any` types.
- [ ] **1.3 Dockerization:** Create multi-stage `Dockerfile` and `docker-compose.yaml` for App, Postgres, Nginx, and Redis.
- [ ] **1.4 Advanced Seeding:** Enhance `seed.ts` to create 100+ items including match threads (past/future), polls with votes, and user follows.
- [ ] **1.5 Redis Bonus:** Implement Redis for `SportsApiService` and `DigestService` caching.

### Phase 2: Authentication & Global Layout
- [ ] **2.1 Responsive Shell:** Build `Navbar` (mobile-friendly), `Sidebar`, and `Footer` using TailwindCSS.
- [ ] **2.2 Dark/Light Mode:** Implement theme switching with `next-themes`.
- [ ] **2.3 Auth Flow:** Build Login/Signup pages with Google integration and Zod validation.
- [ ] **2.4 JWT Management:** Secure frontend routes and sync `AuthContext` with cookies/localStorage.

### Phase 3: Forums, Matches & Search
- [ ] **3.1 Standings & Matchdays:** Build `/standings` and `/matches` pages with stage/matchday filtering.
- [ ] **3.2 Forum Directory:** Build `/forums` and team-specific forum views.
- [ ] **3.3 Global Search:** Implement a search bar that filters threads by title, author, team, and tags.
- [ ] **3.4 Match Thread Automation:** Ensure match threads are auto-linked in match views (with 2-week window logic).

### Phase 4: Thread Experience & AI Features
- [ ] **4.1 Thread View:** Build the `/threads/[id]` page with the main post and metadata.
- [ ] **4.2 Recursive Comments:** Implement deeply nested replies with "Collapse" functionality.
- [ ] **4.3 Polls System:** Add poll creation/voting UI with real-time result bars.
- [ ] **4.4 Version History:** Add "Edited" badge and modal to view previous post versions.
- [ ] **4.5 AI Sentiment:** Add `SentimentGauge` to threads showing overall and team-specific moods.
- [ ] **4.6 Translation UI:** Add "Translate" button to posts/comments using existing backend API.
- [ ] **4.7 Daily Digest:** Create a "Digest" section on the landing page/dashboard showing AI-summarized events.

### Phase 5: Social & Community
- [ ] **5.1 User Profiles:** Build `/profile/[id]` with "Follow/Unfollow" and "Remove Follower" logic.
- [ ] **5.2 Activity Heatmap:** Implement a GitHub-style activity chart for users based on post frequency.
- [ ] **5.3 Personalized Feed:** Build the `/dashboard` with grouped updates from followed users and favorite teams.

### Phase 6: Admin & Moderation
- [ ] **6.1 Reporting Flow:** Add "Report" buttons to all content and build the `ReportModal`.
- [ ] **6.2 Moderation Queue:** Build `/admin/reports` with AI verdict highlights and bulk actions.
- [ ] **6.3 User Controls:** Build `/admin/users` for Banning/Unbanning and processing `Appeals`.

### Phase 7: Polish & Deployment
- [ ] **7.1 UX Polish:** Add transitions, loading skeletons, and "Sporting Vibe" (images/videos).
- [ ] **7.2 Production Build:** Optimize Next.js build and verify Nginx configuration.
- [ ] **7.3 Deployment:** Deploy to Cloud VM, configure HTTPS, and update `url.txt`.
