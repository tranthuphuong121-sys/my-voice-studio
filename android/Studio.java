package vn.may.voicestudio;
import android.app.Activity;
import android.os.Bundle;
import android.net.Uri;
import android.provider.MediaStore;
import android.content.*;
import android.content.pm.PackageManager;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import android.media.*;
import android.util.Base64;
import java.io.*;
import java.util.*;

public class Studio extends Activity {
  final String home="http://127.0.0.1:8764/";
  WebView view;
  PermissionRequest pending;
  ValueCallback<Uri[]> picker;
  Export export=new Export();
  Mic mic=new Mic();
  File localUI(){return new File(getFilesDir(),"index.html");}
  void notice(String text){runOnUiThread(()->Toast.makeText(this,text,Toast.LENGTH_LONG).show());}
  public final class Mic {
    AudioRecord rec;
    ByteArrayOutputStream pcm;
    volatile boolean active;
    Thread worker;
    @JavascriptInterface public synchronized boolean start(){
      if(active)return false;
      if(checkSelfPermission("android.permission.RECORD_AUDIO")!=PackageManager.PERMISSION_GRANTED){
        requestPermissions(new String[]{"android.permission.RECORD_AUDIO"},53);
        return false;
      }
      int sr=48000,min=AudioRecord.getMinBufferSize(sr,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT);
      if(min<=0)return false;
      try{
        rec=new AudioRecord(MediaRecorder.AudioSource.MIC,sr,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT,Math.max(min*2,16384));
        if(rec.getState()!=AudioRecord.STATE_INITIALIZED){rec.release();rec=null;return false;}
        pcm=new ByteArrayOutputStream();
        active=true;
        rec.startRecording();
        worker=new Thread(()->{
          byte[] buf=new byte[4096];
          while(active){
            int n=rec.read(buf,0,buf.length);
            if(n>0)synchronized(pcm){pcm.write(buf,0,n);}
          }
        });
        worker.start();
        return true;
      }catch(Exception e){stop();return false;}
    }
    @JavascriptInterface public synchronized String stop(){
      active=false;
      if(worker!=null){try{worker.join(800);}catch(Exception ignored){}worker=null;}
      if(rec!=null){try{rec.stop();}catch(Exception ignored){}try{rec.release();}catch(Exception ignored){}rec=null;}
      if(pcm==null||pcm.size()==0){pcm=null;return "";}
      byte[] data=pcm.toByteArray();pcm=null;
      return Base64.encodeToString(data,Base64.NO_WRAP);
    }
  }
  // Scoped storage, no access to existing files.
  public final class Export {
    OutputStream stream;
    Uri uri;
    synchronized void abort(){
      try{if(stream!=null)stream.close();}catch(Exception ignored){}
      if(uri!=null)try{getContentResolver().delete(uri,null,null);}catch(Exception ignored){}
      uri=null;stream=null;
    }
    @JavascriptInterface public synchronized boolean begin(String name){
      if(stream!=null)return false;
      try{
        name=name.replaceAll("[^\\p{L}\\p{N} ._-]","_").replaceFirst("^\\.+","");
        if(name.length()>150||!name.toLowerCase(Locale.ROOT).matches(".+\\.(wav|zip|json|srt|mp3|mp4|m4a|ogg|webm|mpeg|aac|flac|bin|opus|x-wav|x-m4a|3gp)"))name="Studio-"+System.currentTimeMillis()+".bin";
        ContentValues values=new ContentValues();
        values.put("_display_name",name);values.put("relative_path","Download/MyVoiceStudio");
        values.put("mime_type",name.endsWith(".wav")?"audio/wav":name.endsWith(".zip")?"application/zip":"application/octet-stream");
        values.put("is_pending",1);
        uri=getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI,values);
        stream=getContentResolver().openOutputStream(uri);
        return stream!=null;
      }catch(Exception e){abort();return false;}
    }
    @JavascriptInterface public synchronized boolean write(String chunk){
      try{stream.write(Base64.decode(chunk,Base64.DEFAULT));return true;}catch(Exception e){abort();return false;}
    }
    @JavascriptInterface public synchronized boolean finish(boolean keep){
      if(!keep){abort();return false;}
      try{
        stream.close();
        ContentValues v=new ContentValues();v.put("is_pending",0);
        if(getContentResolver().update(uri,v,null,null)!=1)throw new IOException();
        uri=null;stream=null;notice("Đã lưu trong Download/MyVoiceStudio");return true;
      }catch(Exception e){abort();return false;}
    }
    @JavascriptInterface public synchronized boolean saveUI(String html){
      if(html==null||!html.contains("<html"))return false;
      try{
        File tmp=new File(getFilesDir(),"index.tmp");
        try(FileOutputStream fos=new FileOutputStream(tmp)){fos.write(html.getBytes("UTF-8"));}
        if(!tmp.renameTo(localUI()))return false;
        runOnUiThread(()->view.reload());
        return true;
      }catch(Exception e){return false;}
    }
  }
  protected void onCreate(Bundle state){
    super.onCreate(state);
    view=new WebView(this);
    setContentView(view);
    view.setOnApplyWindowInsetsListener((v,w)->{v.setPadding(w.getSystemWindowInsetLeft(),w.getSystemWindowInsetTop(),w.getSystemWindowInsetRight(),w.getSystemWindowInsetBottom());return w.consumeSystemWindowInsets();});
    WebSettings cfg=view.getSettings();
    cfg.setJavaScriptEnabled(true);cfg.setDomStorageEnabled(true);
    cfg.setAllowFileAccess(false);cfg.setAllowContentAccess(false);
    cfg.setMediaPlaybackRequiresUserGesture(false);
    view.addJavascriptInterface(export,"StudioExport");
    view.addJavascriptInterface(mic,"StudioMic");
    view.setWebViewClient(new WebViewClient(){
      public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return !home.equals(r.getUrl().toString());}
      public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
        Uri u=r.getUrl();
        if(home.equals(u.toString()))try{
          File custom=localUI();
          InputStream in=custom.exists()?new FileInputStream(custom):getAssets().open("index.html");
          WebResourceResponse a=new WebResourceResponse("text/html","utf-8",in);
          Map<String,String> h=new HashMap<>();
          h.put("Content-Security-Policy","default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src blob: data:; img-src data:; connect-src http://*:8766; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
          a.setResponseHeaders(h);return a;
        }catch(IOException ignored){}
        if(!r.isForMainFrame()&&u.getPort()==8766&&"/bridge".equals(u.getPath())&&("POST".equals(r.getMethod())||"OPTIONS".equals(r.getMethod())))return null;
        return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
      }
    });
    view.setWebChromeClient(new WebChromeClient(){
      public void onPermissionRequest(PermissionRequest r){
        String[] kinds=r.getResources();
        if(!r.getOrigin().toString().matches("http://127[.]0[.]0[.]1:8764/?")||pending!=null||kinds.length!=1){r.deny();return;}
        boolean camera=kinds[0].equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE);
        if(!camera&&!kinds[0].equals(PermissionRequest.RESOURCE_AUDIO_CAPTURE)){r.deny();return;}
        String permission=camera?"android.permission.CAMERA":"android.permission.RECORD_AUDIO";
        if(checkSelfPermission(permission)==PackageManager.PERMISSION_GRANTED)r.grant(kinds);
        else{pending=r;requestPermissions(new String[]{permission},51);}
      }
      public void onPermissionRequestCanceled(PermissionRequest r){if(pending==r)pending=null;}
      public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> c,FileChooserParams params){
        if(picker!=null)picker.onReceiveValue(null);
        picker=c;
        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        try{startActivityForResult(intent,52);}catch(Exception e){picker=null;c.onReceiveValue(null);}
        return true;
      }
    });
    view.loadUrl(home);
  }
  public void onRequestPermissionsResult(int req,String[] perms,int[] results){
    if(req==51&&pending!=null){PermissionRequest r=pending;pending=null;
      if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)r.grant(r.getResources());else r.deny();}
  }
  protected void onActivityResult(int req,int result,Intent data){
    super.onActivityResult(req,result,data);
    if(req==52&&picker!=null){Uri u=result==RESULT_OK&&data!=null?data.getData():null;picker.onReceiveValue(u!=null&&"content".equals(u.getScheme())?new Uri[]{u}:null);picker=null;}
  }
  protected void onDestroy(){mic.stop();export.abort();view.destroy();super.onDestroy();}
}
