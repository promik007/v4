package com.parthosaha.hourlysms;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeSendPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
