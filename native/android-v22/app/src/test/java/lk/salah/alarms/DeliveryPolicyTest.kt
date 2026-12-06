package lk.salah.alarms

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DeliveryPolicyTest {
  @Test fun classifiesDeliveryAge() {
    assertEquals(DeliveryPolicy.Outcome.DROP, DeliveryPolicy.classify(-1))
    assertEquals(DeliveryPolicy.Outcome.ON_TIME, DeliveryPolicy.classify(0))
    assertEquals(DeliveryPolicy.Outcome.ON_TIME, DeliveryPolicy.classify(90_000))
    assertEquals(DeliveryPolicy.Outcome.LATE, DeliveryPolicy.classify(90_001))
    assertEquals(DeliveryPolicy.Outcome.LATE, DeliveryPolicy.classify(600_000))
    assertEquals(DeliveryPolicy.Outcome.DROP, DeliveryPolicy.classify(600_001))
  }
  @Test fun lateOnlyForAdhanAndNeverWithRecording() {
    assertTrue(DeliveryPolicy.shouldNotify(DeliveryPolicy.Outcome.LATE, adhan = true))
    assertFalse(DeliveryPolicy.shouldNotify(DeliveryPolicy.Outcome.LATE, adhan = false))
    assertFalse(DeliveryPolicy.shouldNotify(DeliveryPolicy.Outcome.DROP, adhan = true))
    assertTrue(DeliveryPolicy.playRecording(DeliveryPolicy.Outcome.ON_TIME))
    assertFalse(DeliveryPolicy.playRecording(DeliveryPolicy.Outcome.LATE))
  }
}
