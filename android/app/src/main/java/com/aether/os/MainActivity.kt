package com.aether.os

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var loadingScreen: LinearLayout
    private lateinit var errorScreen: LinearLayout
    private lateinit var progressBar: ProgressBar

    private val startUrl: String
        get() = intent.getStringExtra(EXTRA_URL) ?: DEFAULT_URL

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(0xFFF2F4F8.toInt())
        }

        progressBar = ProgressBar(this).apply {
            visibility = View.GONE
        }
        root.addView(progressBar, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            resources.getDimensionPixelSize(R.dimen.loading_bar_height)
        ))

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.mediaPlaybackRequiresUserGesture = false
            webViewClient = AetherWebViewClient()
        }
        root.addView(webView, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.MATCH_PARENT
        ))

        loadingScreen = buildLoadingScreen()
        root.addView(loadingScreen, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.MATCH_PARENT
        ))

        errorScreen = buildErrorScreen()
        root.addView(errorScreen, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.MATCH_PARENT
        ).apply { visibility = LinearLayout.GONE })

        setContentView(root)

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(resolveStartUrl())
        }
    }

    private fun buildLoadingScreen(): LinearLayout {
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = android.view.Gravity.CENTER
            setBackgroundColor(0xFFF2F4F8.toInt())
            addView(TextView(this@MainActivity).apply {
                text = getString(R.string.app_name)
                textSize = 28f
                gravity = android.view.Gravity.CENTER
            })
            addView(TextView(this@MainActivity).apply {
                text = getString(R.string.loading)
                textSize = 14f
                gravity = android.view.Gravity.CENTER
                setPadding(0, resources.getDimensionPixelSize(R.dimen.spacing_small), 0, 0)
            })
        }
    }

    private fun buildErrorScreen(): LinearLayout {
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = android.view.Gravity.CENTER
            setBackgroundColor(0xFFF2F4F8.toInt())
            addView(TextView(this@MainActivity).apply {
                id = View.generateViewId()
                text = getString(R.string.error_title)
                textSize = 18f
                gravity = android.view.Gravity.CENTER
            })
            addView(Button(this@MainActivity).apply {
                text = getString(R.string.retry)
                setOnClickListener { retryLoad() }
            })
        }
    }

    private fun retryLoad() {
        errorScreen.visibility = LinearLayout.GONE
        webView.visibility = View.VISIBLE
        webView.reload()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onBackPressed() {
        if (webView.canGoBack() && errorScreen.visibility != View.VISIBLE) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }

    private inner class AetherWebViewClient : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val url = request.url
            if (url.scheme == "http" || url.scheme == "https") {
                if (isAllowedHost(url.host)) return false
                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, url))
                    true
                } catch (e: Exception) {
                    true
                }
            }
            return try {
                startActivity(Intent(Intent.ACTION_VIEW, url))
                true
            } catch (e: Exception) {
                true
            }
        }

        override fun onPageFinished(view: WebView, url: String) {
            loadingScreen.visibility = LinearLayout.GONE
            progressBar.visibility = View.GONE
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: android.webkit.WebResourceError) {
            if (request.isForMainFrame) showError()
        }

        private fun isAllowedHost(host: String?): Boolean {
            val start = Uri.parse(startUrl).host ?: return false
            return host == start || host?.endsWith(".$start") == true
        }
    }

    private fun showError() {
        progressBar.visibility = View.GONE
        webView.visibility = View.GONE
        errorScreen.visibility = View.VISIBLE
    }

    companion object {
        const val EXTRA_URL = "extra_url"
        const val DEFAULT_URL = "https://example.invalid/"
    }

    private fun resolveStartUrl(): String {
        return try {
            assets.open("index.html").use { "file:///android_asset/index.html" }
        } catch (e: Exception) {
            startUrl
        }
    }
}
