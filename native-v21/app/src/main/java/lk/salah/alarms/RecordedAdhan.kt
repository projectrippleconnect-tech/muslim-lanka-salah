package lk.salah.alarms

import android.app.NotificationManager
import android.content.Context
import android.media.AudioManager
import android.media.MediaMetadataRetriever
import android.net.Uri
import java.io.File
import java.io.FileOutputStream

/** Local opt-in recording. No upload, remote URI storage, broad file permissions or bundled audio. */
class RecordedAdhan(private val context:Context) {
    companion object { private val lock=Any(); private const val limit=30L*1024*1024 }
    private val prefs=context.getSharedPreferences("salah_recorded_adhan",Context.MODE_PRIVATE)
    val file=File(context.filesDir,"user_adhan.audio")
    fun hasRecording()=file.isFile&&file.length() in 1..limit
    fun enabled()=hasRecording()&&prefs.getBoolean("enabled",false)
    fun status():String=when {
        !hasRecording()->"No recording selected · Android system tone"
        enabled()->"Recording saved on this device · enabled for at-time prayer alerts"
        else->"Recording saved on this device · system tone selected"
    }
    fun setEnabled(value:Boolean):String=synchronized(lock) {
        prefs.edit().putBoolean("enabled",value&&hasRecording()).commit()
        if(!value)context.stopService(android.content.Intent(context,RecordedAdhanService::class.java))
        status()
    }
    fun remove():String=synchronized(lock) {
        setEnabled(false);file.delete();status()
    }
    fun import(uri:Uri):String=synchronized(lock) {
        if(uri.scheme!="content")return@synchronized "Choose a local audio document"
        val tmp=File(context.filesDir,"user_adhan.tmp")
        try {
            val type=context.contentResolver.getType(uri)
            if(type!=null&&!type.startsWith("audio/")&&type!="application/octet-stream")return@synchronized "Choose an audio document"
            context.contentResolver.openInputStream(uri)?.use{input->
                FileOutputStream(tmp).use{out->
                    val buffer=ByteArray(16384);var count=0L
                    while(true){val n=input.read(buffer);if(n<0)break;count+=n;require(count<=limit);out.write(buffer,0,n)}
                    out.fd.sync()
                }
            }?:return@synchronized "Audio document could not be read"
            require(RecordedAudioPolicy.allowedSize(tmp.length()))
            val metadata=MediaMetadataRetriever()
            try{
                metadata.setDataSource(tmp.absolutePath)
                val duration=metadata.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()
                require(metadata.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO)=="yes"&&duration!=null&&RecordedAudioPolicy.allowedDuration(duration))
                require(metadata.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO)!="yes")
            }finally{metadata.release()}
            // A valid new file replaces the previous one atomically. It never opts in automatically.
            context.stopService(android.content.Intent(context,RecordedAdhanService::class.java))
            require(tmp.renameTo(file));prefs.edit().putBoolean("enabled",false).commit()
            status()
        }catch(_:Exception){"Recording not saved · choose playable audio under 30 MB and 10 minutes"}
        finally{tmp.delete()}
    }
    /** Conservatively honor system quiet modes and notification/audio preferences. */
    fun soundAllowed():Boolean {
        val n=context.getSystemService(NotificationManager::class.java)
        val a=context.getSystemService(AudioManager::class.java)
        val prayer=n.getNotificationChannel("salah_prayer_v19")
        val playback=n.getNotificationChannel(RecordedAdhanService.CHANNEL)
        val recordedAlert=n.getNotificationChannel("salah_recorded_prayer_v21")
        val scheduler=SalahAlarmScheduler(context)
        return RecordedAudioPolicy.canPlay(enabled(),scheduler.optedIn(),scheduler.notificationAllowed(),a.ringerMode==AudioManager.RINGER_MODE_NORMAL,
            a.getStreamVolume(AudioManager.STREAM_NOTIFICATION),n.currentInterruptionFilter==NotificationManager.INTERRUPTION_FILTER_ALL,
            prayer==null||prayer.importance>=NotificationManager.IMPORTANCE_DEFAULT&&prayer.sound!=null,
            (playback==null||playback.importance>NotificationManager.IMPORTANCE_NONE)&&(recordedAlert==null||recordedAlert.importance>=NotificationManager.IMPORTANCE_DEFAULT))
    }
}
