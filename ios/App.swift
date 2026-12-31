import UIKit
import WebKit

/// Отдаёт файлы игры из комплекта приложения по адресу game://app/…
final class Files: NSObject, WKURLSchemeHandler {
    let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "woff2": "font/woff2"]
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!
        let path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
        guard let data = try? Data(contentsOf: Bundle.main.bundleURL.appendingPathComponent("www" + path)) else {
            task.didFailWithError(URLError(.fileDoesNotExist)); return
        }
        let type = types[(path as NSString).pathExtension] ?? "application/octet-stream"
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                        headerFields: ["Content-Type": type, "Content-Length": "\(data.count)"])!)
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class Game: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    static let key = "perekup-life-v1"
    let save = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("save.json")
    var web: WKWebView!
    var bottom: NSLayoutConstraint!

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.09, green: 0.32, blue: 0.42, alpha: 1)
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(Files(), forURLScheme: "game")
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsInlineMediaPlayback = true
        config.userContentController.add(self, name: "save")
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.isScrollEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        bottom = web.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        NSLayoutConstraint.activate([web.topAnchor.constraint(equalTo: view.topAnchor), bottom,
                                     web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
                                     web.trailingAnchor.constraint(equalTo: view.trailingAnchor)])
        // Клавиатура сжимает игру, а не закрывает поле ввода; собственный сдвиг WebKit при этом выключаем.
        let center = NotificationCenter.default
        for name in [UIResponder.keyboardWillShowNotification, UIResponder.keyboardWillHideNotification,
                     UIResponder.keyboardWillChangeFrameNotification, UIResponder.keyboardDidChangeFrameNotification] {
            center.removeObserver(web!, name: name, object: nil)
        }
        center.addObserver(self, selector: #selector(keyboard), name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
        load()
    }

    /// Прогресс хранится и в файле приложения: система может очистить данные WebKit.
    func load() {
        var js = """
        (() => { const K = '\(Self.key)', put = Storage.prototype.setItem;
          Storage.prototype.setItem = function (k, v) { put.call(this, k, v); if (k === K) webkit.messageHandlers.save.postMessage(String(v)); };
        """
        if let old = try? String(contentsOf: save, encoding: .utf8),
           let quoted = try? JSONEncoder().encode(old), let text = String(data: quoted, encoding: .utf8) {
            js += "if (!localStorage.getItem(K)) put.call(localStorage, K, \(text));"
        }
        js += "})();"
        let scripts = web.configuration.userContentController
        scripts.removeAllUserScripts()
        scripts.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web.load(URLRequest(url: URL(string: "game://app/index.html")!))
    }

    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let text = message.body as? String else { return }
        do { try text.write(to: save, atomically: true, encoding: .utf8) } catch { NSLog("save failed: \(error)") }
    }

    /// iOS может выгрузить страницу из памяти в фоне: открываем игру заново с последнего сохранения.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load() }

    @objc func keyboard(_ note: Notification) {
        guard let frame = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return }
        bottom.constant = -max(0, view.bounds.maxY - view.convert(frame, from: nil).minY)
        view.layoutIfNeeded()
    }

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
}

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ app: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        window = UIWindow(frame: UIScreen.main.bounds)
        window!.rootViewController = Game()
        window!.makeKeyAndVisible()
        return true
    }
}
