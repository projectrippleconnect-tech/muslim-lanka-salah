package lk.salah.alarms

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class SalahAlarmReceiver:BroadcastReceiver(){
  override fun onReceive(context:Context,intent:Intent){
    if(intent.action!=SalahAlarmScheduler.REMINDER)return
    val id=intent.getStringExtra("id")?:return
    val prayer=intent.getStringExtra("prayer")?.takeIf{it in PrayerPlan.prayers}?:return
    val kind=intent.getStringExtra("kind")?:return
    val adhan=kind=="ADHAN"
    if(!adhan&&kind!="BEFORE")return
    val scheduler=SalahAlarmScheduler(context)
    val outcome=scheduler.consume(id,intent.getLongExtra("time",0))
    if(!DeliveryPolicy.shouldNotify(outcome,adhan))return
    val n=context.getSystemService(NotificationManager::class.java)
    var channel=if(adhan)"salah_prayer_v19" else "salah_before_v19"
    n.createNotificationChannel(NotificationChannel(channel,if(adhan)"At prayer time" else "Before prayer",NotificationManager.IMPORTANCE_HIGH))
    // When explicitly enabled, use a quiet notification plus a stoppable recorded foreground session.
    if(adhan&&DeliveryPolicy.playRecording(outcome)&&RecordedAdhan(context).soundAllowed()){
      try{
        val recordedChannel="salah_recorded_prayer_v21"
        n.createNotificationChannel(NotificationChannel(recordedChannel,"Recorded adhan prayer alert",NotificationManager.IMPORTANCE_HIGH).apply{setSound(null,null)})
        if(n.getNotificationChannel(recordedChannel).importance>NotificationManager.IMPORTANCE_NONE){
          context.startForegroundService(Intent(context,RecordedAdhanService::class.java).setAction(RecordedAdhanService.PLAY).putExtra("prayer",prayer))
          channel=recordedChannel
        }
      }catch(_:Exception){/* System tone remains the fallback. */}
    }
    val open=PendingIntent.getActivity(context,0,Intent(context,MainActivity::class.java),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val title=prayer.replaceFirstChar{it.uppercase()}
    val body=if(adhan&&outcome==DeliveryPolicy.Outcome.LATE)"It is time for $title · this alert was delayed by the phone" else if(adhan)"It is time for $title" else "${intent.getIntExtra("minutes",10)} minutes until $title"
    n.notify(id,id.hashCode(),Notification.Builder(context,channel).setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle("Salah · $title").setContentText(body).setContentIntent(open)
      .setAutoCancel(true).setCategory(Notification.CATEGORY_REMINDER).build())
  }
}
class SalahSystemReceiver:BroadcastReceiver(){
  override fun onReceive(context:Context,intent:Intent){
    val actions=setOf(Intent.ACTION_BOOT_COMPLETED,Intent.ACTION_TIME_CHANGED,Intent.ACTION_TIMEZONE_CHANGED,Intent.ACTION_MY_PACKAGE_REPLACED,"android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED")
    if(intent.action !in actions)return
    val p=goAsync()
    Thread{try{SalahAlarmScheduler(context).restore()}finally{p.finish()}}.start()
  }
}
