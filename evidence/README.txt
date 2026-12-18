Evidence index (ServiceHub v1.0.0, commit e5323ce)

ui/          Interface screenshots: J1 list, J2 form, J3 staff vs student views,
             keyboard focus outline, responsive layout at 375px.
http/        J1 requests and responses: ticket list JSON, status/category/search filters.
validation/  J2 server-side validation: empty form errors, valid submission, controlled JSON errors.
quality/     Restart persistence, 24 automated tests, fresh-clone run, release tag.
security/    Authorization (403) and business-rule (409) checks.
diagnosis/   Two debugging cases with before/after evidence.

Screenshots support the reproducible evidence; the reproducible parts are
`npm test` (test/api.test.js) and the git history.
