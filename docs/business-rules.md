# Business rules

The queue uses server-side filtering and one UTC evaluation instant. Overdue is
strictly `evaluatedAt > dueAt` for `NEW`, `TRIAGED` and `ASSIGNED` requests;
resolved and closed requests are never overdue open work. Priority corrections
recalculate from the original creation instant. Assignment and progress do not
change the stored deadline. See [sla-policy.md](sla-policy.md).
