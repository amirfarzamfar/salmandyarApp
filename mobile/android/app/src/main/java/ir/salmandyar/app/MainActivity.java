package ir.salmandyar.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    // نکته: عمداً از EdgeToEdge.enable استفاده نمی‌شود تا پیکربندی Status Bar
    // (backgroundColor + overlaysWebView:false) روی دستگاه‌های Android 14 و
    // پایین‌تر اعمال شود. در Android 15+ سیستم خودش edge-to-edge را تحمیل
    // می‌کند و رنگ نوار وضعیت (طبق مستندات Capacitor) نادیده گرفته می‌شود.
}
