package ir.salmandyar.app;

import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    // نکته: عمداً از EdgeToEdge.enable استفاده نمی‌شود تا پیکربندی Status Bar
    // (backgroundColor + overlaysWebView:false) روی دستگاه‌های Android 14 و
    // پایین‌تر اعمال شود. در Android 15+ سیستم خودش edge-to-edge را تحمیل
    // می‌کند و رنگ نوار وضعیت (طبق مستندات Capacitor) نادیده گرفته می‌شود.

    /**
     * فاز ۷ — دکمهٔ بازگشت اندروید (Android Back):
     *
     * BridgeActivity کپسیتور هیچ هندلری برای دکمهٔ Back ثبت نمی‌کند. در نتیجه
     * رفتار پیش‌فرض سیستم، Activity را فوراً تمام (finish) می‌کرد و اپ در هر
     * صفحه‌ای — حتی میان‌صفحه‌های SPA — به لانچر می‌رفت.
     *
     * این هندلر مطابق قرارداد پروژه عمل می‌کند:
     *   ۱) اگر WebView تاریخچهٔ عقب‌رفتنی دارد (ناوبری سمت کلاینت در همان WebView)،
     *      ابتدا در تاریخچهٔ WebView عقب می‌رود (goBack) و popstate در SPA رخ می‌دهد.
     *   ۲) اگر در «ریشه» هستیم (تاریخچه‌ای نیست)، رفتار پیش‌فرض سیستم (خروج از اپ)
     *      اعمال می‌شود.
     *
     * این تغییر فقط مخصوص پوشهٔ mobile است و هیچ تأثیری روی Frontend/Backend ندارد.
     */
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // فاز ۸ — محافظت از محتوای حساس (سالمندیار، دادهٔ بیمار):
        // FLAG_SECURE از گرفتن اسکرین‌شات، ضبط صفحه و نمایش پیش‌نمایش محتوا در
        // «اپ‌های اخیر» (Recents) جلوگیری می‌کند. این پرچم صرفاً روی نمایش اثر
        // دارد و هیچ اثری بر عملکرد عادی WebView، احراز هویت یا ناوبری ندارد.
        getWindow().setFlags(
            WindowManager.LayoutParams.FLAG_SECURE,
            WindowManager.LayoutParams.FLAG_SECURE
        );

        registerBackNavigation();
    }

    private void registerBackNavigation() {
        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    WebView webView = bridge != null ? bridge.getWebView() : null;
                    if (webView != null && webView.canGoBack()) {
                        webView.goBack();
                        return;
                    }
                    // در ریشه: این کالبک را موقتاً غیرفعال می‌کنیم تا رفتار
                    // پیش‌فرض سیستم (خروج از اپلیکیشن) اجرا شود.
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        );
    }

    /**
     * فاز ۷ — پایداری نشست احراز هویت:
     *
     * WebView کوکی‌هایی که از طریق document.cookie نوشته می‌شوند را به‌صورت خودکار
     * روی دیسک ذخیره نمی‌کند و Capacitor هم در چرخهٔ عمر (onPause/onStop/onDestroy)
     * فراخوانی CookieManager.flush() را انجام نمی‌دهد. در نتیجه با بسته‌شدن کامل
     * اپلیکیشن، کوکی احراز هویت (salmandyar_auth_token) از بین می‌رفت و Frontend در
     * syncAuthSessionFromBrowserState آن را «نشست نامعتبر» تلقی کرده و توکن ذخیره‌شده
     * را پاک می‌کرد (کاربر باید دوباره وارد می‌شد).
     *
     * با flush کردن در onPause، کوکی نشست روی دیسک پایدار می‌شود و ورود کاربر بین
     * اجراهای مختلف اپلیکیشن حفظ می‌گردد. این تغییر فقط مخصوص پوشهٔ mobile است و
     * هیچ تأثیری روی Backend/احراز هویت ندارد.
     */
    @Override
    public void onPause() {
        super.onPause();
        persistWebViewCookies();
    }

    @Override
    public void onStop() {
        super.onStop();
        persistWebViewCookies();
    }

    private void persistWebViewCookies() {
        try {
            CookieManager.getInstance().flush();
        } catch (Exception ignored) {
            // خطای flush هرگز نباید چرخهٔ عمر اپلیکیشن را متوقف کند.
        }
    }
}
