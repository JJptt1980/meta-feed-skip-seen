# STATUS

## 目前進度
- 2026-12-23 22:05 1.18.7 FB 捷徑藍條與網址列：確定改不了。登入後的 FB 用 CSP manifest-src 擋掉 data: 和 blob: 設定檔（1.18.6 在 X200 Pro 讀 securitypolicyviolation 確認；沒登入的 FB 允許，所以先前查錯）。1.18.0～1.18.5 換設定檔的副作用是 Firefox 當成沒有設定檔，選單只剩「新增至裝置主畫面」（普通書籤）；1.18.7 起 FB 不換，恢復「新增應用程式至裝置主畫面」。不去關網站的 CSP。
- 2026-12-23 20:51 1.18.4 FB 往下滑有一塊黑洞：FB 分享文是貼文包貼文（data-tracking-duration-id 裡還有一個），外框高度寫死；裡面那篇看過被單獨藏掉，外框就空著。改成一律以最外層貼文為準（outer()）。電腦重現：改前外框 465、裡面 0，改後正常；X200 Pro 滑 24 下診斷「洞 0」。手機上那一塊當時沒抓到內部資料，是照重現結果推定同一原因。網址加 #jjGap 可看畫面中間是什麼、有幾個洞。
- 2026-12-23 20:45 1.18.3（使用者「看fb捷徑」「有什麼可以改」）FB 手機版，X200 Pro 主 Firefox 捷徑實測到 1.18.2：①版面 A 的左右 12px 留白把固定寬度的貼文推出右邊、1.2 倍字被固定高度的框裁掉又疊到「关注」→ FB 不加留白、不放大、不縮頭像。②FB 介面是簡體：廣告判斷加「赞助」（實測一批藏 2 則）、時間判斷加「分钟／小时／个月／刚刚」，不然看過的會因時間變動而認不出。③全黑：FB 灰底多半畫在 ::before，blackFb() 看實際顏色（底色、偽元素、陰影、邊框、漸層）標 data-jj-blk 再用 CSS 改黑；按鈕（58,59,60）保留。④1.18.3 把灰色上限 45→53，補「查看更多」那塊。
  - 未解：FB 捷徑上下藍條、網址列。原設定是 minimal-ui、#1877F2；頁面裡已換成 standalone、黑色（診斷看得到 data: 設定檔，CSP 也允許），但捷徑重開多次 Firefox 沒更新它存的設定，原因未查到。下一步：刪掉捷徑重新加到桌面試試（動到使用者桌面，先問）。
  - 觀察：診斷頁有一次整片空白（10 篇），之後沒再出現，原因未查。
