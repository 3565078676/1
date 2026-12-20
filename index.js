// ================================
// DOM Button Finder — 手机端定位按钮小工具
//
// 用途：在手机上没有开发者工具/F12 的情况下，扫描页面里包含关键词的
// 可点击元素（button / a / [role=button] / 带 onclick 的 div），
// 把每个匹配项的标签名、class、id、文字内容和简化 HTML 显示出来，
// 带"复制"按钮方便直接复制发给别人分析，不需要手动检查元素。
// ================================
(function () {
    "use strict";

    const DEFAULT_KEYWORDS = "批量补摘,批量总结,隐藏,补摘,总结";

    function escapeHtml(str) {
        const div = document.createElement("div");
        div.textContent = str;
        return div.innerHTML;
    }

    function truncate(str, max) {
        if (!str) return "";
        return str.length > max ? str.slice(0, max) + "…" : str;
    }

    function getOuterHtmlSnippet(el) {
        try {
            const clone = el.cloneNode(false); // 只要开标签，不要内部子节点，避免太长
            const openTag = clone.outerHTML.replace(/><\/[^>]+>$/, ">");
            const textContent = truncate((el.textContent || "").trim(), 60);
            return `${openTag} ${escapeHtml(textContent)} ... </${el.tagName.toLowerCase()}>`;
        } catch (error) {
            return "(无法读取 outerHTML)";
        }
    }

    function findCandidates(keywords) {
        const selectors = "button, a, [role='button'], [onclick], .menu_button, .inline-drawer-toggle";
        const all = Array.from(document.querySelectorAll(selectors));
        const keywordList = keywords
            .split(",")
            .map((k) => k.trim())
            .filter(Boolean);

        if (keywordList.length === 0) return all.slice(0, 50);

        return all.filter((el) => {
            const text = (el.textContent || "") + " " + (el.getAttribute("aria-label") || "") + " " + (el.title || "");
            return keywordList.some((kw) => text.includes(kw));
        });
    }

    function copyToClipboard(text, btn) {
        const done = () => {
            const old = btn.textContent;
            btn.textContent = "已复制!";
            setTimeout(() => { btn.textContent = old; }, 1200);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
        } else {
            fallbackCopy(text, done);
        }
    }

    function fallbackCopy(text, done) {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        try {
            document.execCommand("copy");
            done();
        } catch (error) {
            console.warn("[dom-finder] 复制失败：", error);
        }
        document.body.removeChild(textarea);
    }

    let resultPanel = null;

    function closeResultPanel() {
        if (resultPanel) {
            resultPanel.remove();
            resultPanel = null;
        }
    }

    function renderResults(candidates) {
        closeResultPanel();

        const panel = document.createElement("div");
        panel.id = "dom-finder-result-panel";
        panel.style.cssText = `
            position: fixed; left: 8px; right: 8px; top: 10%; bottom: 10%;
            background: #1e1e1e; color: #eee; z-index: 999999;
            border-radius: 10px; padding: 10px; overflow-y: auto;
            font-size: 13px; box-shadow: 0 4px 20px rgba(0,0,0,0.5);
            border: 1px solid #444;
        `;

        const header = document.createElement("div");
        header.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;";
        header.innerHTML = `<b>找到 ${candidates.length} 个匹配项</b>`;
        const closeBtn = document.createElement("button");
        closeBtn.textContent = "关闭";
        closeBtn.className = "menu_button";
        closeBtn.addEventListener("click", closeResultPanel);
        header.appendChild(closeBtn);
        panel.appendChild(header);

        if (candidates.length === 0) {
            const empty = document.createElement("div");
            empty.textContent = "没找到匹配的按钮，试试换个关键词，或者把关键词清空扫描全部可点击元素。";
            panel.appendChild(empty);
        }

        candidates.forEach((el, idx) => {
            const item = document.createElement("div");
            item.style.cssText = "border:1px solid #444;border-radius:8px;padding:8px;margin-bottom:8px;background:#2a2a2a;";

            const label = document.createElement("div");
            label.style.cssText = "font-weight:bold;margin-bottom:4px;";
            label.textContent = `#${idx + 1} <${el.tagName.toLowerCase()}> ${el.id ? "id=" + el.id : ""} ${el.className ? "class=" + String(el.className).slice(0, 60) : ""}`;
            item.appendChild(label);

            const textLine = document.createElement("div");
            textLine.style.cssText = "margin-bottom:4px;opacity:0.85;";
            textLine.textContent = "文字内容：" + truncate((el.textContent || "").trim(), 80);
            item.appendChild(textLine);

            const snippet = document.createElement("pre");
            snippet.style.cssText = "white-space:pre-wrap;word-break:break-all;background:#111;padding:6px;border-radius:6px;font-size:11px;margin:4px 0;";
            snippet.textContent = getOuterHtmlSnippet(el);
            item.appendChild(snippet);

            const btnRow = document.createElement("div");
            btnRow.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";

            const copyBtn = document.createElement("button");
            copyBtn.className = "menu_button";
            copyBtn.textContent = "复制此条信息";
            copyBtn.addEventListener("click", () => {
                const info = `标签:${el.tagName}\nid:${el.id}\nclass:${el.className}\n文字:${(el.textContent || "").trim()}\nHTML片段:${getOuterHtmlSnippet(el)}`;
                copyToClipboard(info, copyBtn);
            });
            btnRow.appendChild(copyBtn);

            const highlightBtn = document.createElement("button");
            highlightBtn.className = "menu_button";
            highlightBtn.textContent = "高亮定位";
            highlightBtn.addEventListener("click", () => {
                el.scrollIntoView({ behavior: "smooth", block: "center" });
                const originalOutline = el.style.outline;
                el.style.outline = "3px solid red";
                setTimeout(() => { el.style.outline = originalOutline; }, 2000);
            });
            btnRow.appendChild(highlightBtn);

            item.appendChild(btnRow);
            panel.appendChild(item);
        });

        const copyAllBtn = document.createElement("button");
        copyAllBtn.className = "menu_button";
        copyAllBtn.textContent = "复制全部结果";
        copyAllBtn.style.marginTop = "6px";
        copyAllBtn.addEventListener("click", () => {
            const all = candidates
                .map((el, idx) => `#${idx + 1} <${el.tagName.toLowerCase()}> id=${el.id} class=${el.className}\n文字:${(el.textContent || "").trim()}\nHTML:${getOuterHtmlSnippet(el)}`)
                .join("\n\n");
            copyToClipboard(all, copyAllBtn);
        });
        panel.appendChild(copyAllBtn);

        document.body.appendChild(panel);
        resultPanel = panel;
    }

    function buildEntryPanel() {
        const containerId = "dom-finder-entry-panel";
        if (document.getElementById(containerId)) return;

        const host =
            document.getElementById("extensions_settings2") ||
            document.getElementById("extensions_settings") ||
            document.body;

        const panel = document.createElement("div");
        panel.id = containerId;
        panel.className = "inline-drawer";
        panel.innerHTML = `
            <div class="inline-drawer-toggle inline-drawer-header">
                <b>DOM 按钮定位助手</b>
                <div class="inline-drawer-icon fa-solid fa-circle-chevron-down"></div>
            </div>
            <div class="inline-drawer-content" style="padding:8px;">
                <label style="display:block;">
                    关键词(逗号分隔，留空=列出全部可点击元素，最多50个)
                    <input type="text" id="dom_finder_keywords" value="${DEFAULT_KEYWORDS}" style="width:100%;"/>
                </label>
                <button id="dom_finder_scan" class="menu_button" style="margin-top:8px;">开始扫描</button>
                <div style="font-size:11px;opacity:0.7;margin-top:6px;">
                    扫描结果会弹出一个浮层，每一条都能"复制此条信息"或者"高亮定位"（会把这个元素滚动到屏幕中间并用红框标出来，方便你确认是不是你要找的那个按钮）。
                </div>
            </div>
        `;
        host.appendChild(panel);

        document.getElementById("dom_finder_scan").addEventListener("click", () => {
            const keywords = document.getElementById("dom_finder_keywords").value;
            const candidates = findCandidates(keywords);
            renderResults(candidates);
        });
    }

    function init() {
        buildEntryPanel();
        console.log("[dom-finder] 扩展已加载");
    }

    if (document.readyState === "complete" || document.readyState === "interactive") {
        setTimeout(init, 500);
    } else {
        document.addEventListener("DOMContentLoaded", () => setTimeout(init, 500));
    }
})();
