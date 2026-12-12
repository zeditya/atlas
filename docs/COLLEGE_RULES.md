# College attendance rules (confirmed by the owner, 2026-12-12)

Source of truth for both agents. If code, plans, or briefs disagree with this file, this file wins.
Owner still plans to verify these in writing with the department; tell the owner if behaviour needs to change.

## Rules
1. **Threshold: 75% per subject.** Debarred below it. Not an overall rule.
2. **One subject = one combined percentage.** Theory and lab classes of the same subject are counted together (no separate theory/lab percentages). Some subjects have no lab; that changes nothing.
3. **Every class has the same weight**, whether lecture or lab, and regardless of duration. A 2-hour lab is ONE class. (`periods` is always 1.)
4. **Medical absence** is inside the 75% criterion (no separate exemption). In severe cases the university may allow down to 70%, but 75% is the number to plan against. Atlas never uses 70% in calculations; it only mentions it in help text.
5. **Punch rule:** ID-card punch must happen within the first 10 minutes of a class.
6. **Late punch is NOT automatically absent.** It appears as "late punch" on the teacher portal. If the student is not marked present after class, they can talk to the teacher to be marked. Atlas models this as status `late`, counted as absent by default (`policy.latePunchCountsAs = "absent"`) until the student marks "Teacher marked me present".
7. **Make-up / extra classes count** toward attendance exactly like normal classes.

## Defaults these rules imply
```
policy.thresholdPct = 75
policy.scope = "subject"
policy.punchWindowMin = 10
policy.latePunchCountsAs = "absent"
policy.allowExcused = false
policy.severeCaseThresholdPct = 70   // informational only
slot.periods = 1 always; slot.type = lecture | lab | tutorial (display only)
```

## Still unknown (ask, don't invent)
- **Correction window:** a third-party tracker shows a late-punch class (punch at 11:01) as ABSENT with a "72H WINDOW CLOSED" lock, and some classes as "Marked Manually". This suggests teachers/students can correct attendance only within 72 hours. Owner to confirm the real rule; if true, Atlas should warn "N hours left to ask your teacher" on late punches.
- Whether a class cancelled by faculty is removed from the portal's held count (assumed yes).
- Exact semester start/end dates, holidays, and the real timetable (owner to supply).
