import SwiftUI
import WebKit

// Flight Arcade: a thin native shell around the bundled HTML games.
// The games are copied into the app at build time (see the "Copy web games" build phase),
// so everything runs offline. Progress is kept in the web view's localStorage.

private let arcadeBackground = UIColor(red: 0x0f/255, green: 0x14/255, blue: 0x20/255, alpha: 1)

@main
struct FlightArcadeApp: App {
    var body: some Scene {
        WindowGroup {
            ArcadeWebView()
                .ignoresSafeArea()
                .background(Color(arcadeBackground))
                .preferredColorScheme(.dark)
        }
    }
}

struct ArcadeWebView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()          // persistent storage for saved progress
        config.allowsInlineMediaPlayback = true

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.isOpaque = false
        webView.backgroundColor = arcadeBackground
        webView.scrollView.backgroundColor = arcadeBackground
        webView.scrollView.contentInsetAdjustmentBehavior = .never   // pages handle the notch via env(safe-area-inset-*)
        webView.allowsBackForwardNavigationGestures = true
        webView.uiDelegate = context.coordinator
        #if DEBUG
        if #available(iOS 16.4, *) { webView.isInspectable = true }
        #endif

        var page = "index.html"
        #if DEBUG
        // Test hooks: `-page climber.html` opens a game directly; `-selfTest YES` checks saved storage survives relaunch.
        if let p = UserDefaults.standard.string(forKey: "page") { page = p }
        webView.navigationDelegate = context.coordinator
        #endif
        if let dir = Bundle.main.url(forResource: "web", withExtension: nil) {
            webView.loadFileURL(dir.appendingPathComponent(page), allowingReadAccessTo: dir)
        }
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    /// Shows the games' alert / confirm / prompt dialogs (renaming players, resetting progress).
    final class Coordinator: NSObject, WKUIDelegate, WKNavigationDelegate {
        #if DEBUG
        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            guard UserDefaults.standard.bool(forKey: "selfTest") else { return }
            let js = "(() => { const prev = localStorage.getItem('selftest'); localStorage.setItem('selftest', String(Date.now())); return (prev || 'none') + ' | ' + document.title + ' | hits=' + document.querySelectorAll('.hit,canvas').length; })()"
            webView.evaluateJavaScript(js) { result, error in
                print("SELFTEST previous=\(result ?? "nil") error=\(String(describing: error))")
            }
        }
        #endif
        private func present(_ alert: UIAlertController) {
            let scene = UIApplication.shared.connectedScenes.first { $0.activationState == .foregroundActive } as? UIWindowScene
            var top = scene?.windows.first { $0.isKeyWindow }?.rootViewController
            while let next = top?.presentedViewController { top = next }
            top?.present(alert, animated: true)
        }

        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
            present(a)
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
            present(a)
        }

        func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
            let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
            a.addTextField { $0.text = defaultText }
            a.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(nil) })
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(a.textFields?.first?.text) })
            present(a)
        }
    }
}
