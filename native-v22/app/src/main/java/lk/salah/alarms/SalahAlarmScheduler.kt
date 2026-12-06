package lk.salah.alarms

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import org.json.JSONObject
import java.time.LocalDate

/** Local-only, user-confirmed timetable. Never treat user confirmation as ACJU certification. */
class SalahAlarmScheduler(private val context: Context) {
  companion object {
    val lock = Any()
    const val REMINDER = "lk.muslimlanka.salah.REMINDER"
  }
  private val manager = context.getSystemService(AlarmManager::class.java)
  private val store = context.getSharedPreferences("salah_native_plan_v19", Context.MODE_PRIVATE)
  fun optedIn() = store.getBoolean("enabled", false)
  fun notificationAllowed() = (Build.VERSION.SDK_INT < 33 ||
    context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) &&
    context.getSystemService(NotificationManager::class.java).areNotificationsEnabled()
  fun ready()=optedIn()&&notificationAllowed()&&exactAllowed()&&store.getStringSet("ids",emptySet()).orEmpty().isNotEmpty()
  fun exactAllowed() = Build.VERSION.SDK_INT < 31 || manager.canScheduleExactAlarms()
  fun setEnabled(enabled:Boolean):String = synchronized(lock) {
    store.edit().putBoolean("enabled", enabled).commit()
    if (!enabled) { cancel(); store.edit().remove("input").commit() }
    status()
  }
  fun status():String = synchronized(lock) {
    val count = store.getStringSet("ids", emptySet()).orEmpty().size
    when {
      !optedIn() -> "Native reminders off"
      !notificationAllowed() -> "Allow Android notifications"
      !exactAllowed() -> "Precise alarm access required · no exact alarms scheduled"
      count == 0 -> "No future confirmed prayer reminders"
      else -> "$count future prayer reminders scheduled · Android system permissions enabled"
    }
  }
  private fun intentFor(id:String, event:PrayerPlan.Event?=null):PendingIntent {
    val i=Intent(context,SalahAlarmReceiver::class.java).apply {
      action=REMINDER
      data=Uri.Builder().scheme("salah").authority("reminder").appendPath(id).build()
      if(event!=null){ putExtra("id",event.id);putExtra("prayer",event.prayer);putExtra("kind",event.kind.name);putExtra("time",event.timeMillis);putExtra("minutes",event.minutesBefore) }
    }
    return PendingIntent.getBroadcast(context,0,i,PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }
  private fun cancel() {
    for(id in store.getStringSet("ids", emptySet()).orEmpty()){
      val p=intentFor(id);manager.cancel(p);p.cancel()
    }
    store.edit().remove("ids").commit()
  }
  fun clear():String = synchronized(lock){cancel();store.edit().remove("input").commit();status()}
  fun restore():String = synchronized(lock) {
    val input=store.getString("input",null) ?: return@synchronized clear()
    replace(input)
  }
  fun consume(id:String,time:Long):DeliveryPolicy.Outcome = synchronized(lock) {
    val ids=store.getStringSet("ids",emptySet()).orEmpty()
    if(store.getInt("revision",0)!=22||!ids.contains(id)||!optedIn()||!notificationAllowed()||!exactAllowed())return@synchronized DeliveryPolicy.Outcome.DROP
    val age=System.currentTimeMillis()-time
    if(!store.edit().putStringSet("ids",ids-id).commit())return@synchronized DeliveryPolicy.Outcome.DROP
    // Early or very stale deliveries are not shown; moderately late at-time alerts are shown as delayed (audit M1).
    DeliveryPolicy.classify(age)
  }
  fun replace(input:String):String = synchronized(lock) {
    cancel()
    try{
      require(input.length <= 100_000)
      val root=JSONObject(input)
      require(root.optInt("revision",0)==22)
      val ds=root.getJSONArray("days")
      val today=LocalDate.now(PrayerPlan.zone)
      val zone=root.getInt("zone")
      require(zone in 1..13 && ds.length()<=30)
      val days=(0 until ds.length()).map { i ->
        val d=ds.getJSONObject(i);val date=LocalDate.parse(d.getString("date"))
        require(!date.isAfter(today.plusDays(29)))
        val source=d.getString("source")
        require(source.startsWith("https://www.acju.lk/")||source.startsWith("https://acju.lk/"))
        val times=d.getJSONObject("times")
        PrayerPlan.Day(date.toString(),zone,source,date.year,d.getBoolean("userConfirmed"),
          (PrayerPlan.prayers+"sunrise").associateWith{times.getString(it)})
      }.filter{!LocalDate.parse(it.date).isBefore(today)}
      require(days.all{PrayerPlan.validated(it)}&&days.map{it.date}.distinct().size==days.size)
      val p=root.getJSONObject("prefs")
      val prefs=PrayerPlan.prayers.associateWith{ n ->
        val v=p.getJSONObject(n);val before=v.getInt("minutesBefore");require(before in 1..120)
        PrayerPlan.Preference(v.getBoolean("before"),v.getBoolean("onTime"),before,"system")
      }
      if(!optedIn()){store.edit().remove("input").commit();return@synchronized status()}
      if(!store.edit().putString("input",input).putInt("revision",22).commit())throw IllegalStateException("Saving input failed")
      if(!notificationAllowed()||!exactAllowed())return@synchronized status()
      val events=PrayerPlan.generate(days,prefs,System.currentTimeMillis())
      // Ledger written before installing any intent, so reboot/cancellation can remove all of them.
      val ids=events.map{it.id}.toSet()
      if(!store.edit().putStringSet("ids",ids).commit())throw IllegalStateException("Saving ledger failed")
      for(event in events)manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,event.timeMillis,intentFor(event.id,event))
      status()
    }catch(_:Exception){cancel();store.edit().remove("input").commit();"No active reminders · timetable or permissions need review"}
  }
}
