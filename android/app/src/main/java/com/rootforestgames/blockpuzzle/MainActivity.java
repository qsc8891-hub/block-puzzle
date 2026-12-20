package com.rootforestgames.blockpuzzle;

import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

// 블록 퍼즐 안드로이드 앱 (마총사 MainActivity를 가져옴)
//  - EdgeToEdge: 화면 끝까지 그리고 노치 여백은 게임이 맞춤 (capacitor.config.json SystemBars insetsHandling 'css')
//    super.onCreate 뒤에 둔다 (앞에 두면 시작 테마로 창이 먼저 만들어져 예전 '제목 줄'이 남음)
//  - 상태 바·아래 버튼 줄(홈·뒤로)은 숨김. 화면 끝을 밀면 잠깐 나왔다가 다시 숨음
//  - 게임 칸 바깥은 게임 바탕색
public class MainActivity extends BridgeActivity {
    private static final int SKY = 0xFF3A8CF0; // 게임 바탕색

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this, SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT));
        getWindow().setBackgroundDrawable(new ColorDrawable(SKY));
        hideBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    private void hideBars() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.systemBars());
    }
}
