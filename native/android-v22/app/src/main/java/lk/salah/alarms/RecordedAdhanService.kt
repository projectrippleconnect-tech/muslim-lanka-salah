package lk.salah.alarms

import android.app.*
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.*
import android.os.*

/** Only initiated by an opted-in, consumed exact prayer alarm. Stops on focus loss, quiet mode, stop action or completion. */
class RecordedAdhanService:Service() {
    companion object { const val CHANNEL="salah_recorded_adhan_playback_v21"; const val STOP="lk.muslimlanka.salah.STOP_ADHAN"; const val PLAY="lk.muslimlanka.salah.PLAY_ADHAN"; private const val NOTICE=21019 }
    private var player:MediaPlayer?=null
    private var request:AudioFocusRequest?=null
    private val handler=Handler(Looper.getMainLooper())
    private val audio by lazy{getSystemService(AudioManager::class.java)}
    private val recording by lazy{RecordedAdhan(this)}
    private val guard=object:Runnable {
        override fun run(){ if(!recording.soundAllowed()){stopSelf();return};handler.postDelayed(this,1000) }
    }
    override fun onBind(intent:Intent?)=null
    override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int {
        if(intent?.action==STOP){stopSelf();return START_NOT_STICKY}
        if(intent?.action!=PLAY){stopSelf();return START_NOT_STICKY}
        val prayer=intent.getStringExtra("prayer")?.takeIf{it in PrayerPlan.prayers}?:run{stopSelf();return START_NOT_STICKY}
        release()
        val n=getSystemService(NotificationManager::class.java)
        n.createNotificationChannel(NotificationChannel(CHANNEL,"Recorded adhan playback",NotificationManager.IMPORTANCE_LOW).apply{setSound(null,null);enableVibration(false)})
        val open=PendingIntent.getActivity(this,0,Intent(this,MainActivity::class.java),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val stop=PendingIntent.getService(this,1,Intent(this,RecordedAdhanService::class.java).setAction(STOP),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val notice=Notification.Builder(this,CHANNEL).setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle("Salah · "+prayer.replaceFirstChar{it.uppercase()}).setContentText("Recorded adhan · tap Stop to end playback")
            .setContentIntent(open).addAction(Notification.Action.Builder(android.R.drawable.ic_media_pause,"Stop",stop).build())
            .setOngoing(true).setOnlyAlertOnce(true).setVisibility(Notification.VISIBILITY_PRIVATE).build()
        try{
            if(Build.VERSION.SDK_INT>=29)startForeground(NOTICE,notice,ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
            else startForeground(NOTICE,notice)
            if(!recording.soundAllowed()){stopSelf();return START_NOT_STICKY}
            val attrs=AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build()
            val f=AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(attrs).setWillPauseWhenDucked(true)
                .setOnAudioFocusChangeListener({change->if(change!=AudioManager.AUDIOFOCUS_GAIN)stopSelf()},handler).build()
            request=f
            if(audio.requestAudioFocus(f)!=AudioManager.AUDIOFOCUS_REQUEST_GRANTED){stopSelf();return START_NOT_STICKY}
            val p=MediaPlayer();player=p
            p.setAudioAttributes(attrs);p.setWakeMode(this,PowerManager.PARTIAL_WAKE_LOCK);p.isLooping=false
            p.setDataSource(recording.file.absolutePath)
            p.setOnPreparedListener{if(recording.soundAllowed()&&it.duration in 1..600000)it.start() else stopSelf()}
            p.setOnCompletionListener{stopSelf()}
            p.setOnErrorListener{_,_,_->stopSelf();true}
            p.prepareAsync()
            handler.postDelayed(guard,1000);handler.postDelayed({stopSelf()},605000)
        }catch(_:Exception){stopSelf()}
        return START_NOT_STICKY
    }
    private fun release(){
        handler.removeCallbacksAndMessages(null)
        player?.let{try{it.release()}catch(_:Exception){}};player=null
        request?.let{try{audio.abandonAudioFocusRequest(it)}catch(_:Exception){}};request=null
    }
    override fun onDestroy(){release();stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy()}
}
