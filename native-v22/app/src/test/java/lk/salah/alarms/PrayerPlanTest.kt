package lk.salah.alarms
import org.junit.Test
import org.junit.Assert.*
import java.time.LocalDateTime

class PrayerPlanTest {
 val p=PrayerPlan
 val times=mapOf("fajr" to "04:30","sunrise" to "05:45","dhuhr" to "12:00","asr" to "15:15","maghrib" to "18:00","isha" to "19:20")
 val day=PrayerPlan.Day("2027-01-20",7,"https://www.acju.lk/prayer-times/",2027,true,times)
 val now=LocalDateTime.of(2027,1,19,0,0).atZone(p.zone).toInstant().toEpochMilli()
 @Test fun fivePrayersAndTwoEvents(){val events=p.generate(listOf(day),now=now);assertEquals(10,events.size);assertTrue(events.none{it.prayer=="sunrise"});assertEquals(10,events.map{it.id}.distinct().size);assertTrue(events.filter{it.kind==PrayerPlan.Kind.BEFORE}.all{before->events.first{it.prayer==before.prayer&&it.kind==PrayerPlan.Kind.ADHAN}.timeMillis-before.timeMillis==600000L})}
 @Test fun rejectsUnconfirmedOrInvalid(){for(d in listOf(day.copy(userConfirmed=false),day.copy(effectiveYear=2026),day.copy(acjuZone=14),day.copy(sourceReference=""),day.copy(times=times-"isha"),day.copy(times=times+("sunrise" to "13:00"))))assertTrue(p.generate(listOf(d),now=now).isEmpty())}
 @Test fun preventsDuplicateDatesAndMixedZones(){assertTrue(p.generate(listOf(day,day),now=now).isEmpty());assertTrue(p.generate(listOf(day,day.copy(date="2027-01-21",acjuZone=1)),now=now).isEmpty())}
 @Test fun preferencesAndExpired(){assertEquals(8,p.generate(listOf(day),mapOf("asr" to PrayerPlan.Preference(before=false,atTime=false)),now).size);assertTrue(p.generate(listOf(day),now=Long.MAX_VALUE).isEmpty())}
 @Test fun colomboUtc(){val fajr=p.generate(listOf(day),now=now).first{it.prayer=="fajr"&&it.kind==PrayerPlan.Kind.ADHAN};assertEquals("2027-01-19T23:00:00Z",java.time.Instant.ofEpochMilli(fajr.timeMillis).toString())}
}
