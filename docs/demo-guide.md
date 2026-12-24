# Local SLA demonstration

The demonstration clock is disabled by default and is unavailable in
production. It is coordinator-only, CSRF protected, evaluation-only and does
not change request timestamps, authentication expiry or PostgreSQL time.

From PowerShell, start the API and web app in a local process with:

```powershell
$env:NODE_ENV = 'development'
$env:DEMO_MODE = 'true'
$env:DEMO_CLOCK_ENABLED = 'true'
npm run dev
```

Log in as `coordinator@example.com`, open Service requests, select an open
request in the `SLA Demonstration` panel, then use `Before deadline`, `At
deadline` and `After deadline`. The queue, counts and request details refresh
after each action. `Before` uses dueAt minus one second, `At` uses dueAt, and
`After` uses dueAt plus one second.

Reset normal evaluation with the panel button, or restart the API. To clear the
PowerShell process variables explicitly:

```powershell
Remove-Item Env:DEMO_MODE -ErrorAction SilentlyContinue
Remove-Item Env:DEMO_CLOCK_ENABLED -ErrorAction SilentlyContinue
$env:NODE_ENV = 'development'
```

Normal operation with both flags false hides the panel and returns 404 from the
demo endpoints. Production also rejects the controls even if a flag is set.