- 2026-12-23 20:21 1.17.4（使用者說「滑一滑全黑」），X200 Pro 主 Firefox 已裝，IG 捷徑快滑 20 下、診斷頁快滑 30 下的截圖都有貼文：①1.17.1 只修好慢滑；快滑會衝過最後一篇、掉進 IG 墊的空白，IG 就不再補（電腦模擬 60 下有 60 下空白，不開腳本也 58 下）。現在拿掉下面的墊高，停下來時若沒貼文就拉回最近一篇。②「為你推薦」的貼文改回不藏，只拿掉追蹤卡片：一批幾乎全是推薦，全藏會整頁黑（實測藏 53 則）。③捲動中不量位置。流暢度（快滑 30 下）：1.17.3 開 19、24 格／關 43、23 格，1.17.4 開 29 格；同條件誤差很大，看不出腳本明顯拖慢，但也還沒排除。
- 2026-12-23 20:02 1.17.1（使用者說 IG 滑動很不順），X200 Pro 主 Firefox 已裝、實測：①主因：IG 是虛擬清單，只畫十幾篇、下面用 padding 墊空白，最後幾篇「出現」才補下一批；藏貼文用 display:none 就永遠不算出現，滑 10 下就整頁黑（14 篇有 8 篇是「為你推薦」被藏）。IG 改成壓到 1px 高＋visibility:hidden 還在原位，同樣滑到 14,300px 深貼文正常接上。FB、Threads 仍用 display:none。②省白工：MutationObserver 只處理有變動的貼文，全掃改成沒在滑時最多 1.5 秒一次；電腦模擬 JS 時間 0.43→0.15 秒。③網址加 #jjFps 顯示流暢度與空白診斷，#jjFpsOff 關掉腳本對照。手機：腳本開每秒 61～75 格、關 63 格，差不多；卡頓（>34ms）約 3～8% 開關都有，是 IG 網頁本身。
- 2026-12-23 19:49 1.17.0（使用者看主 Firefox IG 捷徑要的），X200 Pro 主 Firefox 已裝、截圖確認：①IG 整頁含上下邊條全黑（--ig-primary-background＋manifest 換黑，同 Threads 那招）。②限時動態列縮 50%：整列 zoom:.5、名字放回看得清楚（實測頭像 37px）。③拿掉「為你推薦」：追蹤卡片整塊（data-jj-suggest）＋名字下標「為你推薦」的貼文（當廣告藏）；沒標字、只有「追蹤」鈕的推薦貼文沒藏。④按讚數「1.2萬」不斷行、頭像縮小後補回圓形。⑤修「一直轉圈」：第一批貼文全看過被藏掉時，IG 的底部偵測不再觸發；kickLoad() 每 0.2 秒把藏的先佔位再收起來觸發續載，1.8 秒還是空的就先顯示看過的。模擬頁重現舊版會永遠卡住、新版 1 秒內接上。⑥IG 停 2 秒才算看過（原本 1 秒，滑過去也算）。#jjDebug 多了計時：伺服器 0.2～1.1 秒、貼文出現 2.0～4.2 秒（IG 自己的網頁程式）、腳本多等的時間從 3.9 秒降到 0（最壞約 1.8 秒，手機上沒再碰到全看過的情況）。
- 2026-12-23 19:12 1.16.0（使用者看 Beta Threads 要的）：①頭像與 ID 並列、內文移到頭像下佔滿整行：Threads 貼文是 `48px 1fr` 格子，widenPosts() 標 data-jj-g=head／body／line，用 CSS 改 grid 位置；Threads 不再多加左右 12px。②字縮 10%（1.2→1.08 倍，15→16.2px）、行距 1.4→1.2（多出的部分減半），行高連外層區塊一起改。③深色模式整頁純黑：覆蓋 --background-primary 等變數。④上下白邊來自 Threads manifest 的 theme_color／background_color＝#ffffff，把 manifest 連結換成改黑的 data: 版（第一次開只存檔、之後才換）。只改 Threads，IG、FB 沒動。無頭瀏覽器（未登入）實測版面、字級、底色正確；React #418 錯誤是 Threads 自己的，沒腳本也有。X200 Pro Beta 19:17 截圖確認：內文滿版、整頁純黑、狀態列和導覽列都黑（捷徑要重開兩三次才讀到新 manifest；所以 11-25「Firefox 不會因頁面 manifest 更新捷徑」至少對 Threads 的顏色不成立）。關捷徑視窗用 `am stack remove <taskId>`，返回鍵會被防誤觸擋。主 Firefox 還沒裝 1.16.0。
- 2026-12-22 21:56 1.15.0：使用者在 Beta Threads 說頭像縮 10%、拖動不順。頭像 transform:scale(.9)（Beta 實測 36px→32.4px）；MutationObserver 原本每次變動就跑 hideAds／hideSeen／scaleText 三遍（每遍讀全部貼文 textContent），改成 rAF 合併、至少隔 100ms。拖動順不順要使用者手感確認。兩個 Firefox 都按了更新（Beta 已確認 v1.15.0）。
- 2026-12-22 21:42 1.14.2：↻ 從 top:12px 移到 76px（使用者說 Beta Threads 的 ↻ 跟圖示重疊＝蓋到 Threads logo）。Beta 也把 VM 的 Meta、JJ Sans 兩份關掉（只留篡改猴），右下角那顆舊 ↻ 跟著消失。兩個 Firefox 都已裝 1.14.2，截圖確認 ↻ 在標題列下方、不蓋 logo。
- 2026-12-22 21:24 主 Firefox 重複已解：VM 那份 Meta 腳本關掉（VM 小視窗顯示 0/3），只剩篡改猴 1.14.1，#jjDebug 顯示 v1.14.1、內文 18px。
- 2026-12-22 21:14 1.14.1：使用者說 1.5 倍太大，改 1.2 倍（15→18px）。X200 Pro 兩個 Firefox 都已更新、實測：主 Firefox 18px、Beta 16.8px（Beta 原本 14px）。更新招：raw 網址用 commit hash（避開 GitHub raw 5 分鐘快取）＋?v= 亂數，安裝頁按「更新」。疑點：主 Firefox 診斷黃條寫 v1.14.0 但字是 1.2 倍 → 主 Firefox 可能篡改猴（1.14.1）和 VM（1.14.0）兩份同時在跑，要進管理器停掉一份。
- 2026-12-22 21:10 Firefox Beta 也到 1.14.0（開 raw 網址加 ?t= 亂數 → 安裝頁按「更新」，1.9.0→1.14.0）：Threads 內文 14px→21px、layout=A。待查：Beta Threads 右下角還有一顆圓形 ↻（1.12.0 起本腳本的 ↻ 已移到上方中間、預設隱藏），可能是 Beta 裡另一份舊腳本。
- 2026-12-22 21:08 1.14.0 在 X200 Pro 主 Firefox 生效：#jjDebug 顯示 layout=A、Threads 內文 15px→22.5px。1.13.0 的 CSS 字級在手機上沒套到（原因沒查清，改成 JS 照原本字級放大 1.5 倍，記 data-jj-fs，繼承自已放大父元素的不重放）。更新方法：主 Firefox 開 raw 網址（加 ?t= 亂數），Violentmonkey 會自己顯示「腳本已更新」——主 Firefox 實際在跑的是 VM 那份（不是 12-06 記的篡改猴）；篡改猴自動更新 25 分鐘內沒動。Firefox Beta 還沒更新。
- 2026-12-22 晚 1.13.0：版面 A 內文 14→21px（使用者在主 Firefox Threads 捷徑看到說字太小、要大 50%）。手機版本：主 Firefox 篡改猴 1.12.0（20:03 手動更新，1.13.0 還沒上）、主 Firefox VM 有一份停用的備份、Firefox Beta VM 1.11.0。從電腦叫手機開 raw 安裝網址很不穩：兩個管理器搶著接、VM 安裝頁常整頁空白、在頂端往下捲會觸發 Firefox 重新整理；只有一次在篡改猴頁捲到「更新」按鈕按成功。之後靠管理器自動更新。實測主 Firefox 四捷徑（20:11）：IG、FB、Threads 都登入、沒看到贊助貼文、Threads 已是版面 A；酷澎捷徑開 8 秒還是白畫面，待查。
- 2026-12-22 1.12.0：↻ 更新鈕縮小（36px）、改到頂端中間，往上捲（離頂 300px 以上）才浮出、2.5 秒淡出，不再蓋貼文字；健檢三站正常。X200 Pro Firefox Beta 還是 1.11.0：從電腦叫手機開安裝網址時 VM 安裝頁空白、這次找不到 VM 分頁，裝不上；之前 1.10.2 是 VM 自己從 raw GitHub 自動更新上去的，等它自動更新。FB 登入頁已在 Beta 打開，等使用者輸入密碼。
- 2026-12-22 1.10.0～1.11.0：版面 A 緊湊（14px、行距 1.4、間距 12px、細分隔線）／B 寬鬆（16px、1.7、24px），數字是 Gemini 看改前截圖給的；使用者看 X200 Pro Firefox Beta 實機對照圖選 A，1.11.0 起預設 A。切換：Violentmonkey 選單，或網址加 #jjLayout=A／B／0（0＝原本；1.10.3 起只改 # 也會重新載入）。1.10.1 修健檢 appendChild null（document-start 時 head／html 還沒出來）。坑：Firefox 用 am start 開同網址只改 # 不會重新載入；VM 安裝頁在背景分頁會整頁空白，切過去按 Ctrl+Enter（input keycombination 113 66）才畫出來。
- 2026-12-22 1.9.0（使用者：版面醜、重整麻煩、一直閃）：①看過的／廣告在 MutationObserver 回呼裡就藏（繪製前），另加 CSS 規則 [data-jj-seen-hidden],[data-jj-ad]{display:none!important}，不再先冒出來再消失；②永不整頁重新載入，等不到新貼文只提示「目前沒有新貼文」；③FB、IG 下拉也點站內首頁鈕讓網站抓新貼文（Threads 原本就這樣）；④右下角 ↻ 更新鈕（首頁動態才出現，選單可關）。同日 JJSans-download 字型腳本 1.4.0：字型載好才顯示文字（最多等 600ms）。只過 node --check，X200 Pro 實機還沒測（使用者正在用手機，排隊中）。改前：Firefox Beta 的 IG、Threads 有登入，FB 登出；開頁約 3 秒才出內容。
- 2026-11-25 1.6.0（使用者截圖回報三件事＋嫌載入慢）：①藏 m.facebook.com 的「開啟應用程式」大藍按鈕：每秒用 XPath 找文字節點剛好是這幾個字的，往上找 position fixed/sticky 那層藏掉。②提示改到畫面下方（bottom:110px），不再擋「發表近況更新」。③加速：原本每次 DOM 變動就在下一格畫面對所有貼文做 innerText（逼重排版），改成用 textContent 字數記住每篇上次檢查的狀態，沒變就跳過；MutationObserver 改成最多每 200ms 一次；下拉時 hideSeen(true) 強制重算。④試過拿掉 FB 捷徑下面的網址列（manifest display minimal-ui→standalone）：FB 的 CSP 允許 data: manifest，但先抓再換、或 document-start 直接換成寫死的 data: manifest，Firefox 重開捷徑都還是 minimal-ui（Firefox 不會因頁面 manifest 改變而更新已加的捷徑），已放棄並移除程式；沒試「刪掉捷徑重新加到主畫面」。X200 Pro 實測：FB 藍按鈕不見、提示位置在下方、FB/IG 藏廣告與看過的照常；載入時間 FB DOMContentLoaded 約 2.0～2.7 秒（大多是 FB 自己的網路與程式）。
- 2026-11-24 1.5.0：返回改成「往下滑過時第一下回到最上面，在最上面再滑就離開」（使用者要求）。做法：碰過畫面後每 300ms 檢查，首頁往下捲（>50px）且停在墊底那筆就 pushState 墊一筆；捲回最上面且停在墊的那筆就用腳本 history.back() 退回墊底（selfBack 旗標攔掉那次 popstate），下一次返回交給 Firefox 離開。滑返回落回墊底時捲回頂端：Firefox 返回會自己還原捲動位置，要在 0/150/400ms 各 scrollTo 一次才蓋得過（smooth 會被蓋掉）。window.close() 在捷徑裡關不掉。已知限制：捷徑（PWA）的第一頁前面有 Firefox 自己的空白頁（Navigation API 看不到），在頂端滑返回會先黑一頁、再滑才離開；使用者同意這樣用。vivo 實測（am start PWA_LAUNCHER 開捷徑）：FB、IG、Threads 往下捲後滑一下回頂端、再滑黑畫面、再滑回桌面；FB 頂端開發文框再滑返回正常關閉、動態不變灰。
- 2026-11-24 1.4.0：返回防誤觸改成「怎麼滑都不會跳出去」（使用者：邊緣往內滑兩次會跳出去太困擾，要離開會從底部上滑），一般分頁也一樣。修 FB「建立貼文」滑返回整片變灰退不出來：1.3.0 用 replaceState 改了 FB 的 state 並攔掉返回，FB 靠 state（WebliteMarker 字串）還原畫面，被動到就整片變灰。新做法：不改網站 state，用 Navigation API 的 currentEntry.key 記墊底那筆，墊的那筆用 null state；落回墊底時，若剛才在首頁（每 300ms 記 isFeed）就 stopImmediatePropagation 並再墊一筆、提示；若是從 /composer/ 等頁回來就照樣交給網站處理（FB 關發文框會自己再退一筆），再補墊。實驗確認：Navigation API 的 navigate 事件攔不到離開頁面的返回（退到空白頁不觸發）；FB 收到回首頁的 popstate 會整片變灰，所以首頁時一定要攔。vivo 實測：FB 首頁連滑 3 次留在原地且內容正常、建立貼文打字後滑返回正常關閉且動態正常、之後再滑仍擋住；IG 連滑 3 次、進個人頁再滑返回回動態正常；Threads 連滑 3 次、個人頁返回正常。
- 2026-11-24 1.3.0：返回防誤觸（手機）。使用者回報「手勢往內拖會跳到最外面而不是上一步，然後就當掉」。實測原因：Firefox 桌面捷徑（PWA）的第一頁前面還有一個 Firefox 自己的空白頁（navigation.entries 看得到），在動態首頁往內滑返回就退到空白頁，看起來像當掉；一般分頁沒有上一頁時則會直接把分頁關掉。做法：動態首頁在使用者第一次碰畫面後 replaceState 標記墊底那筆、再 pushState 一筆；popstate 落在墊底那筆時 stopImmediatePropagation（不讓網站知道）。捷徑（display-mode 不是 browser；Threads 是 standalone、FB 是 minimal-ui）永遠擋住並提示「已是第一頁，要離開請從底部上滑」；一般分頁沒有上一頁時 2 秒內再滑一次才離開。踩過的坑：Firefox 返回會跳過使用者沒碰過的那幾筆，所以一定要等碰過畫面才墊；腳本沙盒和網頁的 state 物件不能混用，要 JSON 轉文字再複製。實測 vivo X200 Pro 的 Firefox 捷徑：Threads、FB、IG 往內滑都停在動態並跳提示，連滑三次也擋住；IG 從個人頁滑返回正常回動態。
- 2026-11-24 FB 粉專介紹文已排程 11/24 08:00 發布（post 1466948699840024_122104877289554073），圖片貼文：右半主圖 Muse 生成，左邊 GB子 05 捷運比讚。
- 2026-11-24 1.2.0：藏廣告（data-jj-ad），選單「顯示廣告／隱藏廣告」（localStorage jjShowAds）。判斷：電腦版 FB 有作者、有 use 圖形、但沒有任何 aria-labelledby 指向時間字（小時、天…）就是廣告（在使用者 Chrome 的 FB 動態試過，35 篇抓出 7 篇都是廣告）；手機版 FB 看前 150 字有沒有「贊助」；IG、Threads 看前 8 行有沒有一行剛好是「贊助／Sponsored／廣告」。實測：Mac Firefox FB 使用者往下捲約 20 篇沒有廣告、一般貼文正常；手機 IG、Threads 各滑 12 頁畫面上沒有「贊助」。開頁提示改成「跳過 N 篇看過的、藏 N 則廣告」。
- 2026-11-24 1.1.0：加電腦版（Mac Firefox）。@match 加 www.facebook.com，電腦版 FB 貼文用 [aria-posinset]，識別用作者（h2/h3/strong a）＋內文（data-ad-preview=message 等）前 80 字，抓不到才用內文前三行；Threads、IG 電腦版結構跟手機一樣（用使用者 Chrome 查過）。開頁時藏掉看過的會提示「跳過 N 篇看過的」。2026-11-24 Mac Firefox 160 實測 FB：第二次開頁跳出「跳過 1 篇看過的」。Mac 的 IG、Threads 還沒測：IG 登入只能用存在 vivo 手機上的通行密鑰，Mac 叫不出手機掃碼視窗（陸版手機可能缺 Google 服務），也沒有其他驗證方式。
- 2026-11-24 1.0.1：從「手機整理」專案搬出來公開（原本 1.0.0 在私人 repo 的 tools/meta-feed.user.js），加上 @updateURL 讓 Violentmonkey 自動更新。功能：記住看過的貼文（一半以上在畫面上超過 1 秒）、首頁動態自動藏掉；在頂端下拉用 touchmove preventDefault 擋掉 Firefox 整頁重新載入，改成藏掉看過的、捲回頂端（Threads 先點「查看另外 N 則串文」），1.5 秒內沒有新貼文才 location.reload()。1.0.0 已在 vivo X200 Pro 的 Firefox 桌面捷徑實測三站：放手約 0.3 秒換成沒看過的貼文；重開頁面看過的會藏。

