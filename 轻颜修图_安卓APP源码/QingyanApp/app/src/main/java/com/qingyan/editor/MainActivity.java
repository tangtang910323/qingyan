package com.qingyan.editor;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;

public class MainActivity extends AppCompatActivity {
    private WebView web;
    private ValueCallback<Uri[]> filePathCallback;
    private static final int FILE_CHOOSER = 1001;
    private static final int PERM_REQ = 2001;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setStatusBarColor(Color.parseColor("#1a1a2e"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        // 运行时申请存储/相机权限（拍照与相册导入）
        ensurePerms();

        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        web.setBackgroundColor(Color.parseColor("#1a1a2e"));
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient(){
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb,
                                              WebChromeClient.FileChooserParams p){
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("image/*");
                try { startActivityForResult(Intent.createChooser(i,"选择图片"), FILE_CHOOSER); }
                catch (Exception e){ filePathCallback=null; return false; }
                return true;
            }
        });
        // 加载打包在 APP 内的网页（离线可用）
        web.loadUrl("file:///android_asset/www/index.html");
    }

    private void ensurePerms(){
        String[] need;
        if (Build.VERSION.SDK_INT >= 33)
            need = new String[]{Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.CAMERA};
        else
            need = new String[]{Manifest.permission.READ_EXTERNAL_STORAGE, Manifest.permission.CAMERA};
        java.util.List<String> missing = new java.util.ArrayList<>();
        for (String p: need)
            if (ActivityCompat.checkSelfPermission(this,p)!=PackageManager.PERMISSION_GRANTED)
                missing.add(p);
        if (!missing.isEmpty())
            ActivityCompat.requestPermissions(this, missing.toArray(new String[0]), PERM_REQ);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data){
        super.onActivityResult(req,res,data);
        if (req==FILE_CHOOSER && filePathCallback!=null){
            Uri[] result=null;
            if (res==Activity.RESULT_OK && data!=null){
                result = WebChromeClient.FileChooserParams.parseResult(res,data);
            }
            filePathCallback.onReceiveValue(result);
            filePathCallback=null;
        }
    }

    @Override
    public void onBackPressed(){
        if (web!=null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
