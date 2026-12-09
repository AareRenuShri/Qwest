import Cocoa
import WebKit

let LIVE_URL = "https://aarerenushri.github.io/Qwest/"
let DEADLINES_CACHE_KEY = "qwest_cached_deadlines"
let NOTE_VISIBLE_KEY = "qwest_desktop_note_visible"

struct DeadlineItem: Codable {
    let id: String
    let title: String
    let date: String
    let priority: String
    let category: String
}

class ClickableNoteView: NSView {
    var onClick: (() -> Void)?

    override func mouseDown(with event: NSEvent) {
        onClick?()
    }
}

class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    var statusItem: NSStatusItem!
    var window: NSWindow!
    var webView: WKWebView!
    var desktopNoteWindow: NSWindow!
    var desktopNoteContainer: ClickableNoteView!
    var desktopNoteStack: NSStackView!
    var deadlines: [DeadlineItem] = []
    var refreshTimer: Timer?
    var lastRenderedDay: String = ""

    func applicationDidFinishLaunching(_ notification: Notification) {
        // 1. Setup Menu Bar Icon
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let button = statusItem.button {
            if let iconPath = Bundle.main.path(forResource: "peacock-feather", ofType: "png"),
               let img = NSImage(contentsOfFile: iconPath) {
                img.size = NSSize(width: 22, height: 22)
                img.isTemplate = true
                button.image = img
            } else {
                button.title = "🦚"
            }
            button.toolTip = "Qwest — Habit Tracker"
            button.target = self
            button.action = #selector(statusBarClicked(_:))
            button.sendAction(on: [.leftMouseUp, .rightMouseUp])
        }

        // 2. Configure WKWebView with persistent storage, audio, & deadlines bridge
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.javaScriptCanOpenWindowsAutomatically = true
        config.userContentController.add(self, name: "qwestDeadlines")

        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true

        let cacheTypes: Set<String> = [WKWebsiteDataTypeDiskCache, WKWebsiteDataTypeMemoryCache]
        WKWebsiteDataStore.default().removeData(ofTypes: cacheTypes, modifiedSince: .distantPast) { [weak self] in
            if let url = URL(string: LIVE_URL) {
                self?.webView.load(URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30))
            }
        }

        // 3. Create main Qwest window
        let screenRect = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1200, height: 800)
        let winW: CGFloat = min(1140, screenRect.width * 0.85)
        let winH: CGFloat = min(780, screenRect.height * 0.88)
        let winX = screenRect.midX - winW / 2
        let winY = screenRect.midY - winH / 2

        window = NSWindow(
            contentRect: NSRect(x: winX, y: winY, width: winW, height: winH),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "Qwest — Daily Habit Tracker"
        window.isReleasedWhenClosed = false
        window.collectionBehavior = [.fullScreenPrimary]
        window.contentView = webView
        window.center()

        // 4. Create clear Desktop Deadlines Note in bottom-right corner
        setupDesktopNoteWindow()
        loadCachedDeadlines()
        renderDesktopNote()

        if UserDefaults.standard.object(forKey: NOTE_VISIBLE_KEY) == nil {
            UserDefaults.standard.set(true, forKey: NOTE_VISIBLE_KEY)
        }
        if UserDefaults.standard.bool(forKey: NOTE_VISIBLE_KEY) {
            desktopNoteWindow.orderFront(nil)
        }

        // 5. Auto-refresh desktop note on midnight, Mac wake, and every 60s
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleDayOrWakeChange),
            name: .NSCalendarDayChanged,
            object: nil
        )
        NSWorkspace.shared.notificationCenter.addObserver(
            self,
            selector: #selector(handleDayOrWakeChange),
            name: NSWorkspace.didWakeNotification,
            object: nil
        )
        refreshTimer = Timer.scheduledTimer(withTimeInterval: 60, repeats: true) { [weak self] _ in
            guard let self = self else { return }
            let currentDay = self.dateKey(offsetDays: 0)
            if currentDay != self.lastRenderedDay {
                self.renderDesktopNote()
            }
        }

        showWindow()
    }

    @objc func handleDayOrWakeChange() {
        DispatchQueue.main.async { [weak self] in
            self?.renderDesktopNote()
        }
    }

    func setupDesktopNoteWindow() {
        let noteW: CGFloat = 272
        let noteH: CGFloat = 140
        let visible = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1200, height: 800)
        let noteX = visible.maxX - noteW - 18
        let noteY = visible.minY + 18

        desktopNoteWindow = NSWindow(
            contentRect: NSRect(x: noteX, y: noteY, width: noteW, height: noteH),
            styleMask: [.borderless],
            backing: .buffered,
            defer: false
        )
        desktopNoteWindow.isOpaque = false
        desktopNoteWindow.backgroundColor = .clear
        desktopNoteWindow.hasShadow = false
        desktopNoteWindow.isReleasedWhenClosed = false
        desktopNoteWindow.ignoresMouseEvents = false
        desktopNoteWindow.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)
        desktopNoteWindow.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]

        desktopNoteContainer = ClickableNoteView(frame: NSRect(x: 0, y: 0, width: noteW, height: noteH))
        desktopNoteContainer.wantsLayer = true
        desktopNoteContainer.layer?.backgroundColor = NSColor(white: 0.04, alpha: 0.26).cgColor
        desktopNoteContainer.layer?.cornerRadius = 16
        desktopNoteContainer.layer?.borderWidth = 0.75
        desktopNoteContainer.layer?.borderColor = NSColor.white.withAlphaComponent(0.24).cgColor
        desktopNoteContainer.onClick = { [weak self] in
            self?.showWindow()
            self?.webView.evaluateJavaScript("window.dispatchEvent(new CustomEvent('qwest-open-tasks'))", completionHandler: nil)
        }

        desktopNoteStack = NSStackView()
        desktopNoteStack.orientation = .vertical
        desktopNoteStack.alignment = .leading
        desktopNoteStack.spacing = 6
        desktopNoteStack.translatesAutoresizingMaskIntoConstraints = false

        desktopNoteContainer.addSubview(desktopNoteStack)
        NSLayoutConstraint.activate([
            desktopNoteStack.topAnchor.constraint(equalTo: desktopNoteContainer.topAnchor, constant: 12),
            desktopNoteStack.leadingAnchor.constraint(equalTo: desktopNoteContainer.leadingAnchor, constant: 14),
            desktopNoteStack.trailingAnchor.constraint(equalTo: desktopNoteContainer.trailingAnchor, constant: -14),
            desktopNoteStack.bottomAnchor.constraint(lessThanOrEqualTo: desktopNoteContainer.bottomAnchor, constant: -12),
        ])

        desktopNoteWindow.contentView = desktopNoteContainer
    }

    func makeShadowLabel(_ text: String, size: CGFloat, weight: NSFont.Weight, color: NSColor) -> NSTextField {
        let label = NSTextField(labelWithString: text)
        label.font = NSFont.systemFont(ofSize: size, weight: weight)
        label.textColor = color
        label.lineBreakMode = .byTruncatingTail
        label.maximumNumberOfLines = 1

        let shadow = NSShadow()
        shadow.shadowColor = NSColor.black.withAlphaComponent(0.82)
        shadow.shadowOffset = NSSize(width: 0, height: -1)
        shadow.shadowBlurRadius = 3
        label.wantsLayer = true
        label.shadow = shadow
        return label
    }

    func dateKey(offsetDays: Int = 0) -> String {
        let df = DateFormatter()
        df.dateFormat = "yyyy-MM-dd"
        df.locale = Locale(identifier: "en_US_POSIX")
        let target = Calendar.current.date(byAdding: .day, value: offsetDays, to: Date()) ?? Date()
        return df.string(from: target)
    }

    func formatShortDate(_ dateStr: String) -> String {
        let inDf = DateFormatter()
        inDf.dateFormat = "yyyy-MM-dd"
        inDf.locale = Locale(identifier: "en_US_POSIX")
        guard let d = inDf.date(from: dateStr) else { return dateStr }
        let outDf = DateFormatter()
        outDf.dateFormat = "MMM d"
        return outDf.string(from: d)
    }

    func renderDesktopNote() {
        for view in desktopNoteStack.arrangedSubviews {
            desktopNoteStack.removeArrangedSubview(view)
            view.removeFromSuperview()
        }

        let headerText = deadlines.isEmpty ? "DEADLINES" : "DEADLINES (\(deadlines.count))"
        let header = makeShadowLabel(headerText, size: 10.5, weight: .bold, color: NSColor.white.withAlphaComponent(0.78))
        desktopNoteStack.addArrangedSubview(header)

        let today = dateKey(offsetDays: 0)
        lastRenderedDay = today
        let tomorrow = dateKey(offsetDays: 1)
        let maxVisible = 6

        if deadlines.isEmpty {
            let emptyLabel = makeShadowLabel("All caught up — no pending deadlines", size: 12, weight: .medium, color: NSColor.white.withAlphaComponent(0.88))
            desktopNoteStack.addArrangedSubview(emptyLabel)
        } else {
            for item in deadlines.prefix(maxVisible) {
                let row = NSStackView()
                row.orientation = .horizontal
                row.alignment = .centerY
                row.spacing = 8
                row.translatesAutoresizingMaskIntoConstraints = false

                let isOverdue = item.date < today
                let isToday = item.date == today
                let isTomorrow = item.date == tomorrow
                let dateText = isOverdue
                    ? "Overdue · \(formatShortDate(item.date))"
                    : (isToday ? "Today" : (isTomorrow ? "Tomorrow" : formatShortDate(item.date)))
                let dateColor: NSColor = (isOverdue || isToday)
                    ? NSColor(red: 1.0, green: 0.42, blue: 0.48, alpha: 1.0)
                    : (isTomorrow
                        ? NSColor(red: 1.0, green: 0.88, blue: 0.40, alpha: 1.0)
                        : NSColor(red: 0.49, green: 0.91, blue: 0.66, alpha: 1.0))

                let titleLabel = makeShadowLabel("• \(item.title)", size: 12.5, weight: .semibold, color: .white)
                titleLabel.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)

                let dateLabel = makeShadowLabel(dateText, size: 11, weight: .bold, color: dateColor)
                dateLabel.setContentHuggingPriority(.required, for: .horizontal)
                dateLabel.setContentCompressionResistancePriority(.required, for: .horizontal)

                row.addArrangedSubview(titleLabel)
                row.addArrangedSubview(dateLabel)
                desktopNoteStack.addArrangedSubview(row)
                row.widthAnchor.constraint(equalTo: desktopNoteStack.widthAnchor).isActive = true
            }

            if deadlines.count > maxVisible {
                let moreLabel = makeShadowLabel("+\(deadlines.count - maxVisible) more in Qwest", size: 11, weight: .medium, color: NSColor.white.withAlphaComponent(0.7))
                desktopNoteStack.addArrangedSubview(moreLabel)
            }
        }

        // Resize & re-anchor cleanly at bottom-right
        let rowsCount = max(1, min(deadlines.count, maxVisible)) + (deadlines.count > maxVisible ? 1 : 0)
        let newH = CGFloat(44 + rowsCount * 22)
        let noteW: CGFloat = 272
        let visible = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1200, height: 800)
        let noteX = visible.maxX - noteW - 18
        let noteY = visible.minY + 18
        desktopNoteWindow.setFrame(NSRect(x: noteX, y: noteY, width: noteW, height: newH), display: true)
        desktopNoteContainer.frame = NSRect(x: 0, y: 0, width: noteW, height: newH)
    }

    func loadCachedDeadlines() {
        if let raw = UserDefaults.standard.data(forKey: DEADLINES_CACHE_KEY),
           let decoded = try? JSONDecoder().decode([DeadlineItem].self, from: raw) {
            deadlines = decoded
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "qwestDeadlines" else { return }
        if let jsonData = try? JSONSerialization.data(withJSONObject: message.body),
           let decoded = try? JSONDecoder().decode([DeadlineItem].self, from: jsonData) {
            deadlines = decoded
            UserDefaults.standard.set(jsonData, forKey: DEADLINES_CACHE_KEY)
            DispatchQueue.main.async { [weak self] in
                self?.renderDesktopNote()
            }
        }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        showWindow()
        return true
    }

    @objc func statusBarClicked(_ sender: NSStatusBarButton) {
        guard let event = NSApp.currentEvent else {
            toggleWindow()
            return
        }
        if event.type == .rightMouseUp {
            let menu = NSMenu()
            menu.addItem(NSMenuItem(title: "Open Qwest", action: #selector(showWindow), keyEquivalent: "o"))
            let noteVisible = UserDefaults.standard.bool(forKey: NOTE_VISIBLE_KEY)
            menu.addItem(NSMenuItem(title: noteVisible ? "Hide Desktop Deadlines" : "Show Desktop Deadlines", action: #selector(toggleDesktopNote), keyEquivalent: "d"))
            menu.addItem(NSMenuItem(title: "Reload Page", action: #selector(reloadPage), keyEquivalent: "r"))
            menu.addItem(NSMenuItem(title: "Open in Default Browser", action: #selector(openInBrowser), keyEquivalent: "b"))
            menu.addItem(NSMenuItem.separator())
            menu.addItem(NSMenuItem(title: "Quit Qwest", action: #selector(quitApp), keyEquivalent: "q"))
            statusItem.menu = menu
            statusItem.button?.performClick(nil)
            statusItem.menu = nil
        } else {
            toggleWindow()
        }
    }

    @objc func toggleDesktopNote() {
        let next = !UserDefaults.standard.bool(forKey: NOTE_VISIBLE_KEY)
        UserDefaults.standard.set(next, forKey: NOTE_VISIBLE_KEY)
        if next {
            renderDesktopNote()
            desktopNoteWindow.orderFront(nil)
        } else {
            desktopNoteWindow.orderOut(nil)
        }
    }

    @objc func toggleWindow() {
        if window.isVisible && !window.isMiniaturized && NSApp.isActive {
            window.orderOut(nil)
        } else {
            showWindow()
        }
    }

    @objc func showWindow() {
        if window.isMiniaturized {
            window.deminiaturize(nil)
        }
        NSApp.activate(ignoringOtherApps: true)
        window.makeKeyAndOrderFront(nil)
        window.orderFrontRegardless()
    }

    @objc func reloadPage() {
        let cacheTypes: Set<String> = [WKWebsiteDataTypeDiskCache, WKWebsiteDataTypeMemoryCache]
        WKWebsiteDataStore.default().removeData(ofTypes: cacheTypes, modifiedSince: .distantPast) { [weak self] in
            if let url = URL(string: LIVE_URL) {
                self?.webView.load(URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30))
            }
            self?.showWindow()
        }
    }

    @objc func openInBrowser() {
        if let url = URL(string: LIVE_URL) {
            NSWorkspace.shared.open(url)
        }
    }

    @objc func quitApp() {
        NSApp.terminate(nil)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if navigationAction.targetFrame == nil {
            webView.load(navigationAction.request)
        }
        return nil
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let delegate = AppDelegate()
app.delegate = delegate
app.run()
