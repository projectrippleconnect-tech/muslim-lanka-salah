package lk.salah.alarms

import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId

/** Pure scheduling planner; no Android dependencies. Times must be explicitly confirmed by the user against the applicable timetable. */
object PrayerPlan {
  val zone: ZoneId = ZoneId.of("Asia/Colombo")
  val prayers = listOf("fajr", "dhuhr", "asr", "maghrib", "isha")

  data class Day(
    val date: String,
    val acjuZone: Int,
    val sourceReference: String,
    val effectiveYear: Int,
    val userConfirmed: Boolean,
    val times: Map<String, String>
  )
  data class Preference(
    val before: Boolean = true,
    val atTime: Boolean = true,
    val minutesBefore: Int = 10,
    val audio: String = "default"
  )
  enum class Kind { BEFORE, ADHAN }
  data class Event(
    val id: String,
    val timeMillis: Long,
    val day: String,
    val acjuZone: Int,
    val prayer: String,
    val kind: Kind,
    val minutesBefore: Int = 0,
    val audio: String = "default"
  )

  fun validated(day: Day): Boolean {
    val date = runCatching { LocalDate.parse(day.date) }.getOrNull() ?: return false
    if (!day.userConfirmed || day.effectiveYear != date.year || day.acjuZone !in 1..13) return false
    if (day.sourceReference.isBlank()) return false
    // Sunrise is informational. Check all rows and Sri Lankan chronological order.
    val keys = listOf("fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha")
    val ordered = keys.map { key ->
      val value = day.times[key] ?: return false
      if (!Regex("^(?:[01][0-9]|2[0-3]):[0-5][0-9]$").matches(value)) return false
      LocalTime.parse(value)
    }
    return ordered.zipWithNext().all { (a,b) -> a.isBefore(b) }
  }

  fun generate(days: List<Day>, settings: Map<String, Preference> = emptyMap(), now: Long): List<Event> {
    if (days.any { !validated(it) } || days.map { it.date to it.acjuZone }.toSet().size != days.size) return emptyList()
    if (days.map { it.acjuZone }.toSet().size > 1) return emptyList()
    val result = mutableListOf<Event>()
    for (day in days) for (prayer in prayers) {
      val local = LocalDateTime.of(LocalDate.parse(day.date), LocalTime.parse(day.times.getValue(prayer)))
      val exact = local.atZone(zone).toInstant().toEpochMilli()
      val p = settings[prayer] ?: Preference()
      if (p.before && p.minutesBefore in 1..120) {
        val time = exact - p.minutesBefore * 60_000L
        if (time > now) result.add(Event("${day.acjuZone}:${day.date}:$prayer:before:${p.minutesBefore}", time, day.date, day.acjuZone, prayer, Kind.BEFORE, p.minutesBefore))
      }
      if (p.atTime && exact > now) result.add(Event("${day.acjuZone}:${day.date}:$prayer:adhan", exact, day.date, day.acjuZone, prayer, Kind.ADHAN, audio=p.audio))
    }
    return result.sortedWith(compareBy(Event::timeMillis, Event::id))
  }
}