## 已定案的決定
- 只做在手機 Firefox＋Violentmonkey；字型、藏開 App 按鈕由 JJptt1980/JJSans-download 的腳本負責，這裡不重複。
- 識別：Threads 用 /post/ 代碼、IG 用 /p/ 或 /reel/ 代碼、FB 用內文前三行（去掉時間、純數字、私用區圖示字元）。
- 只藏「這次打開頁面之前看過的」和「按下拉時一起算進來的」，邊滑邊看的不會當場消失。
- 分割畫面（2026-11-27）：Firefox 不能自己跟自己並排，捷徑也會開回同一個視窗。X200 Pro 另裝 Firefox Beta（Play 商店）＋Violentmonkey＋本腳本（raw GitHub 網址，會自動更新），專門看 Threads 等，跟主 Firefox（酷澎）並排。Firefox Beta 已關閉技術資料與每日使用回報。
- @namespace 保留 jjptt.phone-cleanup，避免手機上的 Violentmonkey 當成另一支腳本而重複。

## 下一步
- 使用者在 Firefox Beta 登入 Threads（IG/FB 要用再登入），試分割畫面。

## 已知問題
- 捷徑裡的動態首頁無法用返回離開（設計如此），要從底部上滑回主畫面。
- FB 內容幾乎一樣的兩篇可能被當成同一篇。
- 手機裡沒有還沒看過的貼文時，還是要整頁重新載入（2 秒以上）。

