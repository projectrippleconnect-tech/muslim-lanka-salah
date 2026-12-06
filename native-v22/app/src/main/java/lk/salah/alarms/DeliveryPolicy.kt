package lk.salah.alarms

/**
 * How to treat a reminder that Android delivers [ageMs] after its scheduled time (audit M1).
 * Battery savers on many phones delay exact alarms; v22 silently dropped anything over 90 s late.
 */
object DeliveryPolicy {
  enum class Outcome { ON_TIME, LATE, DROP }
  const val ON_TIME_MS = 90_000L
  const val LATE_LIMIT_MS = 600_000L

  fun classify(ageMs: Long): Outcome = when {
    ageMs < 0L -> Outcome.DROP                  // early delivery (clock change): not a current reminder
    ageMs <= ON_TIME_MS -> Outcome.ON_TIME
    ageMs <= LATE_LIMIT_MS -> Outcome.LATE
    else -> Outcome.DROP                        // too stale to present as a prayer reminder
  }

  /** A late "minutes until" notice would show the wrong time, so only at-time alerts are shown late. */
  fun shouldNotify(outcome: Outcome, adhan: Boolean): Boolean =
    outcome == Outcome.ON_TIME || (outcome == Outcome.LATE && adhan)

  /** Recorded adhan audio plays only for on-time alerts. */
  fun playRecording(outcome: Outcome): Boolean = outcome == Outcome.ON_TIME
}
