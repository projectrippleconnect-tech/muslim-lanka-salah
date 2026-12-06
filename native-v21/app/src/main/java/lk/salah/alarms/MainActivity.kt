package lk.salah.alarms

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.*
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.*
import android.widget.FrameLayout
import java.io.ByteArrayInputStream
import kotlin.math.*

class MainActivity:Activity(),SensorEventListener {
  private lateinit var web:WebView
  private lateinit var alarms:SalahAlarmScheduler
  private lateinit var sensors:SensorManager
  private var geoCallback:GeolocationPermissions.Callback?=null
  private var geoOrigin:String?=null
  @Volatile private var declination:Float?=null
  private var lastHeading=0L
  private var initialized=false
  private val origin="https://appassets.androidplatform.net"
  private val path="/salah/index.html"
  private val startUrl=origin+path
  private val locationRequest=120
  private val notificationRequest=121
  private val audioRequest=122
  private lateinit var recorded:RecordedAdhan
  override fun onCreate(savedInstanceState:Bundle?){
    super.onCreate(savedInstanceState)
    alarms=SalahAlarmScheduler(this)
    recorded=RecordedAdhan(this)
    sensors=getSystemService(SensorManager::class.java)
    web=WebView(this)
    val frame=FrameLayout(this);frame.addView(web,FrameLayout.LayoutParams(-1,-1))
    frame.setOnApplyWindowInsetsListener{view,insets->
      if(Build.VERSION.SDK_INT>=30){val b=insets.getInsets(android.view.WindowInsets.Type.systemBars());view.setPadding(b.left,b.top,b.right,b.bottom)}
      else{view.setPadding(insets.systemWindowInsetLeft,insets.systemWindowInsetTop,insets.systemWindowInsetRight,insets.systemWindowInsetBottom)}
      insets
    }
    setContentView(frame)
    web.settings.apply{
      javaScriptEnabled=true;domStorageEnabled=true;setGeolocationEnabled(true)
      allowFileAccess=false;allowContentAccess=false
      mixedContentMode=WebSettings.MIXED_CONTENT_NEVER_ALLOW
      javaScriptCanOpenWindowsAutomatically=false;setSupportMultipleWindows(false)
      setAllowFileAccessFromFileURLs(false);setAllowUniversalAccessFromFileURLs(false)
    }
    web.addJavascriptInterface(Bridge(),"SalahNative")
    web.webViewClient=object:WebViewClient(){
      override fun shouldInterceptRequest(view:WebView,request:WebResourceRequest):WebResourceResponse {
        val uri=request.url
        if(uri.scheme=="https"&&uri.host=="appassets.androidplatform.net"&&uri.port==-1&&uri.path==path&&uri.query==null&&request.method=="GET"&&request.isForMainFrame)
          return WebResourceResponse("text/html","UTF-8",assets.open("salah.html"))
        return WebResourceResponse("text/plain","UTF-8",403,"Blocked",mapOf("Cache-Control" to "no-store"),ByteArrayInputStream(ByteArray(0)))
      }
      override fun shouldOverrideUrlLoading(view:WebView,request:WebResourceRequest):Boolean {
        if(request.url.toString()==startUrl)return false
        if(request.isForMainFrame&&request.hasGesture())openExternal(request.url)
        return true
      }
      override fun onPageFinished(view:WebView,url:String){
        if(url==startUrl){initialized=true;pushStatus()}
      }
    }
    web.webChromeClient=object:WebChromeClient(){
      override fun onGeolocationPermissionsShowPrompt(o:String,callback:GeolocationPermissions.Callback){
        if(o.trimEnd('/')!=origin){callback.invoke(o,false,false);return}
        if(hasLocation()){callback.invoke(o,true,false);return}
        geoCallback?.invoke(geoOrigin,false,false)
        geoCallback=callback;geoOrigin=o
        requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION),locationRequest)
      }
      override fun onPermissionRequest(request:PermissionRequest){request.deny()}
      override fun onCreateWindow(view:WebView,isDialog:Boolean,isUserGesture:Boolean,resultMsg:android.os.Message):Boolean=false
    }
    web.loadUrl(startUrl)
  }
  private fun hasLocation()=checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED||
    checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED
  private fun openExternal(uri:Uri){
    if(uri.scheme!="https"||uri.host.isNullOrBlank()||uri.host=="appassets.androidplatform.net"||uri.userInfo!=null)return
    try{startActivity(Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE))}catch(_:Exception){}
  }
  private fun pushStatus(){
    if(initialized&&!isDestroyed)web.evaluateJavascript("window.nativeResume?.()",null)
  }
  inner class Bridge {
    @JavascriptInterface fun replacePlan(json:String):String=alarms.replace(json)
    @JavascriptInterface fun clearPlan():String=alarms.clear()
    @JavascriptInterface fun status():String=alarms.status()
    @JavascriptInterface fun ready():Boolean=alarms.ready()
    @JavascriptInterface fun enabled():Boolean=alarms.optedIn()
    @JavascriptInterface fun setEnabled(enabled:Boolean):String { if(!enabled)stopService(Intent(this@MainActivity,RecordedAdhanService::class.java));return alarms.setEnabled(enabled) }
    @JavascriptInterface fun recordedStatus():String=recorded.status()
    @JavascriptInterface fun hasRecording():Boolean=recorded.hasRecording()
    @JavascriptInterface fun recordedEnabled():Boolean=recorded.enabled()
    @JavascriptInterface fun setRecordedEnabled(enabled:Boolean):String=recorded.setEnabled(enabled)
    @JavascriptInterface fun removeAdhan():String=recorded.remove()
    @JavascriptInterface fun chooseAdhan(){runOnUiThread{try{startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).setType("audio/*").addCategory(Intent.CATEGORY_OPENABLE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION),audioRequest)}catch(_:Exception){android.widget.Toast.makeText(this@MainActivity,"No audio picker available",android.widget.Toast.LENGTH_SHORT).show()}}}
    @JavascriptInterface fun location(lat:Double,lon:Double){
      if(!lat.isFinite()||!lon.isFinite()||lat !in -90.0..90.0||lon !in -180.0..180.0)return
      declination=GeomagneticField(lat.toFloat(),lon.toFloat(),0f,System.currentTimeMillis()).declination
    }
    @JavascriptInterface fun clearLocation(){declination=null}
    @JavascriptInterface fun notifications(){runOnUiThread{
      if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)
        requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS),notificationRequest)
      else if(!alarms.notificationAllowed())startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,packageName))
      else pushStatus()
    }}
    @JavascriptInterface fun exactAlarms(){runOnUiThread{
      if(Build.VERSION.SDK_INT>=31&&!alarms.exactAllowed())try{startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+packageName)))}catch(_:Exception){}
      else pushStatus()
    }}
    @JavascriptInterface fun external(url:String){if(url.length<=2048)runOnUiThread{openExternal(Uri.parse(url))}}
  }
  override fun onActivityResult(requestCode:Int,resultCode:Int,data:Intent?){
    super.onActivityResult(requestCode,resultCode,data)
    if(requestCode!=audioRequest||resultCode!=RESULT_OK)return
    val uri=data?.data?:return
    Thread{
      val result=recorded.import(uri)
      runOnUiThread{if(!isDestroyed){android.widget.Toast.makeText(this,result,android.widget.Toast.LENGTH_LONG).show();pushStatus()}}
    }.start()
  }
  override fun onRequestPermissionsResult(requestCode:Int,permissions:Array<out String>,grantResults:IntArray){
    super.onRequestPermissionsResult(requestCode,permissions,grantResults)
    if(requestCode==locationRequest){geoCallback?.invoke(geoOrigin,hasLocation(),false);geoCallback=null;geoOrigin=null}
    if(requestCode==notificationRequest){alarms.restore();pushStatus()}
  }
  override fun onResume(){
    super.onResume();if(!::web.isInitialized)return
    web.onResume()
    sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)?.let{sensors.registerListener(this,it,SensorManager.SENSOR_DELAY_UI)}
    alarms.restore();pushStatus()
  }
  override fun onPause(){
    sensors.unregisterListener(this);declination=null
    if(::web.isInitialized){web.evaluateJavascript("window.nativeHeading?.(0,false,true)",null);web.onPause()}
    super.onPause()
  }
  override fun onDestroy(){
    if(::web.isInitialized){web.removeJavascriptInterface("SalahNative");web.destroy()}
    super.onDestroy()
  }
  override fun onAccuracyChanged(sensor:Sensor?,accuracy:Int){}
  override fun onSensorChanged(event:SensorEvent){
    if(!initialized||event.sensor.type!=Sensor.TYPE_ROTATION_VECTOR)return
    val now=android.os.SystemClock.elapsedRealtime();if(now-lastHeading<250)return;lastHeading=now
    val matrix=FloatArray(9);val angles=FloatArray(3)
    SensorManager.getRotationMatrixFromVector(matrix,event.values);SensorManager.getOrientation(matrix,angles)
    val pitch=abs(Math.toDegrees(angles[1].toDouble()));val roll=abs(Math.toDegrees(angles[2].toDouble()))
    val flat=pitch<=45&&roll<=45&&resources.configuration.orientation==android.content.res.Configuration.ORIENTATION_PORTRAIT
    val correction=declination;val heading=(Math.toDegrees(angles[0].toDouble())+(correction?:0f)+360)%360
    if(!heading.isFinite())return
    val accuracyOk=event.values.size>=5&&event.values[4].isFinite()&&event.values[4]>=0&&Math.toDegrees(event.values[4].toDouble())<=20||
        event.values.size<5&&event.accuracy>=SensorManager.SENSOR_STATUS_ACCURACY_MEDIUM
    val quality=flat&&accuracyOk&&correction!=null
    web.evaluateJavascript("window.nativeHeading?.($heading,$quality,${!flat})",null)
  }
}