## 2026-12-06 手機連回後收尾（實測，X200 Pro）
- 主 Firefox：紅色除錯方塊已不見；Meta 只留篡改猴 1.8.1 一份啟用（Violentmonkey 那份停用中，「符合的腳本 0/3」）。FB 字型 100% 後捲兩頁，看圖 AI 判定無疊字、無紅框。
- Firefox Beta：字型大小本來就是 100%。VM 裡 Meta 還是 1.8.0（自動更新還沒跑），手動按「更新」到 1.8.1。
- IG（Beta 捷徑）：1.8.1 後「使用應用程式」底部橫幅藏掉了（畫面結構裡找不到這幾個字，捲動後也沒回來）。「開啟通知」這次沒跳出來，沒測到。
- 主 Firefox Violentmonkey 裡的 Meta 1.8.0.3 除錯版已刪除（在 VM 資源回收桶），主 Firefox 的 Meta 只剩篡改猴 1.8.1。
- 兩個 Firefox 的「設定 → 用 App 開啟鏈結」都改成「永不」（主 Firefox 本來就是），開 IG 捷徑再下拉不再跳「要用 Instagram 應用程式開啟嗎」。

## 2026-12-06 1.8.1 IG 藏橫幅＋關通知；找出 FB 疊字原因
- 使用者 12-05 晚說最在乎：①Firefox Beta 的 Threads 拉到最上面更新不到沒看過的文章 ②Firefox IG、FB 捷徑版面不好看 ③腳本更新要全平台同步。
- 1.8.0（11b28d1）：Threads 下拉改成點首頁鈕讓 Threads 抓新動態，X200 Pro Firefox Beta 實測約 2 秒換新串文。
- 1.8.1：IG 藏「使用應用程式」底部橫幅（以前靠 JJ Sans 腳本，Firefox Beta 沒裝）、「開啟通知」自動按「稍後再說」。程式寫好、手機斷線沒實測；先推是為了蓋掉手機上的除錯版（見下）。
- FB 疊字原因（實測）：主 Firefox「輔助功能 → 字型大小」設成 130%（自動調整關），Firefox 是把整頁放大（devicePixelRatio 4.29、網頁寬只剩 294），FB 手機版每段文字框高度寫死（例 TextArea h=63px、「查看更多」絕對定位），字放大就溢出互相疊。已把主 Firefox 改成 100%；Firefox Beta 還沒改。腳本改不了這個（不是 CSS 字級，是整頁縮放）。
- **出包**：測 FB 用的除錯版（1.8.0.3，畫面中間紅色方塊）被裝進主 Firefox 的篡改猴和 Violentmonkey，使用者看到「版面都是錯的」一部分是它。12-06 已推 1.8.1（版本號較高），各管理器自動更新時會蓋掉。主 Firefox 的篡改猴裡這支被我停用、裡面是 1.8.1；Violentmonkey 那份可能還是 1.8.0.3 且啟用中——手機連上後要確認只剩一份啟用、而且是 1.8.1。
- 其他：X200 Pro 的 USB 預設改成傳檔案（svc usb setScreenUnlockedFunctions mtp，dumpsys usb 顯示 MTP）。Firefox「用 App 開啟鏈結」是「開啟前詢問」，開捷徑常跳「要用 App 開嗎」。

