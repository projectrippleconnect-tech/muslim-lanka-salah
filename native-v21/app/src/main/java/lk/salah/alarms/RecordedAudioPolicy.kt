package lk.salah.alarms
/** Pure policy so quiet-mode restrictions can be regression-tested outside a phone. */
object RecordedAudioPolicy {
    fun allowedSize(bytes:Long)=bytes in 1L..(30L*1024L*1024L)
    fun allowedDuration(milliseconds:Long)=milliseconds in 1000L..600000L
    fun canPlay(recordedEnabled:Boolean,remindersEnabled:Boolean,notificationAllowed:Boolean,ringerNormal:Boolean,notificationVolume:Int,dndAllowsAll:Boolean,prayerChannelAudible:Boolean,recordedChannelAllowed:Boolean)=
        recordedEnabled&&remindersEnabled&&notificationAllowed&&ringerNormal&&notificationVolume>0&&dndAllowsAll&&prayerChannelAudible&&recordedChannelAllowed
}
