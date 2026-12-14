# VNR VJIET — Institutional Workflow Discovery

A temporary web app for collecting how employees **actually** perform their day-to-day
work. Employees open a shared link, enter their details once, describe one or more
activities, review and submit. The project team signs in to a protected page to browse,
filter and export everything to CSV.

No backend server to run: a static React app plus a managed Supabase (Postgres) project.

---

## 1. Set up Supabase (one time, ~10 minutes)

1. Create a free project at <https://supabase.com> (choose a region close to Hyderabad).
2. Open **SQL Editor**, paste the whole of [`supabase/schema.sql`](supabase/schema.sql) and run it.
   This creates the two tables, the security rules and the `submit_workflow()` function.
3. Create the project-team login: **Authentication → Users → Add user**.
   Enter an email and password and tick *Auto Confirm User*.
   Then go to **Authentication → Sign In / Providers** and turn **off**
   "Allow new users to sign up", so nobody else can create an account.
4. Copy two values from the dashboard:
   - **Project Settings → API** → *Project URL* (`https://<ref>.supabase.co`)
   - **Project Settings → API Keys** → the **publishable key** (`sb_publishable_…`).
     Older projects show a legacy **anon public** key (a long `eyJ…` token) instead —
     that works too. Never use a *secret* or *service_role* key here.

```bash
cp .env.example .env
# edit .env:
#   VITE_SUPABASE_URL=https://<your-project>.supabase.co
#   VITE_SUPABASE_ANON_KEY=sb_publishable_...
```

This key is meant to be public — it is safe in the browser bundle. Both the publishable
key and the legacy anon key act as the Postgres `anon` role for visitors who are not
signed in, which is what the rules in `schema.sql` are written against. It cannot read
any submission: it is only allowed to *call the submit function*.

## 2. Run locally

```bash
npm install
npm run dev     # http://localhost:5173
```

## 3. Deploy

```bash
npm run build   # produces dist/
```

Upload `dist/` to any static host — Netlify (drag and drop), Vercel, Cloudflare Pages
or GitHub Pages. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment
variables in the host's build settings if you build there.

Routing uses the URL hash (`#/admin`), so **no redirect or rewrite rules are needed**.

- Employee link: `https://<your-site>/`
- Project team: `https://<your-site>/#/admin`

Share only the first link with employees.

## 4. Collecting and exporting

On `#/admin`, after signing in:

- totals for employees who submitted, activities collected and departments covered
- filter by department, search by activity name
- expand any submission to read every answer
- **Export Activities (CSV)** — one row per activity with the employee columns repeated.
  This is the sheet to use for analysis.
- **Export Employees (CSV)** — one row per employee submission.

Exports respect the current filter and search. Files open directly in Excel
(UTF-8 with BOM, answers containing commas and line breaks are quoted correctly).

## 5. Configuration

Everything the project team is likely to change is in [`src/config.js`](src/config.js):
the department list, the tool / frequency / duration options, and the process example
text. Edit, rebuild, redeploy.

## 6. Data model

```
submissions                         activities
-----------                         ----------
id (uuid)                  1 ───< submission_id (uuid)
employee_name                      position        (1, 2, 3 … order added)
employee_code (optional)           name            Q1
department                         purpose         Q2
designation                        initiated_by    Q3
section (optional)                 process_steps   Section B
client_token (duplicate guard)     tools[]         Q4   tools_other
created_at                         inputs_received Q5   storage_location Q6
                                   people_involved Q7   approvals        Q8
                                   frequency       Q9   frequency_other
                                   duration        Q10  volume_per_month Q11
                                   time_consuming_parts Q12
                                   difficulties         Q13
                                   additional_notes     Q14
```

A submission and its activities are written in a single transaction, so a failed
submission never leaves half a response behind.

## 7. Security

- Employees are anonymous (`anon` key) and can only call `submit_workflow()`.
  They cannot read, change or delete any submission.
- Reading submissions requires a signed-in Supabase Auth user; that is the only thing
  protecting the admin page, so keep the password with the project team and keep public
  sign-ups disabled.
- Even a signed-in admin has read-only access — nothing in the app can edit or delete
  responses. Use the Supabase dashboard if you need to remove something.

## 8. Duplicate submissions

Handled without getting in anyone's way:

- an in-progress response is kept in the browser, so a refresh does not lose work;
- each attempt carries a token, so a double click or a retry after a network error
  returns the original submission instead of creating a second one;
- the same name and department submitting again within two minutes is treated as the
  same submission;
- the landing page tells a returning employee that a response was already sent from
  this device, while still letting them submit more activities.

## 9. Removing it afterwards

1. Export the CSVs from the admin page.
2. Take down the static site.
3. Run [`supabase/teardown.sql`](supabase/teardown.sql), or simply delete the whole
   Supabase project.

## Scope

This is a temporary data collection exercise, not an ERP, HRMS or workflow system.
It deliberately has no attendance, task tracking, automation, AI features, dashboards
or permanent user accounts.