## 2026-12-05 優化前實地檢查（沒改程式）
- X200 Pro：主 Firefox 和 Firefox Beta 的 FB、IG、Threads 全都是登出狀態（FB／IG 停在「繼續」選帳號頁，Threads 是未登入首頁）；手機使用紀錄顯示使用者這陣子都用官方 App（FB App 今天 19:41 還在用、IG 08:56、Threads 11:21）。
- Mac：Firefox 沒開視窗、Edge 沒開 Meta 分頁。
- 每日自動健檢（05:30）三站都正常，但它也沒登入，只測到腳本有跑、沒錯誤。
- 結論：沒登入就看不到首頁動態，跳過看過的、藏廣告、藏遮罩都沒辦法實測；登入要使用者本人做。等使用者決定還要不要用網頁版。
- 順便看到：用網址從外部開這三站時，Firefox 每次都跳「要用 App 開啟此連結嗎」（Firefox 設定「在 App 中開啟連結」是「詢問」），會擋住畫面。

## 2026-11-30 1.7.0 影片快轉（FB／IG）
- 影片左／右三分之一點兩下 ±10 秒（中間不動，IG 點兩下是按讚）；電腦 ← → ±10 秒、[ ] 調倍速 0.5～3。
- 按鍵控制「正在播、畫面上露最多」的那支影片；點兩下快轉後分三次把播放狀態切回原本的（網站單擊會切播放／暫停）。
- 實測：在 instagram.com／m.facebook.com 網址下用測試頁（2 分鐘 WebM），滑鼠點兩下與手機手指點兩下都 +10 秒、暫停狀態不變、網站收不到左右的點兩下、中間點兩下照樣給網站；← → ±10、] ] 1→1.5。真的 FB／IG 要登入才看得到影片，還沒在登入後的頁面實測。

