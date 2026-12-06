package lk.salah.alarms
import org.junit.Test
import org.junit.Assert.*
class RecordedAudioPolicyTest {
 @Test fun sizeAndDurationBounds(){
   assertFalse(RecordedAudioPolicy.allowedSize(0));assertTrue(RecordedAudioPolicy.allowedSize(30L*1024*1024));assertFalse(RecordedAudioPolicy.allowedSize(30L*1024*1024+1))
   assertFalse(RecordedAudioPolicy.allowedDuration(999));assertTrue(RecordedAudioPolicy.allowedDuration(600000));assertFalse(RecordedAudioPolicy.allowedDuration(600001))
 }
 @Test fun defaultOffAndQuietModesAlwaysBlock(){
   val ok=listOf(true,true,true,true,true,true,true)
   fun policy(b:List<Boolean>,v:Int=5)=RecordedAudioPolicy.canPlay(b[0],b[1],b[2],b[3],v,b[4],b[5],b[6])
   assertTrue(policy(ok));for(i in ok.indices)assertFalse(policy(ok.mapIndexed{j,v->v&&i!=j}));assertFalse(policy(ok,0))
 }
}
