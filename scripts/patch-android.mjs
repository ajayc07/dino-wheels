// Run after `npx cap add android`: landscape, full screen, Android TV, our icon.
import { readFileSync, writeFileSync, readdirSync, copyFileSync, rmSync, mkdirSync } from 'node:fs';

const main = 'android/app/src/main';
const edit = (file, fn) => writeFileSync(file, fn(readFileSync(file, 'utf8')));

// appCategory=game: Android 16 ignores the landscape lock on tablets for apps that are not games.
// enableOnBackInvokedCallback=false: otherwise Android 16 never sends Back to dispatchKeyEvent below.
edit(`${main}/AndroidManifest.xml`, (x) => {
  if (x.includes('LEANBACK_LAUNCHER')) return x;
  return x
    .replace('<application', '<uses-feature android:name="android.hardware.touchscreen" android:required="false" />\n    <uses-feature android:name="android.software.leanback" android:required="false" />\n    <uses-feature android:name="android.hardware.gamepad" android:required="false" />\n    <uses-permission android:name="android.permission.VIBRATE" />\n\n    <application\n        android:appCategory="game"\n        android:enableOnBackInvokedCallback="false"\n        android:banner="@drawable/tv_banner"')
    .replace('<activity', '<activity\n            android:screenOrientation="sensorLandscape"')
    .replace('<category android:name="android.intent.category.LAUNCHER" />', '<category android:name="android.intent.category.LAUNCHER" />\n                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />');
});

writeFileSync(`${main}/java/com/ajayc/dinowheels/MainActivity.java`, `package com.ajayc.dinowheels;

import android.os.Bundle;
import android.view.KeyEvent;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    private void hideBars() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.systemBars());
    }

    // Android turns an unhandled joystick B into "Back", which would close the game.
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getKeyCode() == KeyEvent.KEYCODE_BACK && (event.getFlags() & KeyEvent.FLAG_FALLBACK) != 0) return true;
        return super.dispatchKeyEvent(event);
    }
}
`);

const res = `${main}/res`;
rmSync(`${res}/mipmap-anydpi-v26`, { recursive: true, force: true });
for (const dir of readdirSync(res).filter((d) => d.startsWith('mipmap-'))) {
  for (const name of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground']) copyFileSync('public/icons/icon-192.png', `${res}/${dir}/${name}.png`);
}
mkdirSync(`${res}/drawable-xhdpi`, { recursive: true });
copyFileSync('public/icons/tv-banner.png', `${res}/drawable-xhdpi/tv_banner.png`);
console.log('Android project patched.');