## 2026-12-01 1.7.1 修 FB 網頁 App「黑色遮罩」
- 現象：X200 Pro 的 Firefox FB 網頁 App 整頁變暗（截圖量到網頁內最亮只到 128，Firefox 網址列 255）、點不動。
- 原因：藏「開啟應用程式」時只藏了框，FB 那個框後面還有一層全螢幕半透明暗幕（另一個 fixed 元素），而且把 body 鎖成 overflow:hidden。
- 修法：藏過框之後，把沒有文字、沒有圖片影片、蓋滿畫面 90% 以上、背景半透明的 fixed 元素也藏掉，並把被鎖的捲動解開。只有真的藏過「開啟應用程式」才做，發文框等正常視窗不受影響。
- 驗證：用仿 FB 的測試頁重現（框藏了、暗幕還在、點到的是暗幕），修好後暗幕不見、可以捲動；只有發文框時完全不動。真的 FB 要登入，還沒在 X200 Pro 上實測。

## 2026-12-01 1.7.2 真正修好 FB 網頁 App 暗幕（實機確認）
- 用 Firefox USB 遠端除錯（使用者同意，查完關回去）看 X200 Pro FB 網頁 App 的 DOM：暗幕是 `div.dialog-screen`（role=dialog、aria-modal、fixed、背景 rgba(0,0,0,.498)、pointer-events:none、裡面沒字但有一張隱藏的圖），「開啟應用程式」那塊（div.fixed-container.bottom）已被腳本藏掉，暗幕留著。
- 1.7.1 的條件（蓋滿 90%、裡面沒圖）沒抓到它；1.7.2 改成：role=dialog、fixed、半透明背景、沒有任何字 → 藏。真的對話框都有字，不會誤藏（發文框測過）。
- 在手機上直接套用後，網頁亮度從最亮 128 變回 255。
